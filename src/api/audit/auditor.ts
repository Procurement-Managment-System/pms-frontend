import { ApiError, request } from '../client.ts';

/**
 * Internal Auditor API (see docs/auditor-api-contract.md).
 *
 * Every procurement record is read-only here. The only writes are the auditor's own work:
 * compliance review results, exceptions, findings and generated reports. None of these change
 * a requisition, order, receipt, invoice or payment.
 *
 * The backend routes under /api/audit/ are WAITING FOR BACKEND (docs/backend-requests.md).
 * Until they exist, screens show `auditUnavailableMessage` instead of sample data.
 */

import type {
  AuditRecordType,
  AuditPage,
  AuditOption,
  AuditRecordRef,
  AuditOverview,
  AuditRecordSummary,
  AuditRecordFilters,
  AuditRecordPage,
  AuditRecordDetail,
  FinancialView,
  AuditFinancialSummary,
  FinancialFilters,
  ComplianceResult,
  ComplianceReview,
  AuditException,
  AuditExceptionPage,
  ExceptionFilters,
  NewException,
  AuditFinding,
  AuditFindingDetail,
  AuditFindingPage,
  FindingFilters,
  FindingInput,
  AuditReport,
  ReportRequest,
  AuditFormOptions,
} from './auditorTypes.ts';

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
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const text = (value: unknown): string | null =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null;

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

export function normalizeOverview(value: unknown): AuditOverview {
  const data = isObject(value) ? value : {};
  const period = isObject(data.period) ? data.period : {};
  const totals = isObject(data.totals) ? data.totals : {};
  const money = isObject(data.financial_position) ? data.financial_position : {};
  return {
    period: { date_from: text(period.date_from), date_to: text(period.date_to) },
    totals: {
      records: num(totals.records),
      approvals_completed: num(totals.approvals_completed),
      approvals_within_target_percent: num(totals.approvals_within_target_percent),
      committed_spend: text(totals.committed_spend),
      purchase_orders: num(totals.purchase_orders),
      open_exceptions: num(totals.open_exceptions),
      high_risk_exceptions: num(totals.high_risk_exceptions),
    },
    activity: list<AuditOverview['activity'][number]>(data.activity),
    financial_position: {
      approved_budget: text(money.approved_budget),
      committed: text(money.committed),
      invoiced: text(money.invoiced),
      paid: text(money.paid),
      paid_above_receipts: text(money.paid_above_receipts),
      orders_paid_above_receipts: num(money.orders_paid_above_receipts),
    },
    exceptions_by_type: list<AuditOverview['exceptions_by_type'][number]>(data.exceptions_by_type),
    audit_plan: list<AuditOverview['audit_plan'][number]>(data.audit_plan),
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
    evidence: isObject(data.evidence) ? data.evidence : { attached: 0, required: 0 },
    lifecycle: list(data.lifecycle),
    approvals: list(data.approvals),
    approval_checks: list(data.approval_checks),
    financial: isObject(data.financial)
      ? {
          ...data.financial,
          lines: list(data.financial.lines),
          postings: list(data.financial.postings),
          alerts: list(data.financial.alerts),
          payment: isObject(data.financial.payment) ? data.financial.payment : null,
        }
      : null,
    documents: list(data.documents),
    linked: list(data.linked),
    compliance: isObject(data.compliance) ? data.compliance : null,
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
      under_investigation: num(summary.under_investigation),
      awaiting_response: num(summary.awaiting_response),
      high_risk: num(summary.high_risk),
      records_affected: num(summary.records_affected),
      overdue_responses: num(summary.overdue_responses),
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
    requirements: list(data.requirements),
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

export function normalizeComplianceReview(value: unknown): ComplianceReview {
  if (!isObject(value) || !isObject(value.record)) {
    throw new ApiError('The compliance checklist could not be read. Try again later.');
  }
  const data = value as unknown as ComplianceReview;
  return {
    ...data,
    requirements: list(data.requirements),
    next_record: isObject(data.next_record) ? data.next_record : null,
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

  compliance: (type: AuditRecordType, id: number, signal?: AbortSignal) =>
    request<unknown>(
      `/api/audit/compliance-reviews/${auditQuery({ record_type: type, record_id: id })}`,
      { signal },
    ).then(normalizeComplianceReview),

  saveCompliance: (
    type: AuditRecordType,
    id: number,
    results: { requirement_id: number; result: ComplianceResult | null; note: string }[],
  ) =>
    request<unknown>('/api/audit/compliance-reviews/', {
      method: 'PUT',
      body: JSON.stringify({ record_type: type, record_id: id, results }),
    }).then(normalizeComplianceReview),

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

  reports: (signal?: AbortSignal) =>
    request<unknown>('/api/audit/reports/', { signal }).then((value) =>
      normalizePage<AuditReport>(value),
    ),

  generateReport: (input: ReportRequest) =>
    request<AuditReport>('/api/audit/reports/', { method: 'POST', body: JSON.stringify(input) }),

  previewReport: (input: ReportRequest) =>
    request<Blob>(
      '/api/audit/reports/preview/',
      { method: 'POST', body: JSON.stringify({ ...input, format: 'pdf' }) },
      false,
      'blob',
    ),

  reportFile: (id: number) =>
    request<Blob>(`/api/audit/reports/${id}/download/`, {}, false, 'blob'),
};
