import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCheck, LuTruck, LuArrowLeft } from 'react-icons/lu';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, Dialog, Textarea } from '../design-system/ui/index.ts';
import { purchaseOrderStatus } from '../lib/status/index.ts';
import { FinanceDecisionDialog } from '../components/finance/FinanceDecisionDialog.tsx';
import { supplierPortalApi, type SupplierPurchaseOrder } from '../api/supplierPortal.ts';

type OrderStatus = string;
type OrderItem = { description: string; quantity: number; unitPrice: number; delivery: 'Delivered' | 'Pending' };
type SupplierOrder = {
  id: number; number: string; rfq: string; value: number; issued: string; expected: string; status: OrderStatus;
  supplier: string; award: string; location: string; requested: string; accepted?: boolean; disputed?: boolean; items: OrderItem[]; raw: SupplierPurchaseOrder;
};
const dateLabel = (value: string | null) => formatDate(value, { missing: 'Not provided' });
function mapOrder(order: SupplierPurchaseOrder): SupplierOrder {
  const items = (Array.isArray(order.lines) ? order.lines : []).map((line) => ({
    description: String(line.description ?? line.name ?? 'Item details not provided'),
    quantity: Number(line.quantity ?? 0), unitPrice: Number(line.unit_price ?? line.unitPrice ?? 0),
    delivery: order.receiving_status === 'RECEIVED' ? 'Delivered' as const : 'Pending' as const,
  }));
  return { id: order.id, number: order.reference, rfq: 'Not provided by purchase order API', value: Number(order.total), issued: 'Not provided by supplier purchase order API', expected: dateLabel(order.expected_delivery_date), status: order.status === 'RECEIVED' ? 'Delivered' : order.status, supplier: 'Authenticated supplier', award: 'Not provided by purchase order API', location: order.delivery_address || 'Not provided', requested: dateLabel(order.expected_delivery_date), accepted: Boolean(order.acknowledged_at), disputed: Boolean(order.disputed_at), items, raw: order };
}

