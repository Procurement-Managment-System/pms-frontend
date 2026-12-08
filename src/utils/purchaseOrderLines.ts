import type { RequisitionDraftItem } from '../api/requisitions/requisitions.ts';

type TypedRequisition = { request_type?: string | null; items?: RequisitionDraftItem[] };

/** Lines a purchase order covers: every line on a goods request, goods lines on a mixed one. */
export function purchaseOrderItems<T extends TypedRequisition>(record: T): RequisitionDraftItem[] {
  const items = record.items ?? [];
  if (record.request_type === 'mixed') return items.filter((item) => item.item_type !== 'services');
  return record.request_type === 'goods' ? items : [];
}

/** Goods requests, and Goods & services requests with at least one goods line, can get a purchase order. */
export function needsPurchaseOrder(record: TypedRequisition): boolean {
  if (record.request_type === 'goods') return true;
  if (record.request_type !== 'mixed') return false;
  // List endpoints may omit lines; then assume the mixed request has goods to order.
  return !record.items || purchaseOrderItems(record).length > 0;
}

/** The record as the purchase-order screen should see it: service lines of a mixed request removed. */
export const withPurchaseOrderItems = <T extends TypedRequisition>(record: T): T =>
  record.request_type === 'mixed' ? { ...record, items: purchaseOrderItems(record) } : record;
