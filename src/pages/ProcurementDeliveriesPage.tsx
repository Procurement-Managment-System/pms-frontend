import { useEffect, useMemo, useState } from 'react';
import { LuCalendarDays, LuDownload, LuEllipsis, LuSearch, LuTriangleAlert, LuTruck, LuX } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';

type Status = 'Expected' | 'In Transit' | 'Partially Delivered' | 'Delivered' | 'Overdue';
type Filter = 'All Deliveries' | 'Expected Deliveries' | 'In Transit' | 'Partially Delivered' | 'Delivered' | 'Overdue';
type DeliveryRow = Pick<RequisitionRecord, 'id' | 'status' | 'required_date' | 'proposed_supplier' | 'campus' | 'title'> & {
  items: Pick<RequisitionRecord['items'][number], 'quantity' | 'item_name' | 'catalogue_item_name'>[];
};

function deliveryStatus(record: Pick<RequisitionRecord, 'status' | 'required_date'>): Status {
  if (record.status === 'DELIVERED') return 'Delivered';
  if (record.status === 'VERIFIED') return 'Delivered';
  if (record.status === 'DISPUTED') return 'Partially Delivered';
  const due = record.required_date ? new Date(record.required_date) : null;
  if (due && !Number.isNaN(due.getTime()) && due < new Date()) return 'Overdue';
  return 'Expected';
}

function dateLabel(value?: string | null) {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not scheduled' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function statusStyle(status: Status) {
  if (status === 'Delivered') return 'bg-emerald-500/15 text-emerald-500';
  if (status === 'Overdue') return 'bg-rose-500/15 text-rose-500';
  if (status === 'Partially Delivered') return 'bg-amber-500/15 text-amber-500';
  if (status === 'In Transit') return 'bg-violet-500/15 text-violet-500';
  return 'bg-sky-500/15 text-sky-500';
}

