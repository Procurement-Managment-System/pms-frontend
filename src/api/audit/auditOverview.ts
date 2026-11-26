import type { AuditActivityRecord } from '../activity.ts';
import type { AuditCount, AuditOverview } from './auditorTypes.ts';
import { isObject, list, num, text } from './normalize.ts';

/** "RETURNED_FOR_REVISION" → "Returned for revision"; "requisitions" → "Requisitions". */
export function humanizeCode(value: string): string {
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : value;
}

/** `{ APPROVED: 4, DRAFT: 2 }` → counts, largest first. */
function countList(value: unknown, labels: Record<string, string> = {}): AuditCount[] {
  if (!isObject(value)) return [];
  return Object.entries(value)
    .map(([key, count]) => ({
      key,
      label: labels[key] ?? humanizeCode(key),
      count: num(count) ?? 0,
    }))
    .sort((a, b) => b.count - a.count);
}

const ATTENTION_LABELS: Record<string, string> = {
  emergency: 'Emergency requests',
  returned: 'Returned for revision',
  rejected: 'Rejected',
  disputed: 'Disputed deliveries',
  budget_exception_requested: 'Budget exceptions requested',
  budget_exception_authorized: 'Budget exceptions authorised',
  legal_hold: 'On legal hold',
};

function attentionReasons(item: Record<string, unknown>): string[] {
  const status = text(item.status) ?? '';
  return [
    item.is_emergency === true && 'Emergency',
    status === 'RETURNED_FOR_REVISION' && 'Returned',
    status === 'REJECTED' && 'Rejected',
    status === 'DISPUTED' && 'Disputed',
    item.budget_exception_requested === true && 'Budget exception requested',
    item.budget_exception_authorized === true && 'Budget exception authorised',
    item.is_legal_hold === true && 'Legal hold',
  ].filter((reason): reason is string => Boolean(reason));
}

/** Reads `GET /api/audit/overview/` as the backend sends it (AuditorOverviewView). */
export function normalizeOverview(value: unknown): AuditOverview {
  const data = isObject(value) ? value : {};
  const section = (key: string) => {
    const part = data[key];
    return isObject(part) ? part : {};
  };
  const counts = (key: string) => {
    const part = section(key).counts;
    return isObject(part) ? part : {};
  };
  const procurement = counts('procurement_activity');
  const approvals = counts('approvals');
  const financial = counts('financial_records');
  const attention = counts('exceptions');
  const audit = counts('audit_items');
  const money = isObject(data.financial_position) ? data.financial_position : null;
  return {
    procurement: {
      total_requisitions: num(procurement.total_requisitions),
      by_status: countList(procurement.by_status),
      purchase_orders: num(procurement.purchase_orders),
      deliveries: num(procurement.deliveries),
      contracts: num(procurement.contracts),
    },
    approvals: {
      pending: num(approvals.pending_requisitions),
      approved: num(approvals.approved_requisitions),
      returned: num(approvals.returned_requisitions),
      rejected: num(approvals.rejected_requisitions),
      active_delegations: num(approvals.active_delegations),
      recent: list<AuditActivityRecord>(section('approvals').recent),
    },
    financial: {
      by_payment_status: countList(financial.by_payment_status),
      payments_recorded: num(financial.payments_recorded),
      budget_exceptions_requested: num(financial.budget_exception_requested),
      budget_exceptions_authorised: num(financial.budget_exception_authorized),
      recent_payments: list<Record<string, unknown>>(section('financial_records').recent_payments)
        .filter(isObject)
        .map((payment) => ({
          id: num(payment.id) ?? 0,
          requisition_id: num(payment.requisition_id),
          amount: text(payment.amount),
          currency: text(payment.currency),
          transaction_reference: text(payment.transaction_reference),
          payment_date: text(payment.payment_date),
          status: text(payment.status) ?? '',
        })),
    },
    attention: {
      counts: countList(attention, ATTENTION_LABELS).filter((item) => item.count > 0),
      items: list<Record<string, unknown>>(section('exceptions').items)
        .filter(isObject)
        .map((item) => ({
          id: num(item.id) ?? 0,
          title: text(item.title) ?? '',
          status: text(item.status) ?? '',
          department: text(item.department),
          reasons: attentionReasons(item),
          updated_at: text(item.updated_at),
        })),
    },
    audit_items: {
      total: num(audit.total),
      by_module: countList(audit.by_module),
      recent: list<AuditActivityRecord>(section('audit_items').recent),
    },
    generated_at: text(data.generated_at),
    activity: list<AuditOverview['activity'][number]>(data.activity),
    financial_position: money
      ? {
          approved_budget: text(money.approved_budget),
          committed: text(money.committed),
          invoiced: text(money.invoiced),
          paid: text(money.paid),
        }
      : null,
  };
}
