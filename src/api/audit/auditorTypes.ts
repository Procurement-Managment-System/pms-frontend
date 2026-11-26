/**
 * Shapes returned by the Internal Auditor API. The backend owns them; see
 * docs/auditor-api-contract.md for the full contract.
 */
import type { AuditActivityRecord } from '../activity.ts';

export type AuditRecordType =
  | 'requisition'
  | 'rfq'
  | 'quotation'
  | 'contract'
  | 'purchase_order'
  | 'goods_receipt'
  | 'invoice'
  | 'payment';

export interface AuditPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AuditOption {
  value: string;
  label: string;
}

export interface AuditRecordRef {
  type: AuditRecordType;
  id: number;
  reference: string;
  title: string;
}

export type Severity = 'low' | 'medium' | 'high';

// ------------------------------------------------------------------ overview
/** One count in a breakdown, e.g. requisitions with status "APPROVED". */
export interface AuditCount {
  key: string;
  label: string;
  count: number;
}

/** A requisition the backend lists as needing attention (emergency, returned, disputed…). */
export interface AuditAttentionItem {
  id: number;
  title: string;
  status: string;
  department: string | null;
  reasons: string[];
  updated_at: string | null;
}

export interface AuditRecentPayment {
  id: number;
  requisition_id: number | null;
  amount: string | null;
  currency: string | null;
  transaction_reference: string | null;
  payment_date: string | null;
  status: string;
}

/**
 * `GET /api/audit/overview/` as the backend returns it today. Monthly activity and money totals
 * are requested in docs/auditor-api-contract.md; their panels appear once the backend sends them.
 */
export interface AuditOverview {
  procurement: {
    total_requisitions: number | null;
    by_status: AuditCount[];
    purchase_orders: number | null;
    deliveries: number | null;
    contracts: number | null;
  };
  approvals: {
    pending: number | null;
    approved: number | null;
    returned: number | null;
    rejected: number | null;
    active_delegations: number | null;
    recent: AuditActivityRecord[];
  };
  financial: {
    by_payment_status: AuditCount[];
    payments_recorded: number | null;
    budget_exceptions_requested: number | null;
    budget_exceptions_authorised: number | null;
    recent_payments: AuditRecentPayment[];
  };
  attention: { counts: AuditCount[]; items: AuditAttentionItem[] };
  audit_items: { total: number | null; by_module: AuditCount[]; recent: AuditActivityRecord[] };
  generated_at: string | null;
  /** Requested: monthly counts for the activity chart. Empty until the backend sends them. */
  activity: { month: string; requisitions: number; purchase_orders: number; payments: number }[];
  /** Requested: money totals for the financial position panel. Null until sent. */
  financial_position: {
    approved_budget: string | null;
    committed: string | null;
    invoiced: string | null;
    paid: string | null;
  } | null;
}

// ------------------------------------------------------------------ records
export interface AuditRecordSummary extends AuditRecordRef {
  school: string | null;
  department: string | null;
  value: string | null;
  last_activity_at: string | null;
  status: string;
  status_label: string;
  /** Supporting documents attached to the record. */
  documents_attached: number;
  open_exceptions: number;
  flag_label: string | null;
}

export interface AuditRecordFilters {
  type?: AuditRecordType | '';
  search?: string;
  school?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  flagged?: boolean;
  page?: number;
  page_size?: number;
}

export type AuditRecordPage = AuditPage<AuditRecordSummary> & {
  type_counts: Partial<Record<AuditRecordType | 'all', number>>;
  schools: string[];
  statuses: AuditOption[];
};

export interface AuditApproval {
  sequence: number;
  stage: string;
  approver: string | null;
  approver_role: string | null;
  decision: string;
  decision_label: string;
  decided_at: string | null;
  duration_seconds: number | null;
  comment: string;
}

/**
 * An automatic check of the record against procurement requirements: approval order,
 * self-approval, approval limits, quotations, required documents and matching amounts.
 */
export interface AuditCheck {
  key: string;
  /** Groups the checks on screen, e.g. "Approvals", "Documents", "Amounts". */
  group: string;
  label: string;
  detail: string;
  result: 'pass' | 'warning' | 'fail';
}

export interface AuditMatchLine {
  item: string;
  description: string;
  ordered_quantity: string;
  unit_price: string;
  received_quantity: string;
  invoiced_quantity: string;
  variance: string;
  match: 'matched' | 'variance' | 'pending';
  match_label: string;
}

export interface AuditFinancial {
  budget_line: string | null;
  budget_available_before: string | null;
  committed: string | null;
  received_value: string | null;
  invoiced: string | null;
  paid: string | null;
  lines: AuditMatchLine[];
  payment: {
    reference: string;
    paid_at: string | null;
    method: string | null;
    payee: string | null;
    prepared_by: string | null;
    authorised_by: string | null;
    external_reference: string | null;
  } | null;
  alerts: string[];
}

export interface AuditDocument {
  id: number | null;
  stage: string;
  name: string;
  uploaded_by: string | null;
  uploaded_at: string | null;
  /** True when the backend knows this document is required for the record. */
  required: boolean;
  /** A required document that is absent; `id` is then null. */
  missing: boolean;
  requirement: string | null;
  content_type: string | null;
  size: number | null;
  version: number | null;
}

export interface AuditRecordDetail extends AuditRecordSummary {
  requester: string | null;
  created_at: string | null;
  supplier: string | null;
  purchase_order_reference: string | null;
  cycle_days: number | null;
  lifecycle: {
    stage: string;
    status: 'completed' | 'current' | 'upcoming' | 'skipped';
    date: string | null;
  }[];
  approvals: AuditApproval[];
  checks: AuditCheck[];
  financial: AuditFinancial | null;
  documents: AuditDocument[];
  linked: (AuditRecordRef & { label: string })[];

  audit_object: { object_type: string; object_id: string } | null;
}

// ------------------------------------------------------------------ financial records
export type FinancialView = 'orders' | 'invoices' | 'payments' | 'budgets';

export interface AuditFinancialSummary {
  approved_budget: string | null;
  committed: string | null;
  invoiced: string | null;
  paid: string | null;
  budget_lines: number | null;
  purchase_orders: number | null;
  orders_with_variance: number | null;
  invoices: number | null;
  payments: number | null;
}

export interface AuditOrderMatch {
  id: number;
  reference: string;
  supplier: string | null;
  school: string | null;
  order_value: string | null;
  received_value: string | null;
  invoiced_value: string | null;
  paid_value: string | null;
  variance: string | null;
  match_status: string;
  match_label: string;
  record: AuditRecordRef | null;
}

export interface AuditInvoiceRow {
  id: number;
  reference: string;
  supplier: string | null;
  purchase_order_reference: string | null;
  invoice_date: string | null;
  amount: string | null;
  status: string;
  status_label: string;
  record: AuditRecordRef | null;
}

export interface AuditPaymentRow {
  id: number;
  reference: string;
  payee: string | null;
  invoice_reference: string | null;
  paid_at: string | null;
  amount: string | null;
  method: string | null;
  authorised_by: string | null;
  record: AuditRecordRef | null;
}

export interface AuditBudgetRow {
  id: number;
  budget_line: string;
  school: string | null;
  department: string | null;
  approved: string | null;
  committed: string | null;
  available: string | null;
}

export interface FinancialFilters {
  search?: string;
  school?: string;
  variances_only?: boolean;
  date_from?: string;
  date_to?: string;
  page?: number;
}

export type * from './auditorWorkTypes.ts';
