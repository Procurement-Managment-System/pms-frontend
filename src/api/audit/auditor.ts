import { ApiError, request } from '../client.ts';

/**
 * Internal Auditor API (see docs/auditor-api-contract.md).
 *
 * Every procurement record is read-only here. The only writes are the auditor's own work:
 * exceptions and findings. Reports use the shared reports module (src/api/reports/reports.ts).
 *
 * Live today: `audit/overview/` and `audit-logs/`. The other /api/audit/ routes are WAITING FOR
 * BACKEND (docs/backend-requests.md); until they exist, screens show `auditUnavailableMessage`
 * instead of sample data.
 */

import type {
  AuditRecordType,
  AuditPage,
  AuditOption,
  AuditRecordRef,
  AuditRecordSummary,
  AuditRecordFilters,
  AuditRecordPage,
  AuditRecordDetail,
  FinancialView,
  AuditFinancialSummary,
  FinancialFilters,
  AuditException,
  AuditExceptionPage,
  ExceptionFilters,
  NewException,
  AuditFinding,
  AuditFindingDetail,
  AuditFindingPage,
  FindingFilters,
  FindingInput,
  AuditFormOptions,
} from './auditorTypes.ts';
import { isObject, list, num, text } from './normalize.ts';
import { normalizeOverview } from './auditOverview.ts';

export { humanizeCode, normalizeOverview } from './auditOverview.ts';

export type * from './auditorTypes.ts';

export const AUDIT_RECORD_TYPES: { value: AuditRecordType; label: string; plural: string }[] = [
  { value: 'requisition', label: 'Requisition', plural: 'Requisitions' },
  { value: 'rfq', label: 'RFQ', plural: 'RFQs' },
  { value: 'quotation', label: 'Quotation', plural: 'Quotations' },
  { value: 'contract', label: 'Contract', plural: 'Contracts' },
  { value: 'purchase_order', label: 'Purchase order', plural: 'Purchase orders' },
  { value: 'goods_receipt', label: 'Goods received', plural: 'Goods received' },
  { value: 'invoice', label: 'Invoice', plural: 'Invoices' },
  { value: 'payment', label: 'Payment', plural: 'Payments' },
];

export const recordTypeLabel = (type: string) =>
  AUDIT_RECORD_TYPES.find((item) => item.value === type)?.label ?? type;

// ------------------------------------------------------------------ normalizing
// The backend owns these shapes. Normalizing keeps a missing or partial answer from crashing a
// page; it never fills in figures that were not sent.

export function normalizePage<T>(value: unknown): AuditPage<T> {
  if (Array.isArray(value))
    return { count: value.length, next: null, previous: null, results: value as T[] };
  const data = isObject(value) ? value : {};
  const results = list<T>(data.results);
  return {
    count: num(data.count) ?? results.length,
    next: text(data.next),
    previous: text(data.previous),
    results,
  };
}

export function normalizeRecordPage(value: unknown): AuditRecordPage {
  const data = isObject(value) ? value : {};
  return {
    ...normalizePage<AuditRecordSummary>(value),
    type_counts: isObject(data.type_counts)
      ? (data.type_counts as AuditRecordPage['type_counts'])
      : {},
    schools: list<string>(data.schools),
    statuses: list<AuditOption>(data.statuses),
  };
}

export function normalizeRecordDetail(value: unknown): AuditRecordDetail {
  if (!isObject(value) || typeof value.id !== 'number') {
    throw new ApiError('This record could not be read. Try again later.');
  }
  const data = value as unknown as AuditRecordDetail;
  return {
    ...data,
    documents_attached: num(data.documents_attached) ?? 0,
    lifecycle: list(data.lifecycle),
    approvals: list(data.approvals),
    checks: list(data.checks),
    financial: isObject(data.financial)
      ? {
          ...data.financial,
          lines: list(data.financial.lines),
          alerts: list(data.financial.alerts),
          payment: isObject(data.financial.payment) ? data.financial.payment : null,
        }
      : null,
    documents: list(data.documents),
    linked: list(data.linked),
    audit_object: isObject(data.audit_object) ? data.audit_object : null,
  };
}

export function normalizeExceptionPage(value: unknown): AuditExceptionPage {
  const data = isObject(value) ? value : {};
  const summary = isObject(data.summary) ? data.summary : {};
  return {
    ...normalizePage<AuditException>(value),
    summary: {
      open: num(summary.open),
      high_risk: num(summary.high_risk),
      records_affected: num(summary.records_affected),
      in_findings: num(summary.in_findings),
    },
  };
}

export function normalizeFindingPage(value: unknown): AuditFindingPage {
  const data = isObject(value) ? value : {};
  const summary = isObject(data.summary) ? data.summary : {};
  return {
    ...normalizePage<AuditFinding>(value),
    summary: {
      total: num(summary.total),
      issued: num(summary.issued),
      drafts: num(summary.drafts),
      high_risk_open: num(summary.high_risk_open),
    },
  };
}

