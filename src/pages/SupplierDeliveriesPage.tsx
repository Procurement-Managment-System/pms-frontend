import { formatDate } from '../lib/format/index.ts';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuClock3, LuFilter, LuPackage, LuTruck } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, SearchInput } from '../design-system/ui/index.ts';
import { supplierDeliveryStatus } from '../lib/status/index.ts';
import { supplierPortalApi, type SupplierPurchaseOrder } from '../api/supplierPortal.ts';

type UpdateRecord = { id: number; status: string; expected_date: string | null; actual_date: string | null; carrier_or_reference: string; delay_reason: string; note: string; created_at: string };
type SupplierDelivery = { id: number; po: SupplierPurchaseOrder; update: UpdateRecord; displayStatus: string; item: string; qty: string; date: string };
const states = ['All Deliveries', 'Pending', 'Dispatched', 'In Transit', 'Delivered', 'Delayed'] as const;
const statusLabel = (status: string) => ({ SCHEDULED: 'Pending', DISPATCHED: 'Dispatched', IN_TRANSIT: 'In Transit', DELAYED: 'Delayed', DELIVERED: 'Delivered' } as Record<string, string>)[status] ?? status;
const dateLabel = (value: string | null) => formatDate(value, { missing: 'Not provided' });

export function SupplierDeliveriesPage() {
  const [deliveries, setDeliveries] = useState<SupplierDelivery[]>([]);
  const [eligibleOrders, setEligibleOrders] = useState<SupplierPurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<string>('All Deliveries');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<SupplierDelivery | null>(null);
  const [updates, setUpdates] = useState<UpdateRecord[]>([]);
  const [detailTab, setDetailTab] = useState('Overview');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportPO, setReportPO] = useState<SupplierPurchaseOrder | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.purchaseOrders(controller.signal).then(async (orders) => {
      const eligible = orders.filter((order) => order.acknowledged_at && !order.disputed_at && order.receiving_status !== 'RECEIVED');
      setEligibleOrders(eligible);
      const perOrder = await Promise.all(eligible.map(async (order) => {
        try { return { order, updates: await supplierPortalApi.deliveryUpdates(order.id, controller.signal) }; }
        catch (reason) { if (!controller.signal.aborted) throw reason; return { order, updates: [] as Record<string, unknown>[] }; }
      }));
      const mapped = perOrder.flatMap(({ order, updates: orderUpdates }) => orderUpdates.map((update) => {
        const record = update as unknown as UpdateRecord;
        const lines = Array.isArray(order.lines) ? order.lines : [];
        const item = lines.map((line) => String(line.description ?? line.name ?? '')).filter(Boolean).join(', ') || 'Item details not provided';
        const qty = lines.map((line) => line.quantity == null ? '' : String(line.quantity)).filter(Boolean).join(', ') || 'Not provided';
        return { id: record.id, po: order, update: record, displayStatus: statusLabel(record.status), item, qty, date: dateLabel(record.actual_date ?? record.expected_date) };
      }));
      setDeliveries(mapped); setError('');
    }).catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load supplier delivery updates.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => deliveries.filter((delivery) => (tab === 'All Deliveries' || delivery.displayStatus === tab) && `${delivery.po.reference} ${delivery.update.carrier_or_reference} ${delivery.item} ${delivery.update.note}`.toLowerCase().includes(search.trim().toLowerCase())), [deliveries, tab, search]);
  const count = (value: string) => deliveries.filter((item) => item.displayStatus === value).length;

  async function openDelivery(delivery: SupplierDelivery) {
    setSelected(delivery); setDetailTab('Overview'); setError('');
    try { const history = await supplierPortalApi.deliveryUpdates(delivery.po.id); setUpdates(history as unknown as UpdateRecord[]); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load delivery history.'); }
  }

  async function submitUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if ((!selected && !reportPO) || busy) return;
    const form = new FormData(event.currentTarget);
    const status = String(form.get('status'));
    const targetPO = reportPO ?? selected?.po;
    if (!targetPO) return;
    if (status === 'DELAYED' && !String(form.get('delay_reason') || '').trim()) { setError('Add a delay reason before submitting a delayed update.'); return; }
    const payload: Record<string, unknown> = {
      status, expected_date: String(form.get('expected_date') || '') || null,
      actual_date: String(form.get('actual_date') || '') || null,
      carrier_or_reference: String(form.get('carrier_or_reference') || ''),
      delay_reason: String(form.get('delay_reason') || ''), note: String(form.get('note') || ''),
    };
    setBusy(true); setError(''); setNotice('');
    try {
      const saved = await supplierPortalApi.addDeliveryUpdate(targetPO.id, payload) as UpdateRecord;
      const refreshed = { id: saved.id, po: targetPO, update: saved, displayStatus: statusLabel(saved.status), item: (targetPO.lines ?? []).map((line) => String(line.description ?? line.name ?? '')).filter(Boolean).join(', ') || 'Item details not provided', qty: (targetPO.lines ?? []).map((line) => line.quantity == null ? '' : String(line.quantity)).filter(Boolean).join(', ') || 'Not provided', date: dateLabel(saved.actual_date ?? saved.expected_date) };
      setUpdates((items) => [saved, ...items]);
      setDeliveries((items) => [refreshed, ...items.filter((item) => item.id !== saved.id)]);
      setSelected(refreshed); setReportPO(null); setReportOpen(false); setNotice('Delivery update sent to GreenHill.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Delivery update could not be submitted.'); }
    finally { setBusy(false); }
  }

  return <section className="supplier-deliveries-page" aria-label="Supplier deliveries">
    <header><h1>Deliveries</h1><p>Review delivery updates submitted for your purchase orders.</p></header>
    <div className="supplier-delivery-page-actions">{eligibleOrders.length > 0 && <label>Report for purchase order <select aria-label="Select purchase order for delivery update" defaultValue="" onChange={(event) => { const order = eligibleOrders.find((item) => String(item.id) === event.target.value); if (order) { setReportPO(order); setSelected(null); setError(''); setReportOpen(true); } }}><option value="">Choose an acknowledged PO</option>{eligibleOrders.map((order) => <option key={order.id} value={order.id}>{order.reference}</option>)}</select></label>}</div>
    {error && <p role="alert" className="api-error-banner">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="supplier-delivery-kpis"><article className="all"><LuPackage/><strong>{deliveries.length}</strong><span>Delivery updates</span></article><article className="done"><LuTruck/><strong>{count('Delivered')}</strong><span>Delivered</span></article><article className="transit"><LuTruck/><strong>{count('In Transit')}</strong><span>In Transit</span></article><article className="pending"><LuClock3/><strong>{count('Pending')}</strong><span>Scheduled</span></article><article className="delayed"><LuClock3/><strong>{count('Delayed')}</strong><span>Delayed</span></article></div>
    <nav className="supplier-delivery-tabs" aria-label="Filter delivery updates">{states.map((value) => <button key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)} type="button">{value}{value === 'All Deliveries' ? ` (${deliveries.length})` : ` (${count(value)})`}</button>)}</nav>
    <div className="supplier-delivery-filters"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by PO number, delivery reference or item…"/><button type="button" onClick={() => { setSearch(''); setTab('All Deliveries'); }}><LuFilter/>Reset filters</button></div>
    <DataTable label="Supplier delivery updates" rows={loading ? [] : filtered} rowKey={(item) => `${item.po.id}-${item.id}`} empty={{ title: loading ? 'Loading supplier delivery updates…' : error ? 'Delivery updates could not be loaded.' : 'No supplier delivery updates have been recorded.' }} columns={[
      { key: 'ref', header: 'Delivery Ref', className: 'font-semibold', cell: (item) => item.update.carrier_or_reference || `Update ${item.id}` },
      { key: 'po', header: 'PO Number', cell: (item) => item.po.reference },
      { key: 'item', header: 'Item / Description', cell: (item) => item.item },
      { key: 'quantity', header: 'Quantity', cell: (item) => item.qty },
      { key: 'date', header: 'Delivery Date', className: 'whitespace-nowrap', cell: (item) => item.date },
      { key: 'status', header: 'Status', cell: (item) => <StatusBadge status={supplierDeliveryStatus(item.displayStatus)} className="role-status-pill" /> },
      { key: 'progress', header: 'Progress', cell: () => <span>Not provided</span> },
      { key: 'actions', header: 'Actions', cell: (item) => <Button size="sm" variant="outline" onClick={() => void openDelivery(item)}>View</Button> },
    ]}/>
    {selected && <div className="supplier-delivery-popup-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="supplier-delivery-popup" role="dialog" aria-modal="true" aria-label="Delivery update details">
      <header className="supplier-delivery-popup-header"><div><h2>Delivery update details</h2><p>{selected.po.reference} · Update {selected.id}</p></div><button type="button" aria-label="Close delivery details" onClick={() => setSelected(null)}>×</button></header>
      <div className="supplier-delivery-popup-body"><div className="supplier-delivery-detail">
        <div className="supplier-delivery-fact-grid">{[['PO number', selected.po.reference], ['Supplier update status', selected.displayStatus], ['Expected date', dateLabel(selected.update.expected_date)], ['Actual date', dateLabel(selected.update.actual_date)], ['Carrier / reference', selected.update.carrier_or_reference || 'Not provided'], ['Receiving status', selected.po.receiving_status]].map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
        <nav className="supplier-delivery-detail-tabs" role="tablist" aria-label="Delivery detail sections">{['Overview', 'Items & Quantities', 'Documents', 'Activity & History'].map((name) => <button key={name} type="button" role="tab" aria-selected={detailTab === name} onClick={() => setDetailTab(name)}>{name}</button>)}</nav>
        {detailTab === 'Overview' && <div className="supplier-delivery-detail-grid"><section><h3>Delivery update</h3><dl><div><dt>Purchase order</dt><dd>{selected.po.reference}</dd></div><div><dt>Delivery instructions</dt><dd>{selected.po.terms || 'Not provided'}</dd></div><div><dt>Delivery address</dt><dd>{selected.po.delivery_address || 'Not provided'}</dd></div><div><dt>Note</dt><dd>{selected.update.note || 'No note provided'}</dd></div><div><dt>Delay reason</dt><dd>{selected.update.delay_reason || 'Not provided'}</dd></div></dl></section></div>}
        {detailTab === 'Items & Quantities' && <section className="supplier-delivery-items-tab"><h3>Purchase order items</h3><pre>{JSON.stringify(selected.po.lines, null, 2)}</pre></section>}
        {detailTab === 'Documents' && <section className="supplier-delivery-items-tab"><h3>Documents</h3><p>The backend does not expose supplier delivery document upload or download.</p></section>}
        {detailTab === 'Activity & History' && <section className="supplier-delivery-items-tab"><h3>Supplier update history</h3>{updates.map((item) => <p key={item.id}>{statusLabel(item.status)} · {dateLabel(item.actual_date ?? item.expected_date)} · {item.note || 'No note'}</p>)}</section>}
        <footer className="supplier-delivery-modal-footer"><span><button type="button" disabled title="No supplier delivery document endpoint is available">Upload delivery document</button></span><span><button type="button" onClick={() => setSelected(null)}>Close</button><button type="button" className="primary" onClick={() => setReportOpen(true)}>Add delivery update</button></span></footer>
      </div></div>
    </section></div>}
    {reportOpen && (selected || reportPO) && <div className="supplier-delivery-popup-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setReportOpen(false); setReportPO(null); } }}><form className="supplier-delivery-popup" role="dialog" aria-modal="true" aria-label="Add delivery update" onSubmit={(event) => void submitUpdate(event)}><header className="supplier-delivery-popup-header"><div><h2>Add delivery update</h2><p>{(reportPO ?? selected?.po)?.reference}</p></div><button type="button" aria-label="Close" onClick={() => { setReportOpen(false); setReportPO(null); }}>×</button></header><div className="supplier-delivery-popup-body supplier-delivery-detail"><label>Status<select name="status" required><option value="SCHEDULED">Scheduled</option><option value="DISPATCHED">Dispatched</option><option value="IN_TRANSIT">In Transit</option><option value="DELAYED">Delayed</option><option value="DELIVERED">Delivered</option></select></label><label>Expected date<input name="expected_date" type="date"/></label><label>Actual date<input name="actual_date" type="date"/></label><label>Carrier or delivery reference<input name="carrier_or_reference" maxLength={255}/></label><label>Delay reason<input name="delay_reason" maxLength={2000}/></label><label>Note<textarea name="note" maxLength={2000}/></label>{error && <p role="alert">{error}</p>}</div><footer className="supplier-delivery-modal-footer"><button type="button" onClick={() => { setReportOpen(false); setReportPO(null); }}>Cancel</button><button type="submit" className="primary" disabled={busy}>{busy ? 'Sending…' : 'Send update'}</button></footer></form></div>}
  </section>;
}
