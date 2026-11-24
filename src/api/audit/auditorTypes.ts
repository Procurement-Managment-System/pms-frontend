/**
 * Shapes returned by the Internal Auditor API. The backend owns them; see
 * docs/auditor-api-contract.md for the full contract.
 */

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
export interface AuditOverview {
  period: { date_from: string | null; date_to: string | null };
  totals: {
    records: number | null;
    approvals_completed: number | null;
    approvals_within_target_percent: number | null;
    committed_spend: string | null;
    purchase_orders: number | null;
    open_exceptions: number | null;
    high_risk_exceptions: number | null;
  };
  activity: { month: string; requisitions: number; purchase_orders: number; payments: number }[];
  financial_position: {
    approved_budget: string | null;
    committed: string | null;
    invoiced: string | null;
    paid: string | null;
    paid_above_receipts: string | null;
    orders_paid_above_receipts: number | null;
  };
  exceptions_by_type: { type: string; label: string; count: number }[];
  audit_plan: {
    id: number;
    area: string;
    sample_size: number;
    reviewed: number;
    status: 'not_started' | 'in_progress' | 'completed';
    due_date: string | null;
  }[];
}

// ------------------------------------------------------------------ records
export interface AuditRecordSummary extends AuditRecordRef {
  school: string | null;
  department: string | null;
  value: string | null;
  last_activity_at: string | null;
  status: string;
  status_label: string;
  evidence: { attached: number; required: number };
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

export interface AuditCheck {
  key: string;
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
  postings: {
    date: string;
    entry: string;
    reference: string;
    amount: string;
    recorded_by: string | null;
  }[];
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
  required: boolean;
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
  approval_checks: AuditCheck[];
  financial: AuditFinancial | null;
  documents: AuditDocument[];
  linked: (AuditRecordRef & { label: string })[];
  compliance: { checked: number; total: number } | null;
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