export function normalizeFormOptions(value: unknown): AuditFormOptions {
  const data = isObject(value) ? value : {};
  return {
    exception_types: list(data.exception_types),
    finding_areas: list(data.finding_areas),
    responders: list(data.responders),
    schools: list(data.schools),
  };
}

export function normalizeFinancialSummary(value: unknown): AuditFinancialSummary {
  const data = isObject(value) ? value : {};
  return {
    approved_budget: text(data.approved_budget),
    committed: text(data.committed),
    invoiced: text(data.invoiced),
    paid: text(data.paid),
    budget_lines: num(data.budget_lines),
    purchase_orders: num(data.purchase_orders),
    orders_with_variance: num(data.orders_with_variance),
    invoices: num(data.invoices),
    payments: num(data.payments),
  };
}

// ------------------------------------------------------------------ helpers
export function auditQuery(params: object): string {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return;
    query.set(key, value === true ? 'true' : String(value));
  });
  const value = query.toString();
  return value ? `?${value}` : '';
}

/** "requisition-1048" — the value kept in the address bar for an open record. */
export const recordKey = (ref: Pick<AuditRecordRef, 'type' | 'id'>) => `${ref.type}-${ref.id}`;

export function parseRecordKey(value: string | null): { type: AuditRecordType; id: number } | null {
  const match = value?.match(/^([a-z_]+)-(\d+)$/);
  if (!match) return null;
  const type = match[1] as AuditRecordType;
  if (!AUDIT_RECORD_TYPES.some((item) => item.value === type)) return null;
  return { type, id: Number(match[2]) };
}

/**
 * What to tell the auditor when a read fails. A missing route or a refused permission means
 * the backend has not enabled auditor access yet; never substitute sample data.
 */
export function auditUnavailableMessage(error: unknown, subject = 'this information'): string {
  if (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 405 || error.status === 501)
  ) {
    return `Audit access to ${subject} is not available yet. The audit service has not been connected.`;
  }
  if (error instanceof ApiError && error.status === 403) {
    return `Your account does not have audit access to ${subject} yet. Ask the system administrator to enable it.`;
  }
  return error instanceof Error && error.message ? error.message : `We couldn't load ${subject}.`;
}

function formData(fields: Record<string, unknown>, files: File[], fileField = 'files') {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    body.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  });
  files.forEach((file) => body.append(fileField, file));
  return body;
}

// ------------------------------------------------------------------ client
export const auditorApi = {
  overview: (params: { date_from?: string; date_to?: string }, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/overview/${auditQuery(params)}`, { signal }).then(
      normalizeOverview,
    ),

  records: (filters: AuditRecordFilters, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/records/${auditQuery(filters)}`, { signal }).then(
      normalizeRecordPage,
    ),

  record: (type: AuditRecordType, id: number, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/records/${type}/${id}/`, { signal }).then(normalizeRecordDetail),

  documentFile: (id: number, signal?: AbortSignal) =>
    request<Blob>(`/api/audit/documents/${id}/download/`, { signal }, false, 'blob'),

  financialSummary: (params: { date_from?: string; date_to?: string }, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/financial-records/summary/${auditQuery(params)}`, { signal }).then(
      normalizeFinancialSummary,
    ),

  financialRows: <Row>(view: FinancialView, filters: FinancialFilters, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/financial-records/${view}/${auditQuery(filters)}`, {
      signal,
    }).then((value) => normalizePage<Row>(value)),

  exceptions: (filters: ExceptionFilters, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/exceptions/${auditQuery(filters)}`, { signal }).then(
      normalizeExceptionPage,
    ),

  flagException: (input: NewException) => {
    const { files, ...fields } = input;
    return request<AuditException>('/api/audit/exceptions/', {
      method: 'POST',
      body: formData(fields, files, 'evidence_files'),
    });
  },

  findings: (filters: FindingFilters, signal?: AbortSignal) =>
    request<unknown>(`/api/audit/findings/${auditQuery(filters)}`, { signal }).then(
      normalizeFindingPage,
    ),

  finding: (id: number, signal?: AbortSignal) =>
    request<AuditFindingDetail>(`/api/audit/findings/${id}/`, { signal }),

  saveFinding: (input: FindingInput, id?: number) => {
    const { files, ...fields } = input;
    return request<AuditFindingDetail>(id ? `/api/audit/findings/${id}/` : '/api/audit/findings/', {
      method: id ? 'PATCH' : 'POST',
      body: formData(fields, files, 'evidence_files'),
    });
  },

  formOptions: (signal?: AbortSignal) =>
    request<unknown>('/api/audit/form-options/', { signal }).then(normalizeFormOptions),
};