export function ProcurementDeliveriesPage() {
  const [records, setRecords] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [campusFilter, setCampusFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [filter, setFilter] = useState<Filter>('All Deliveries');
  const [statusFilter, setStatusFilter] = useState<Filter>('All Deliveries');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<DeliveryRow | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    requisitionsApi.listAll(controller.signal)
      .then((items) => {
        const deliveries = items.filter((record) => ['RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(record.status));
        setRecords(deliveries);
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          setError(reason instanceof Error ? reason.message : 'Delivery records could not be loaded.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const counts = useMemo(() => {
    const grouped = records.map((record) => deliveryStatus(record));
    return {
      expected: grouped.filter((status) => status === 'Expected' || status === 'Overdue').length,
      transit: grouped.filter((status) => status === 'In Transit').length,
      partial: grouped.filter((status) => status === 'Partially Delivered').length,
      delivered: grouped.filter((status) => status === 'Delivered').length,
      overdue: grouped.filter((status) => status === 'Overdue').length,
    };
  }, [records]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return records.filter((record) => {
      const status = deliveryStatus(record);
      const matchesFilter = filter === 'All Deliveries' || (filter === 'Expected Deliveries' ? status === 'Expected' || status === 'Overdue' : status === filter);
      const matchesText = !needle || [requestCode(record.id), record.title, record.proposed_supplier ?? '', record.campus ?? ''].some((value) => value.toLowerCase().includes(needle));
      const matchesStatus = !statusFilter || statusFilter === 'All Deliveries' || (statusFilter === 'Expected Deliveries' ? status === 'Expected' || status === 'Overdue' : status === statusFilter);
      return matchesFilter && matchesText && matchesStatus && (!campusFilter || record.campus === campusFilter) && (!supplierFilter || record.proposed_supplier === supplierFilter);
    });
  }, [campusFilter, filter, query, records, statusFilter, supplierFilter]);

  function exportRows() {
    const rows = [['PO / Request', 'Supplier', 'Campus', 'Expected delivery', 'Items', 'Status'], ...visible.map((record) => [requestCode(record.id), record.proposed_supplier || 'Not specified', record.campus || '—', dateLabel(record.required_date), String(record.items.reduce((sum, item) => sum + item.quantity, 0)), deliveryStatus(record)])];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'procurement-deliveries.csv'; link.click(); URL.revokeObjectURL(link.href);
  }

  const tabs: { label: Filter; count?: number }[] = [
    { label: 'Expected Deliveries', count: counts.expected }, { label: 'In Transit', count: counts.transit },
    { label: 'Partially Delivered', count: counts.partial }, { label: 'Delivered', count: counts.delivered },
    { label: 'Overdue', count: counts.overdue }, { label: 'All Deliveries' },
  ];

  return <DashboardPageLayout eyebrow="Procurement / Deliveries" title="Deliveries & Fulfilment" description="Track expected, ongoing and completed deliveries for approved purchase orders."
    controls={<button type="button" onClick={exportRows} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3.5 py-2.5 text-xs font-semibold text-content"><LuDownload size={14} />Export</button>}>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
      {[['Expected Deliveries', counts.expected, 'Within next 30 days', 'text-violet-400'], ['In Transit', counts.transit, 'Items on the way', 'text-sky-400'], ['Partially Delivered', counts.partial, 'Pending balance', 'text-amber-400'], ['Delivered', counts.delivered, 'Receipt recorded', 'text-emerald-400'], ['Overdue', counts.overdue, 'Past expected date', 'text-rose-400']].map(([label, value, note, tone]) => <article key={String(label)} className="rounded-xl border border-line bg-panel p-3"><div className={`text-[11px] font-semibold ${tone}`}>{label}</div><div className="mt-1 text-2xl font-bold text-content">{value}</div><div className="mt-1 text-[10px] text-muted">{note}</div></article>)}
    </div>
    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-600"><span>{error}</span><button type="button" className="font-semibold underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}
    <div className="flex gap-2 overflow-x-auto border-b border-line" role="tablist" aria-label="Delivery status">
      {tabs.map((tab) => <button key={tab.label} type="button" role="tab" aria-selected={filter === tab.label} onClick={() => { setFilter(tab.label); setStatusFilter(tab.label); }} className={`flex shrink-0 items-center gap-2 rounded-t-lg px-3 py-2.5 text-[11px] font-semibold ${filter === tab.label ? 'bg-violet-600 text-white' : 'text-muted hover:bg-surface hover:text-content'}`}>{tab.label}{tab.count !== undefined && <span className="rounded-full bg-white/15 px-1.5 py-0.5">{tab.count}</span>}</button>)}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-[230px] flex-1"><span className="sr-only">Search purchase orders, supplier or items</span><LuSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by PO, supplier, item…" className="h-10 w-full rounded-lg border border-line bg-panel pl-9 pr-3 text-xs text-content"/></label>
      <select aria-label="Campus" value={campusFilter} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content" onChange={(event) => setCampusFilter(event.target.value)}><option value="">All Campuses</option>{[...new Set(records.map((record) => record.campus).filter(Boolean))].map((campus) => <option key={campus} value={campus}>{campus}</option>)}</select>
      <select aria-label="Supplier" value={supplierFilter} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content" onChange={(event) => setSupplierFilter(event.target.value)}><option value="">All Suppliers</option>{[...new Set(records.map((record) => record.proposed_supplier).filter(Boolean))].map((supplier) => <option key={supplier} value={supplier}>{supplier}</option>)}</select>
      <select aria-label="Status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as Filter)} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs text-content">{tabs.map((tab) => <option key={tab.label}>{tab.label}</option>)}</select>
      <button type="button" onClick={() => { setQuery(''); setCampusFilter(''); setSupplierFilter(''); setFilter('All Deliveries'); setStatusFilter('All Deliveries'); }} className="h-10 rounded-lg border border-line px-3 text-xs font-semibold text-content">Reset</button>
    </div>
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Procurement deliveries"><div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse text-left text-xs"><thead className="bg-table text-muted"><tr>{['PO Number', 'Supplier', 'Order / Request', 'Expected Delivery', 'Items', 'Received', 'Status', 'Progress', 'Actions'].map((heading) => <th key={heading} className="px-3 py-3 text-[9px] font-semibold">{heading}</th>)}</tr></thead><tbody>
      {loading ? <tr><td colSpan={9} className="px-3 py-10 text-center text-muted">Loading delivery records…</td></tr> : visible.map((record) => { const status = deliveryStatus(record); const quantity = record.items.reduce((sum, item) => sum + item.quantity, 0); const received = ['DELIVERED', 'VERIFIED'].includes(record.status) ? quantity : 0; const progress = quantity ? Math.round(received / quantity * 100) : 0; return <tr key={record.id} className="border-t border-line text-content hover:bg-surface/60"><td className="px-3 py-3 font-semibold">{requestCode(record.id)}</td><td className="px-3 py-3">{record.proposed_supplier || '—'}</td><td className="max-w-48 truncate px-3 py-3" title={record.title}>{record.title}</td><td className="whitespace-nowrap px-3 py-3 text-muted"><span className="inline-flex items-center gap-1"><LuCalendarDays size={12}/>{dateLabel(record.required_date)}</span></td><td className="px-3 py-3">{quantity}</td><td className="px-3 py-3">{received}</td><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${statusStyle(status)}`}>{status}</span></td><td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-table"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }}/></div><span className="text-[9px] text-muted">{progress}%</span></div></td><td className="px-3 py-3"><div className="relative"><button type="button" aria-label={`More actions for ${requestCode(record.id)}`} aria-haspopup="menu" aria-expanded={openMenuId === record.id} title="More actions" onClick={() => setOpenMenuId((current) => current === record.id ? null : record.id)} className="grid size-7 place-items-center rounded-md border border-line text-muted hover:bg-surface hover:text-content"><LuEllipsis size={15}/></button>{openMenuId === record.id && <div role="menu" className="absolute right-0 top-full z-20 mt-1 min-w-32 rounded-lg border border-line bg-panel p-1 shadow-lg"><button type="button" role="menuitem" disabled title="Reminders are not supported by the current backend API." className="block w-full cursor-not-allowed rounded px-3 py-2 text-left text-[11px] text-muted opacity-60">Remind (unavailable)</button><button type="button" role="menuitem" onClick={() => { setSelectedRecord(record); setOpenMenuId(null); }} className="block w-full rounded px-3 py-2 text-left text-[11px] text-content hover:bg-surface">View details</button></div>}</div></td></tr>; })}
      {!loading && visible.length === 0 && <tr><td colSpan={9} className="px-3 py-10 text-center text-muted"><LuTruck className="mx-auto mb-2" size={22}/>{records.length ? 'No deliveries match these filters.' : 'No purchase orders are currently at the delivery stage.'}</td></tr>}
    </tbody></table></div><footer className="flex items-center justify-between border-t border-line px-3 py-3 text-[10px] text-muted"><span>Showing {visible.length} of {records.length} delivery records</span><span className="inline-flex items-center gap-1"><LuTriangleAlert size={12}/> Delivery progress reflects recorded receipt status.</span></footer></section>
    {selectedRecord && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRecord(null); }}><section className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 text-content shadow-xl" role="dialog" aria-modal="true" aria-labelledby="delivery-detail-title"><header className="mb-4 flex items-start justify-between gap-4"><div><h2 id="delivery-detail-title" className="text-lg font-semibold">Delivery details</h2><p className="mt-1 text-xs text-muted">{requestCode(selectedRecord.id)}</p></div><button type="button" aria-label="Close delivery details" onClick={() => setSelectedRecord(null)} className="grid size-8 place-items-center rounded-md border border-line text-muted hover:bg-surface"><LuX size={17}/></button></header><dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs"><div><dt className="text-muted">Supplier</dt><dd className="mt-1 font-medium">{selectedRecord.proposed_supplier || '—'}</dd></div><div><dt className="text-muted">Expected delivery</dt><dd className="mt-1 font-medium">{dateLabel(selectedRecord.required_date)}</dd></div><div><dt className="text-muted">Campus</dt><dd className="mt-1 font-medium">{selectedRecord.campus || '—'}</dd></div><div><dt className="text-muted">Status</dt><dd className="mt-1 font-medium">{deliveryStatus(selectedRecord)}</dd></div><div className="col-span-2"><dt className="text-muted">Request</dt><dd className="mt-1 font-medium">{selectedRecord.title}</dd></div></dl><div className="mt-4 border-t border-line pt-3"><h3 className="text-xs font-semibold">Items</h3><ul className="mt-2 grid gap-2 text-xs">{selectedRecord.items.map((item, index) => <li key={`${item.item_name || item.catalogue_item_name}-${index}`} className="flex justify-between gap-3"><span>{item.item_name || item.catalogue_item_name || 'Item'}</span><span>{item.quantity}</span></li>)}</ul></div></section></div>}
  </DashboardPageLayout>;
}
