import { useEffect, useMemo, useState } from 'react';
import { LuCheck, LuDownload, LuFileText, LuMessageSquare, LuTruck, LuArrowLeft } from 'react-icons/lu';
import { formatMoney } from '../lib/format/index.ts';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button } from '../design-system/ui/index.ts';
import { purchaseOrderStatus } from '../lib/status/index.ts';
import { supplierPortalApi, type SupplierPurchaseOrder } from '../api/supplierPortal.ts';

type OrderStatus = string;
type OrderItem = { description: string; quantity: number; unitPrice: number; delivery: 'Delivered' | 'Pending' };
type SupplierOrder = {
  id: number; number: string; rfq: string; value: number; issued: string; expected: string; status: OrderStatus;
  supplier: string; award: string; location: string; requested: string; accepted?: boolean; disputed?: boolean; items: OrderItem[]; raw: SupplierPurchaseOrder;
};
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString() : 'Not provided';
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
  const [documentOpen, setDocumentOpen] = useState(false);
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

  async function acceptOrder() {
    if (!selected) return;
    setBusy(true); setNotice('');
    try { const updated = mapOrder(await supplierPortalApi.acknowledgePurchaseOrder(selected.id)); setOrders((items) => items.map((order) => order.id === updated.id ? updated : order)); setNotice(`${selected.number} acknowledged.`); }
    catch (reason) { setNotice(reason instanceof Error ? reason.message : 'The purchase order could not be acknowledged.'); }
    finally { setBusy(false); }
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
          { key: 'rfq', header: 'RFQ Number', cell: (order) => order.rfq },
          { key: 'value', header: 'PO Contract Value', align: 'end', cell: (order) => formatMoney(order.value) },
          { key: 'issued', header: 'Issue Date', className: 'whitespace-nowrap', cell: (order) => order.issued },
          { key: 'expected', header: 'Expected Delivery', className: 'whitespace-nowrap', cell: (order) => order.expected },
          { key: 'status', header: 'Status', cell: (order) => <StatusBadge status={purchaseOrderStatus(order.status)} className="role-status-pill" /> },
          { key: 'action', header: 'Action', cell: (order) => <Button size="sm" variant="outline" onClick={(event) => { event.stopPropagation(); void openOrder(order); }}>View PO</Button> },
        ]}
      />
    </DashboardPanel></>}
    {selected && detailOpen && <>
      <button type="button" className="supplier-po-back" onClick={() => setDetailOpen(false)}><LuArrowLeft size={12}/>Back to purchase orders</button>
      <div className="supplier-po-detail-title"><div><h2>{selected.number}</h2><p>Purchase Order Detail</p></div><span className={`supplier-po-status ${selected.status === 'Delivered' ? 'delivered' : 'in-progress'}`}>{selected.status}</span></div>
      <section className="supplier-po-overview" aria-label="Purchase order summary">{[['Supplier', selected.supplier], ['Award Ref', selected.award], ['Issue Date', selected.issued], ['Delivery Location', selected.location], ['Required Date', selected.requested], ['PO Value', formatMoney(selected.value)]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</section>
      <div className="supplier-po-detail-grid">
        <div className="supplier-po-main-column">
          <section className="supplier-po-items-card"><h3>Items</h3><div className="supplier-po-table-scroll"><table><thead><tr>{['Item Description','Qty','Unit Price','Total','Delivery Status'].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>{selected.items.map((item) => <tr key={item.description}><td>{item.description}</td><td>{item.quantity}</td><td>{formatMoney(item.unitPrice)}</td><td>{formatMoney(item.quantity * item.unitPrice)}</td><td><span className={`supplier-po-status ${item.delivery === 'Delivered' ? 'delivered' : 'in-progress'}`}>{item.delivery}</span></td></tr>)}</tbody></table></div></section>
          <section className="supplier-po-documents"><h3><LuFileText size={12}/>Purchase order documents</h3><div><button type="button" disabled title="The supplier purchase order API does not provide a document download"><LuDownload size={10}/>Download PO</button><button type="button" disabled title="The supplier purchase order API does not provide a system document"><LuFileText size={10}/>View System Document</button><p>Documents are not exposed by the supplier purchase order API.</p></div></section>
        </div>
        <section className="supplier-po-tracking"><h3><LuTruck size={12}/>Delivery &amp; Tracking</h3><ol>
          <li className="complete"><span className="supplier-po-timeline-dot"/><div><strong>Purchase order dispatched</strong><small>{selected.issued}</small></div></li>
          <li className={selected.accepted ? 'complete' : 'current'}><span className="supplier-po-timeline-dot"/><div><strong>{selected.accepted ? 'Acknowledged by supplier' : 'Supplier acknowledgement pending'}</strong><small>{selected.raw.acknowledged_at ? dateLabel(selected.raw.acknowledged_at) : 'No acknowledgement recorded'}</small></div></li>
          <li className={selected.raw.receiving_status === 'RECEIVED' ? 'complete' : 'upcoming'}><span className="supplier-po-timeline-dot"/><div><strong>Goods receipt</strong><small>{selected.raw.receiving_status}</small></div></li>
          {selected.raw.latest_delivery_update && <li className="current"><span className="supplier-po-timeline-dot"/><div><strong>Latest supplier delivery update</strong><small>{String(selected.raw.latest_delivery_update.status ?? 'Status unavailable')}</small></div></li>}
        </ol></section>
      </div>
      <footer className="supplier-po-actions"><button type="button" disabled title="The backend does not expose a supplier conversation relationship for this purchase order"><LuMessageSquare size={11}/>Contact Procurement Officer</button><button type="button" onClick={() => void acceptOrder()} disabled={busy || selected.accepted || selected.disputed}><LuCheck size={11}/>{busy ? 'Acknowledging…' : selected.accepted ? 'Purchase Order Acknowledged' : 'Acknowledge Purchase Order'}</button></footer>
    </>}
    {selected && documentOpen && <div className="supplier-po-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDocumentOpen(false); }}><section className="supplier-po-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-po-document-title"><button type="button" aria-label="Close" onClick={() => setDocumentOpen(false)}>×</button><h2 id="supplier-po-document-title">Purchase order information</h2><p>{selected.number}</p><p>Supplier: {selected.supplier}</p><p>PO value: {formatMoney(selected.value)}</p><p className="supplier-po-preview-note">A downloadable purchase order document is not provided by the supplier API.</p></section></div>}
  </section>;
}

