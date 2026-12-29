import { Button } from '../../design-system/index.ts';
import type { PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { PurchaseOrderSigningPanel } from './PurchaseOrderSigningPanel.tsx';

export function PurchaseOrderDispatchPanel({ order, onSend, busy, onChange }: { order: PurchaseOrderRecord; onSend: (recipients: number[]) => void; busy: boolean; onChange: (order: PurchaseOrderRecord) => void }) {
  // Award-backed orders are emailed to the supplier when the CFO signs them,
  // so until then procurement sends them to the CFO instead of the supplier.
  if (order.requires_cfo_signature && order.signing_state !== 'SIGNED') {
    return <PurchaseOrderSigningPanel order={order} role="procurement" onChange={onChange} />;
  }
  const delivered = (order.receiving_status && order.receiving_status !== 'NOT_RECEIVED') || order.latest_delivery_update?.status === 'DELIVERED';
  return <section className="grid gap-2 rounded-lg border border-line bg-surface p-4" aria-label="Send purchase order">
    <h3 className="m-0 text-sm font-bold">Send to supplier</h3>
    <p className="m-0 text-xs text-muted">The saved PDF will be attached and sent to {order.supplier_email}. You can download it without sending.</p>
    <Button disabled={busy || Boolean(delivered) || order.delivery_status === 'SENT'} onClick={() => onSend([])}>
      {busy ? 'Sending…' : order.delivery_status === 'FAILED' ? 'Retry sending to supplier' : 'Send purchase order'}
    </Button>
  </section>;
}
