import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { emitToast } from '../../hooks/useToast.ts';
import type { Navigate } from '../../types';

export function handleOrderDelivery(order: PurchaseOrderRecord, navigate: Navigate) {
  if (order.delivery_status === 'SENT') {
    emitToast(`${order.reference} sent successfully to ${order.supplier_name}.`);
    navigate('Sourcing & RFQs');
    return '';
  }
  if (order.delivery_status === 'FAILED') {
    return `${order.reference} could not be sent. ${order.last_error || 'Check email setup and retry.'}`;
  }
  return `${order.reference} is queued for delivery. Refresh to check its status.`;
}
