import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { requisitionAmount } from '../requisitions/amount.ts';

/** How much approved spending Procurement has turned into purchase orders. */
export interface OrderedValueSummary {
  /** Total of the purchase orders raised. */
  ordered: number;
  /** Estimated value of approved requisitions that have no purchase order yet. */
  awaiting: number;
  /** ordered + awaiting: the approved value Procurement is responsible for. */
  approved: number;
  /** Share of `approved` already ordered, as a whole percent; null when there is nothing to measure. */
  percent: number | null;
  orderCount: number;
  awaitingCount: number;
  /** Approved requisitions without a purchase order whose value is not known yet (left out of `awaiting`). */
  unpricedCount: number;
}

type ApprovedRequisition = Pick<RequisitionRecord, 'id' | 'status' | 'estimated_total' | 'items'>;
type Order = Pick<PurchaseOrderRecord, 'requisition' | 'total'>;

function amount(value: unknown): number | null {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Ordered value uses the purchase orders' own totals. Awaiting value uses each approved
 * requisition's estimate (or its priced lines), because no order price exists for it yet.
 */
export function orderedValueSummary(
  requisitions: readonly ApprovedRequisition[],
  orders: readonly Order[],
): OrderedValueSummary {
  const ordered = orders.reduce((sum, order) => sum + (amount(order.total) ?? 0), 0);
  const orderedRequisitions = new Set(orders.map((order) => order.requisition));
  let awaiting = 0;
  let awaitingCount = 0;
  let unpricedCount = 0;
  for (const requisition of requisitions) {
    if (requisition.status !== 'APPROVED' || orderedRequisitions.has(requisition.id)) continue;
    const value = requisitionAmount(requisition);
    if (value == null) {
      unpricedCount += 1;
      continue;
    }
    awaiting += value;
    awaitingCount += 1;
  }
  const approved = ordered + awaiting;
  let percent: number | null = null;
  if (approved > 0) {
    percent = Math.round((ordered / approved) * 100);
    // Never round a remaining balance away to 100%, or a small order down to 0%.
    if (awaiting > 0) percent = Math.min(percent, 99);
    if (ordered > 0) percent = Math.max(percent, 1);
  }
  return {
    ordered,
    awaiting,
    approved,
    percent,
    orderCount: orders.length,
    awaitingCount,
    unpricedCount,
  };
}
