import { useMemo, useState } from 'react';
import { LuArrowLeft, LuCheck, LuExternalLink, LuFilter, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import type { Navigate } from '../../types';

type QuoteStatus = 'Completed' | 'Not assigned';
type QuoteTab = 'All' | 'Opened' | 'Unopened';

const quotations: {
  id: string;
  supplier: string;
  amount: number;
  delivery: string;
  validity: string;
  status: QuoteStatus;
  received: string;
  opened: boolean;
}[] = [
  { id: 'REQ-2026-0148', supplier: 'Kampala Office Supplies', amount: 1640000, delivery: '14 days', validity: '30 days', status: 'Completed', received: '04 Nov', opened: true },
  { id: 'REQ-2026-0146', supplier: 'Meditech Solutions Ltd', amount: 12500000, delivery: '10 days', validity: '12 mo', status: 'Completed', received: '03 Nov', opened: true },
  { id: 'REQ-2026-0144', supplier: 'Skyline Suppliers', amount: 7500000, delivery: '2 days', validity: '12 mo', status: 'Completed', received: '02 Nov', opened: true },
  { id: 'REQ-2026-0142', supplier: 'Creative Office Depot', amount: 980000, delivery: '14 days', validity: '12 mo', status: 'Completed', received: '01 Nov', opened: false },
  { id: 'REQ-2026-0141', supplier: 'Bytewise Ltd', amount: 630000, delivery: '28 days', validity: '6 mo', status: 'Not assigned', received: '30 Oct', opened: false },
];

const money = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

export function SupplierQuotationsPage({ onBack, onOpenEvaluation, navigate, requisitionView = false }: { onBack: () => void; onOpenEvaluation: () => void; navigate?: Navigate; requisitionView?: boolean }) {
  const [tab, setTab] = useState<QuoteTab>('All');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | QuoteStatus>('all');
  const rows = useMemo(() => quotations.filter((quote) => {
    const matchesTab = tab === 'All' || (tab === 'Opened' ? quote.opened : !quote.opened);
    const matchesSearch = !search.trim() || `${quote.id} ${quote.supplier}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = statusFilter === 'all' || quote.status === statusFilter;
    return matchesTab && matchesSearch && matchesStatus;
  }), [search, statusFilter, tab]);
  const count = (value: QuoteTab) => value === 'All' ? quotations.length : quotations.filter((quote) => value === 'Opened' ? quote.opened : !quote.opened).length;

  return <DashboardPageLayout
    eyebrow={requisitionView ? 'Home / Requisitions / Quotations' : 'Home / Sourcing / Supplier Quotations'}
    title="Supplier Quotations"
    description="Quotations received and opened per requisition."
    className="procurement-requisitions"
    controls={<button type="button" onClick={() => setTab('Opened')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent/85">Open quotations</button>}
  >
    <nav className="grid grid-cols-5 gap-1 border-b border-line bg-surface/30 p-2 sm:grid-cols-10" aria-label="Procurement workflow">
        {['Requisition', 'Method', 'Sourcing', 'Quotations', 'Evaluation', 'Committee', 'Award', 'PO', 'Delivery', 'GRN'].map((stage, index) => {
          const complete = index < 3;
          const active = stage === 'Quotations';
          const destination = stage === 'Requisition' || stage === 'Method' ? 'Requisitions' : stage === 'Sourcing' ? 'Sourcing & RFQs' : stage === 'PO' ? 'Purchase Orders' : stage === 'Delivery' || stage === 'GRN' ? 'Deliveries' : 'Bid Evaluation';
          return <button key={stage} type="button" aria-current={active ? 'step' : undefined} onClick={() => {
            if (stage === 'Quotations') return;
            if (stage === 'Evaluation') onOpenEvaluation();
            else if (navigate) navigate(destination);
            else onBack();
          }} className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-center text-[9px] font-semibold transition-colors ${active ? 'bg-[#2fa8d8] text-[#102a43]' : complete ? 'bg-[#704cf3] text-white hover:bg-[#5d3de0]' : 'bg-surface text-muted hover:bg-accent hover:text-white'}`}>
            {complete && <LuCheck size={10} aria-hidden="true" />}{stage}
          </button>;
        })}
    </nav>
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/60 p-3">
        <label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by reference, supplier…" aria-label="Search supplier quotations"/></label>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted transition-colors hover:border-accent hover:bg-accent hover:text-white"><LuFilter size={13}/>Filters</button>
        {filtersOpen && <label className="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-2 text-[10px] text-muted"><span>Status</span><select aria-label="Filter quotations by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | QuoteStatus)} className="bg-transparent text-xs text-content"><option value="all">All statuses</option><option value="Completed">Completed</option><option value="Not assigned">Not assigned</option></select></label>}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Quotation status">
        {(['All', 'Opened', 'Unopened'] as QuoteTab[]).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${tab === item ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/50 hover:text-accent'}`}>{item} <span className="ml-1 text-[10px]">({count(item)})</span></button>)}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-xs">
          <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted"><tr>{['Requisition', 'Supplier', 'Quoted amount (UGX)', 'Delivery', 'Validity', 'Status', 'Received', 'Action'].map((heading) => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((quote) => <tr key={quote.id} className="transition-colors hover:bg-accent/10">
              <td className="whitespace-nowrap px-3 py-3 font-semibold text-content">{quote.id}</td>
              <td className="px-3 py-3 text-content">{quote.supplier}</td>
              <td className="whitespace-nowrap px-3 py-3 text-content">{money.format(quote.amount)}</td>
              <td className="px-3 py-3 text-muted">{quote.delivery}</td>
              <td className="px-3 py-3 text-muted">{quote.validity}</td>
              <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${quote.status === 'Completed' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>{quote.status}</span></td>
              <td className="whitespace-nowrap px-3 py-3 text-muted">{quote.received}</td>
              <td className="px-3 py-3"><button type="button" className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-accent/85" onClick={() => setTab(quote.opened ? 'Opened' : 'Unopened')}>View <LuExternalLink size={11}/></button></td>
            </tr>)}
            {!rows.length && <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">No quotations match this view.</td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex items-center justify-between border-t border-line bg-surface/40 px-4 py-3 text-[10px] text-muted"><span>Showing {rows.length ? 1 : 0}–{rows.length} of {rows.length} quotations</span><button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold text-muted transition-colors hover:bg-accent hover:text-white"><LuArrowLeft size={12}/>Back to requisitions</button></footer>
    </section>
  </DashboardPageLayout>;
}
