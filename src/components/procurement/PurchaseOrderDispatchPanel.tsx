import { Button } from '../../design-system/index.ts';
import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';

export function PurchaseOrderDispatchPanel({ order, onSend, busy }: { order: PurchaseOrderRecord; onSend: (recipients: number[]) => void; busy: boolean }) {
  const delivered = (order.receiving_status && order.receiving_status !== 'NOT_RECEIVED') || order.latest_delivery_update?.status === 'DELIVERED';
  return <section className="grid gap-2 rounded-lg border border-line bg-surface p-4" aria-label="Send purchase order">
    <h3 className="m-0 text-sm font-bold">Send to supplier</h3>
    <p className="m-0 text-xs text-muted">The saved PDF will be attached and sent to {order.supplier_email}. You can download it without sending.</p>
    <Button disabled={busy || Boolean(delivered) || order.delivery_status === 'SENT'} onClick={() => onSend([])}>
      {busy ? 'Sending…' : order.delivery_status === 'FAILED' ? 'Retry sending to supplier' : 'Send purchase order'}
    </Button>
  </section>;
}
