/**
 * The Internal Auditor workspace: Activity, Requests and Issues.
 *
 * Contract: docs/auditor-api-contract.md. Parts that need the backend update (roles on events,
 * request links and history, issues) fall back or report "not available yet" until it ships.
 */
import { ApiError, request } from '../client.ts';
import {
  activityApi,
  type AuditActivityPage,
  type AuditActivityRecord,
  type AuditLogFilters,
} from '../activity.ts';
import {
  normalizeRequisition,
  requisitionsApi,
  type RawRequisition,
  type RequisitionRecord,
} from '../requisitions/requisitions.ts';

// ------------------------------------------------------------------ roles and areas
/** Role keys the backend stores in `AuditLog.actor_role`. */
export type AuditRoleKey =
  | 'requester'
  | 'department_head'
  | 'budget_holder'
  | 'finance'
  | 'procurement'
  | 'cfo'
  | 'board'
  | 'admin'
  | 'contract_officer'
  | 'store_manager'
  | 'auditor'
  | 'system';

export interface AuditRole {
  key: AuditRoleKey;
  /** Tab label (plural). */
  label: string;
  /** One person in the role. */
  singular: string;
}

/** Shown as tabs, in this order. */
export const MAIN_ROLES: AuditRole[] = [
  { key: 'requester', label: 'Requesters', singular: 'Requester' },
  { key: 'department_head', label: 'Dept heads', singular: 'Department head' },
  { key: 'budget_holder', label: 'Budget holders', singular: 'Budget holder' },
  { key: 'finance', label: 'Finance', singular: 'Finance' },
  { key: 'procurement', label: 'Procurement', singular: 'Procurement' },
];

/** Under "More". */
export const MORE_ROLES: AuditRole[] = [
  { key: 'cfo', label: 'CFO', singular: 'CFO' },
  { key: 'board', label: 'Board members', singular: 'Board member' },
  { key: 'admin', label: 'Administrators', singular: 'Administrator' },
  { key: 'contract_officer', label: 'Contract officers', singular: 'Contract officer' },
  { key: 'store_manager', label: 'Store managers', singular: 'Store manager' },
];

/** Roles that appear on events but have no tab of their own (their events are under All). */
const OTHER_ROLES: AuditRole[] = [
  { key: 'auditor', label: 'Auditors', singular: 'Auditor' },
  { key: 'system', label: 'System', singular: 'System' },
];

const ALL_ROLES = [...MAIN_ROLES, ...MORE_ROLES, ...OTHER_ROLES];

/** "Budget holder" for `budget_holder`; any other text is shown as sent. */
export function roleName(role: string | null | undefined): string {
  if (!role) return '';
  return ALL_ROLES.find((item) => item.key === role)?.singular ?? role;
}

export interface AuditArea {
  value: string;
  label: string;
  /** `AuditLog.object_type` values (Django model labels). */
  types: string[];
}

/** The "area" filter: each area is the record types it covers. */
export const AUDIT_AREAS: AuditArea[] = [
  {
    value: 'requests',
    label: 'Requests',
    types: [
      'requisitions.Requisition',
      'requisitions.RequisitionItem',
      'requisitions.RequisitionAttachment',
      'requisitions.RequisitionReview',
    ],
  },
  {
    value: 'rfqs',
    label: 'RFQs',
    types: [
      'requisitions.Solicitation',
      'requisitions.SolicitationInvitation',
      'requisitions.SolicitationClarification',
      'requisitions.QuotationDocument',
    ],
  },
  {
    value: 'quotations',
    label: 'Quotations',
    types: [
      'requisitions.SupplierQuote',
      'requisitions.SupplierQuoteAttachment',
      'requisitions.BidEvaluation',
      'requisitions.Award',
    ],
  },
  {
    value: 'purchase_orders',
    label: 'Purchase orders',
    types: ['requisitions.PurchaseOrder', 'requisitions.PurchaseOrderDeliveryUpdate'],
  },
  {
    value: 'deliveries',
    label: 'Deliveries',
    types: ['deliveries.Delivery', 'stores.GoodsReceipt', 'stores.DeliveryDiscrepancy'],
  },
  { value: 'invoices', label: 'Invoices', types: ['invoices.SupplierInvoice'] },
  { value: 'payments', label: 'Payments', types: ['requisitions.RequisitionPayment'] },
  { value: 'sage', label: 'SAGE', types: ['stores.SageSyncRecord'] },
];

