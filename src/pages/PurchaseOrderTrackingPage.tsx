import { useMemo, useState } from 'react';
import { LuCheck, LuDownload, LuFilter, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../types';

type TrackingStatus = 'PO Issued' | 'Partially Delivered' | 'Completed';
type TrackingFilter = 'All' | 'Issued' | 'In Delivery' | 'Completed';

interface TrackingRecord {
  reference: string;
  supplier: string;
  requisition: string;
  status: TrackingStatus;
  progress: number;
  expected: string;
}

const sampleRecords: TrackingRecord[] = [
  { reference: 'PO-2026-0087', supplier: 'TechCore Uganda Ltd', requisition: 'REQ-2026-0148', status: 'PO Issued', progress: 0, expected: '25 Nov 2026' },
  { reference: 'PO-2026-0085', supplier: 'Bytefons Ltd', requisition: 'REQ-2026-0142', status: 'PO Issued', progress: 0, expected: '12 Nov 2026' },
  { reference: 'PO-2026-0084', supplier: 'Kampala Office Supplies', requisition: 'REQ-2026-0141', status: 'Partially Delivered', progress: 67, expected: '05 Nov 2026' },
  { reference: 'PO-2026-0083', supplier: 'TechCore Uganda Ltd', requisition: 'REQ-2026-0140', status: 'Completed', progress: 100, expected: '20 Oct 2026' },
];

const stages = [
  { label: 'Requisition', page: 'Requisitions' },
  { label: 'Method', page: 'Requisitions' },
  { label: 'Sourcing', page: 'Sourcing & RFQs' },
  { label: 'Quotations', page: 'Sourcing & RFQs' },
  { label: 'Evaluation', page: 'Bid Evaluation' },
  { label: 'Committee', page: 'Bid Evaluation' },
  { label: 'Award', page: 'Bid Evaluation' },
  { label: 'PO', page: 'Purchase Orders' },
  { label: 'Delivery', page: 'Deliveries' },
  { label: 'GRN', page: 'Deliveries' },
];

function statusFilter(record: TrackingRecord, filter: TrackingFilter) {
  if (filter === 'Issued') return record.status === 'PO Issued';
  if (filter === 'In Delivery') return record.status === 'Partially Delivered';
  if (filter === 'Completed') return record.status === 'Completed';
  return true;
}

function statusClass(status: TrackingStatus) {
  if (status === 'Completed') return 'border-emerald-300/30 bg-emerald-500/15 text-emerald-500';
  if (status === 'Partially Delivered') return 'border-amber-300/30 bg-amber-500/15 text-amber-400';
  return 'border-sky-300/30 bg-sky-500/15 text-sky-400';
}

export function PurchaseOrderTrackingPage({ navigate }: { navigate: Navigate }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TrackingFilter>('All');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<TrackingRecord | null>(null);
  const records = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return sampleRecords.filter((record) =>
      statusFilter(record, filter) &&
      (!supplierFilter || record.supplier === supplierFilter) &&
      (!normalizedQuery || [record.reference, record.supplier, record.requisition]
        .some((value) => value.toLowerCase().includes(normalizedQuery))),
    );
  }, [filter, query, supplierFilter]);

  const exportRecords = () => {
    const rows = [
      ['PO reference', 'Supplier', 'Requisition', 'Status', 'Delivery progress', 'Expected'],
      ...records.map((record) => [record.reference, record.supplier, record.requisition, record.status, `${record.progress}%`, record.expected]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'purchase-order-tracking-preview.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardPageLayout
      eyebrow="Home / Purchase Orders / Purchase Order Tracking"
      title="Purchase Order Tracking"
      description="Track each PO from issue to goods received."
      className="procurement-purchase-orders"
      controls={<div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate('Purchase Orders')} className="rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">Back to Purchase Orders</button><button type="button" onClick={exportRecords} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3.5 py-2.5 text-xs font-semibold text-content hover:bg-surface"><LuDownload size={14} />Export</button></div>}
    >
      <div className="flex flex-wrap items-center gap-2" aria-label="Procurement workflow stages">
        {stages.map(({ label, page }, index) => (
          <button
            key={label}
            type="button"
            aria-current={label === 'PO' ? 'step' : undefined}
            onClick={() => navigate(page)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[10px] font-semibold transition-colors ${label === 'PO' ? 'bg-amber-400 text-slate-950' : index < 7 ? 'bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25' : 'bg-table text-muted hover:text-content'}`}
          >
            {index < 7 && <LuCheck size={11} aria-hidden="true" />}
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-[10px] font-semibold text-accent">Design preview · sample records</span>
        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-semibold text-emerald-500">Procurement Officer</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative block min-w-[230px] flex-1 sm:max-w-md" htmlFor="po-tracking-search">
          <span className="sr-only">Search purchase orders</span>
          <LuSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} aria-hidden="true" />
          <input id="po-tracking-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by reference, supplier…" className="h-10 w-full rounded-lg border border-line bg-panel pl-9 pr-3 text-xs text-content placeholder:text-muted" />
        </label>
        <button type="button" aria-expanded={showFilters} onClick={() => setShowFilters((value) => !value)} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3.5 text-xs font-semibold text-content hover:bg-surface"><LuFilter size={14} />Filters</button>
      </div>

      {showFilters && (
        <label className="grid max-w-sm gap-1.5 text-xs font-semibold text-content" htmlFor="po-tracking-supplier">
          Supplier
          <select id="po-tracking-supplier" value={supplierFilter} onChange={(event) => setSupplierFilter(event.target.value)} className="h-10 rounded-lg border border-line bg-panel px-3 text-xs font-normal">
            <option value="">All suppliers</option>
            {[...new Set(sampleRecords.map((record) => record.supplier))].map((supplier) => <option key={supplier} value={supplier}>{supplier}</option>)}
          </select>
        </label>
      )}

      <div className="flex gap-5 overflow-x-auto border-b border-line" role="tablist" aria-label="Filter purchase orders by delivery status">
        {(['All', 'Issued', 'In Delivery', 'Completed'] as const).map((tab) => (
          <button key={tab} type="button" role="tab" aria-selected={filter === tab} onClick={() => setFilter(tab)} className={`shrink-0 border-b-2 px-1 py-3 text-xs font-semibold ${filter === tab ? 'border-amber-400 text-amber-500' : 'border-transparent text-muted hover:text-content'}`}>{tab}</button>
        ))}
      </div>

      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Purchase order tracking records">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead className="bg-table text-muted"><tr>{['PO REF', 'SUPPLIER', 'REQUISITION', 'STAGE', 'DELIVERY PROGRESS', 'EXPECTED', 'ACTION'].map((heading) => <th key={heading} className="px-3 py-3 text-[9px] font-semibold tracking-wide">{heading}</th>)}</tr></thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.reference} className="border-t border-line text-content hover:bg-surface/60">
                  <td className="px-3 py-3 font-semibold">{record.reference}</td>
                  <td className="px-3 py-3">{record.supplier}</td>
                  <td className="px-3 py-3 text-muted">{record.requisition}</td>
                  <td className="px-3 py-3"><span className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold ${statusClass(record.status)}`}>{record.status}</span></td>
                  <td className="px-3 py-3"><div className="flex items-center gap-2"><div className="h-1.5 w-28 overflow-hidden rounded-full bg-table"><div className="h-full rounded-full bg-sky-500" style={{ width: `${record.progress}%` }} /></div><span className="text-[9px] text-muted">{record.progress}%</span></div></td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{record.expected}</td>
                  <td className="px-3 py-3"><button type="button" onClick={() => setSelected(record)} className="rounded-lg bg-amber-400 px-3 py-1.5 text-[10px] font-bold text-slate-950 hover:bg-amber-300">Track</button></td>
                </tr>
              ))}
              {records.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-muted">No sample purchase orders match those filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="border-t border-line px-3 py-3 text-[10px] text-muted">Showing {records.length ? `1–${records.length}` : '0'} of {records.length} sample records</footer>
      </section>

      {selected && (
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="po-track-detail-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Tracking detail</p><h2 id="po-track-detail-heading" className="mb-0 mt-1 text-sm font-bold text-content">{selected.reference}</h2></div>
            <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-content hover:bg-surface">Close</button>
          </div>
          <p className="mb-0 mt-3 text-xs text-muted">{selected.supplier} · {selected.requisition} · {selected.status} · {selected.progress}% delivered</p>
          <p className="mb-0 mt-2 text-[10px] text-muted">This is design preview data. Live order tracking will appear when purchase order and delivery records are connected.</p>
        </section>
      )}
    </DashboardPageLayout>
  );
}
