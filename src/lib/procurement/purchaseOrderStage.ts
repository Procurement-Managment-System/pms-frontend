import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';

export type PurchaseOrderStage = 'All' | 'Not sent' | 'Send failed' | 'With supplier' | 'Delayed' | 'Receiving' | 'Disputed';

/** Where the order stands from the procurement officer's point of view. */
export function orderStage(order: PurchaseOrderRecord): Exclude<PurchaseOrderStage, 'All'> {
  if (order.status === 'DISPUTED') return 'Disputed';
  if (order.delivery_status === 'FAILED') return 'Send failed';
  if (order.delivery_status !== 'SENT') return 'Not sent';
  if (order.status === 'PARTIALLY_RECEIVED' || order.status === 'RECEIVED') return 'Receiving';
  if (order.latest_delivery_update?.status === 'DELAYED') return 'Delayed';
  return 'With supplier';
}