// ------------------------------------------------------------------ helpers
/** The endpoint is not on this server yet (the backend update has not shipped). */
export const isNotAvailable = (error: unknown) =>
  error instanceof ApiError &&
  (error.status === 404 || error.status === 405 || error.status === 501);

function query(params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

function formData(fields: Record<string, string | number | null | undefined>, files: File[]) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') body.append(key, String(value));
  });
  files.forEach((file) => body.append('evidence_files', file));
  return body;
}

export interface Page<T> {
  count: number;
  next?: string | null;
  previous?: string | null;
  results: T[];
}

// ------------------------------------------------------------------ activity
export interface ActivityFilters {
  search?: string;
  action?: string;
  /** Comma-separated role keys. */
  role?: string;
  /** One area's `types`, comma-separated. */
  object_type?: string;
  /** The older single "module" filter, used while roles are not on the server. */
  module?: string;
  date_from?: string;
  date_to?: string;
}

export interface RoleCounts {
  total: number;
  counts: { role: string; count: number }[];
}

export const activityWorkspaceApi = {
  events: (filters: ActivityFilters & { page: number; page_size: number }, signal?: AbortSignal) =>
    request<AuditActivityPage>(`/api/audit-logs/${query({ ...filters })}`, { signal }),

  /** Every page, for the CSV export. */
  allEvents: (filters: ActivityFilters, signal?: AbortSignal) =>
    activityApi.auditLogsAll(filters as AuditLogFilters, signal),

  /** Counts per role for the tabs; rejects with a 404 until the server has roles. */
  roleCounts: (filters: Omit<ActivityFilters, 'role'>, signal?: AbortSignal) =>
    request<RoleCounts>(`/api/audit-logs/role-counts/${query({ ...filters })}`, { signal }),
};

// ------------------------------------------------------------------ requests
export interface RequestFilters {
  search?: string;
  status?: string;
  page: number;
  page_size: number;
}

export type RequestLinkType =
  'rfq' | 'quote' | 'purchase_order' | 'goods_receipt' | 'sage_sync' | 'invoice' | 'payment';

export interface RequestLink {
  type: RequestLinkType | string;
  id: number;
  reference: string;
  status: string;
}

export interface RequestFile {
  id: number;
  name: string;
  source: string;
  uploaded_at: string | null;
  download_url: string;
}

export interface RequestPanel {
  reference: string;
  links: RequestLink[];
  files: RequestFile[];
  open_issues: AuditIssue[];
}

export interface RequestHistory extends Page<AuditActivityRecord> {
  /** True when only the request's own events could be loaded (server not updated yet). */
  partial: boolean;
}

export const auditRequestsApi = {
  list: async (filters: RequestFilters, signal?: AbortSignal): Promise<Page<RequisitionRecord>> => {
    const page = await request<Page<RawRequisition>>(`/api/requisitions/${query({ ...filters })}`, {
      signal,
    });
    return { ...page, results: page.results.map(normalizeRequisition) };
  },

  get: (id: number, signal?: AbortSignal) => requisitionsApi.getVisible(id, signal),

  approvals: (id: number, signal?: AbortSignal) => requisitionsApi.approvalHistory(id, signal),

  /** Links, files and open issues; null until the server has the audit request endpoint. */
  panel: async (id: number, signal?: AbortSignal): Promise<RequestPanel | null> => {
    try {
      return await request<RequestPanel>(`/api/audit/requests/${id}/`, { signal });
    } catch (error) {
      if (isNotAvailable(error)) return null;
      throw error;
    }
  },

  /** The request and everything linked to it; only the request's own events on an older server. */
  history: async (
    id: number,
    page: number,
    pageSize: number,
    signal?: AbortSignal,
  ): Promise<RequestHistory> => {
    try {
      const result = await request<Page<AuditActivityRecord>>(
        `/api/audit/requests/${id}/history/${query({ page, page_size: pageSize })}`,
        { signal },
      );
      return { ...result, partial: false };
    } catch (error) {
      if (!isNotAvailable(error)) throw error;
      const result = await request<Page<AuditActivityRecord>>(
        `/api/audit-logs/${query({ object_type: 'requisitions.Requisition', object_id: id, page, page_size: pageSize })}`,
        { signal },
      );
      return { ...result, partial: true };
    }
  },
};