export function SupplierPurchaseOrdersPage() {
  const [orders, setOrders] = useState<SupplierOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedNumber, setSelectedNumber] = useState('');
  const [filter, setFilter] = useState<'All Purchase Orders' | 'In Progress' | 'Delivered'>('All Purchase Orders');
  const [notice, setNotice] = useState('');
  const saving = useRef(false);
  const [decision, setDecision] = useState<'acknowledge' | 'dispute' | null>(null);
  const [note, setNote] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.purchaseOrders(controller.signal).then((records) => { const mapped = records.map(mapOrder); setOrders(mapped); setSelectedNumber(mapped[0]?.number ?? ''); setError(''); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load purchase orders.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const selected = orders.find((order) => order.number === selectedNumber);
  const visibleOrders = useMemo(() => orders.filter((order) => filter === 'All Purchase Orders' || (filter === 'Delivered' ? order.status === 'Delivered' : order.status !== 'Delivered')), [orders, filter]);
  const confirmCount = orders.filter((order) => !order.accepted && !order.disputed).length;

  async function saveDecision(action: 'acknowledge' | 'dispute', reason: string) {
    if (!selected || saving.current) return;
    saving.current = true;
    setBusy(true);
    setDecisionError('');
    setNotice('');
    try {
      const result = action === 'acknowledge'
        ? await supplierPortalApi.acknowledgePurchaseOrder(selected.id, reason)
        : await supplierPortalApi.disputePurchaseOrder(selected.id, reason);
      const updated = mapOrder(result);
      setOrders((items) => items.map((order) => order.id === updated.id ? updated : order));
      setNotice(action === 'acknowledge' ? `${selected.number} acknowledged.` : `Dispute recorded for ${selected.number}.`);
      setDecision(null);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function openOrder(order: SupplierOrder) {
    setSelectedNumber(order.number); setDetailOpen(true); setError('');
    try { const detail = mapOrder(await supplierPortalApi.purchaseOrder(order.id)); setOrders((items) => items.map((item) => item.id === detail.id ? detail : item)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load purchase order details.'); }
  }

  return <section className={`supplier-po-page ${detailOpen ? 'supplier-po-page-detail-open' : ''}`} aria-label="Supplier purchase orders">
    {!detailOpen && <><h1 className="supplier-po-page-heading">Purchase Orders</h1>{error && <p role="alert" className="api-error-banner">{error}</p>}<div className="supplier-po-tabs" role="tablist" aria-label="Filter purchase orders">
      {(['All Purchase Orders', 'In Progress', 'Delivered'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={filter === tab} className={filter === tab ? 'active' : ''} onClick={() => { setFilter(tab); const firstVisible = orders.find((order) => tab === 'All Purchase Orders' || (tab === 'Delivered' ? order.status === 'Delivered' : order.status !== 'Delivered')); if (firstVisible) setSelectedNumber(firstVisible.number); }}>{tab}</button>)}
    </div>
    {notice && <div className="supplier-po-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
    <DashboardPanel title="Issued Purchase Orders (PO)" action={<span className="text-xs text-muted">{confirmCount} Pending Delivery Confirms</span>}>
      <DataTable
        label="Issued purchase orders"
        framed={false}
        rows={loading ? [] : visibleOrders}
        rowKey={(order) => order.number}
        activeRow={{ activeKey: selectedNumber, onActivate: (order) => setSelectedNumber(order.number) }}
        empty={{ title: loading ? 'Loading purchase orders…' : error ? 'Purchase orders could not be loaded.' : 'No purchase orders in this category.' }}
        columns={[
          { key: 'number', header: 'PO Number', className: 'font-semibold', cell: (order) => order.number },

          { key: 'value', header: 'PO Contract Value', align: 'end', cell: (order) => formatMoney(order.value) },

          { key: 'expected', header: 'Expected Delivery', className: 'whitespace-nowrap', cell: (order) => order.expected },
          { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={purchaseOrderStatus(order.status)} className="role-status-pill" /> },
          { key: 'action', header: 'Action', cell: (order) => <Button size="sm" variant="outline" onClick={(event) => { event.stopPropagation(); void openOrder(order); }}>View PO</Button> },
        ]}
      />
    </DashboardPanel></>}
    {selected && detailOpen && <>
      <button type="button" className="supplier-po-back" onClick={() => setDetailOpen(false)}><LuArrowLeft size={12}/>Back to purchase orders</button>
      <div className="supplier-po-detail-title"><div><h2>{selected.number}</h2><p>Purchase Order Detail</p></div><span className={`supplier-po-status ${selected.status === 'Delivered' ? 'delivered' : 'in-progress'}`}>{selected.status}</span></div>
      <section className="supplier-po-overview" aria-label="Purchase order summary">{[['Delivery address', selected.raw.delivery_address], ['Expected delivery', selected.expected], ['Order value', formatMoney(selected.value)], ['Terms', selected.raw.terms]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</section>
      <div className="supplier-po-detail-grid">
        <div className="supplier-po-main-column">
          <section className="supplier-po-items-card"><h3>Items</h3><div className="supplier-po-table-scroll"><table><thead><tr>{['Item Description','Qty','Unit Price','Total','Delivery Status'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{selected.items.map((item) => <tr key={item.description}><td>{item.description}</td><td>{item.quantity}</td><td>{formatMoney(item.unitPrice)}</td><td>{formatMoney(item.quantity * item.unitPrice)}</td><td><span className={`supplier-po-status ${item.delivery === 'Delivered' ? 'delivered' : 'in-progress'}`}>{item.delivery}</span></td></tr>)}</tbody></table></div></section>

        </div>
        <section className="supplier-po-tracking"><h3><LuTruck size={12}/>Delivery &amp; Tracking</h3><ol>

          <li className={selected.accepted ? 'complete' : 'current'}><span className="supplier-po-timeline-dot"/><div><strong>{selected.accepted ? 'Acknowledged by supplier' : 'Supplier acknowledgement pending'}</strong><small>{selected.raw.acknowledged_at ? dateLabel(selected.raw.acknowledged_at) : 'No acknowledgement recorded'}</small></div></li>
          <li className={selected.raw.receiving_status === 'RECEIVED' ? 'complete' : 'upcoming'}><span className="supplier-po-timeline-dot"/><div><strong>Goods receipt</strong><small>{selected.raw.receiving_status}</small></div></li>
          {selected.raw.latest_delivery_update && <li className="current"><span className="supplier-po-timeline-dot"/><div><strong>Latest supplier delivery update</strong><small>{String(selected.raw.latest_delivery_update.status ?? 'Status unavailable')}</small></div></li>}
        </ol></section>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {selected.disputed && <p role="status">Dispute reason: {selected.raw.dispute_reason}</p>}
      <footer className="supplier-po-actions flex-wrap">
        {!selected.accepted && !selected.disputed && <button type="button" disabled={busy} onClick={() => { setNote(''); setDecisionError(''); setDecision('acknowledge'); }}><LuCheck size={12}/> Acknowledge order</button>}
        {!selected.accepted && !selected.disputed && selected.raw.receiving_status === 'NOT_RECEIVED' &&
          <button type="button" disabled={busy} onClick={() => setDecision('dispute')}>Dispute order</button>}
      </footer>
      {decision === 'acknowledge' && <Dialog open title="Acknowledge order" onClose={() => { if (!busy) setDecision(null); }}>
        <form className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          void saveDecision('acknowledge', note.trim()).catch((reason: unknown) => setDecisionError(reason instanceof Error ? reason.message : 'The order could not be acknowledged.'));
        }}>
          <label>Note (optional)<Textarea disabled={busy} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          {decisionError && <p role="alert">{decisionError}</p>}
          <button className="primary-button min-h-10" type="submit" disabled={busy}>Acknowledge order</button>
        </form>
      </Dialog>}
      {decision === 'dispute' && <FinanceDecisionDialog decision="reject" title="Dispute order"
        reasonOptions={{ label: 'Reason', minLength: 1, maxLength: 2000, description: 'Explain what is wrong with this purchase order.' }}
        onClose={() => setDecision(null)} onConfirm={(reason) => saveDecision('dispute', reason)} />}
    </>}

  </section>;
}