// ------------------------------------------------------------------ issues
export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IssueStatus = 'awaiting_reply' | 'to_review' | 'closed';

export const ISSUE_SEVERITIES: { value: IssueSeverity; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

export const ISSUE_TABS: { value: IssueStatus; label: string }[] = [
  { value: 'to_review', label: 'To review' },
  { value: 'awaiting_reply', label: 'Awaiting reply' },
  { value: 'closed', label: 'Closed' },
];

export interface IssuePerson {
  id: number;
  name: string;
  role?: string | null;
}

export interface AuditIssue {
  id: number;
  reference: string;
  title: string;
  severity: IssueSeverity;
  status: IssueStatus;
  record_type: string;
  record_id: string;
  record_reference: string;
  owner: IssuePerson | null;
  due_date: string | null;
  overdue: boolean;
  escalated: boolean;
  follow_up_count: number;
  replied_at: string | null;
  /** When the issue was escalated to the CFO and board (Critical). */
  escalated_at?: string | null;
}

/** What the signed-in user may do on an issue (from the server). */
export interface IssuePermissions {
  edit: boolean;
  reply: boolean;
  follow_up: boolean;
  close: boolean;
}

export interface IssueFile {
  id: number;
  name: string;
  download_url: string;
}

export interface IssueReply {
  id: number;
  kind: 'owner_reply' | 'follow_up_request' | 'closing_note';
  author: IssuePerson | null;
  message: string;
  created_at: string;
  evidence: IssueFile[];
}

export interface AuditIssueDetail extends AuditIssue {
  description: string;
  recommendation: string;
  created_by: IssuePerson | null;
  created_at: string;
  replies: IssueReply[];
  evidence: IssueFile[];
  timeline: AuditActivityRecord[];
  permissions?: IssuePermissions;
}

export interface IssuePage extends Page<AuditIssue> {
  counts: Record<IssueStatus, number>;
}

/** What an issue is raised on: a record, or an Activity event. */
export type IssueTarget =
  | { kind: 'record'; record_type: string; record_id: string; label: string }
  | { kind: 'event'; audit_log_id: number; label: string };

export interface NewIssue {
  title: string;
  severity: IssueSeverity;
  description: string;
  recommendation: string;
  owner_id: number;
  due_date: string;
  target: IssueTarget;
  files: File[];
}

export const issuesApi = {
  list: (
    filters: { status: IssueStatus; search?: string; page: number; page_size: number },
    signal?: AbortSignal,
  ) =>
    request<IssuePage>(`/api/audit/issues/${query({ ...filters, stage: filters.status })}`, {
      signal,
    }),

  get: (id: number, signal?: AbortSignal) =>
    request<AuditIssueDetail>(`/api/audit/issues/${id}/`, { signal }),

  create: ({ target, files, ...fields }: NewIssue) =>
    request<AuditIssueDetail>('/api/audit/issues/', {
      method: 'POST',
      body: formData(
        target.kind === 'record'
          ? { ...fields, record_type: target.record_type, record_id: target.record_id }
          : { ...fields, audit_log_id: target.audit_log_id },
        files,
      ),
    }),

  followUp: (id: number, message: string, dueDate: string) =>
    request<AuditIssueDetail>(`/api/audit/issues/${id}/follow-up/`, {
      method: 'POST',
      body: JSON.stringify({ message, due_date: dueDate }),
    }),

  close: (id: number, message: string, files: File[]) =>
    request<AuditIssueDetail>(`/api/audit/issues/${id}/close/`, {
      method: 'POST',
      body: formData({ message }, files),
    }),

  /** People an issue can be assigned to. */
  owners: async (signal?: AbortSignal): Promise<IssuePerson[]> => {
    const options = await request<{ owners?: IssuePerson[]; responders?: IssuePerson[] }>(
      '/api/audit/form-options/',
      { signal },
    );
    return options.owners ?? options.responders ?? [];
  },
};

/** "ISS-0005", from the server or built from the id. */
export const issueReference = (issue: Pick<AuditIssue, 'id' | 'reference'>) =>
  issue.reference || `ISS-${String(issue.id).padStart(4, '0')}`;
