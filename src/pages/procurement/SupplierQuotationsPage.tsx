import { useMemo, useState } from 'react';
import { LuArrowLeft, LuExternalLink, LuFilter, LuSearch } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import { ProcurementWorkflowStages } from '../../components/procurement/ProcurementWorkflowStages.tsx';
import { SupplierQuotationDetailsPage } from './SupplierQuotationDetailsPage.tsx';

type QuoteStatus = 'Completed' | 'Not assigned';
type QuoteTab = 'All' | 'Opened' | 'Unopened';

export type SupplierQuotation = {
  id: string;
  supplier: string;
  amount: number;
  delivery: string;
  validity: string;
  status: QuoteStatus;
  received: string;
  opened: boolean;
};

const quotations: SupplierQuotation[] = [
  { id: 'REQ-2026-0148', supplier: 'Kampala Office Supplies', amount: 1640000, delivery: '14 days', validity: '30 days', status: 'Completed', received: '04 Nov', opened: true },
  { id: 'REQ-2026-0148', supplier: 'Meditech Solutions Ltd', amount: 12500000, delivery: '10 days', validity: '12 mo', status: 'Completed', received: '03 Nov', opened: true },
  { id: 'REQ-2026-0148', supplier: 'Skyline Suppliers', amount: 7500000, delivery: '2 days', validity: '12 mo', status: 'Completed', received: '02 Nov', opened: true },
  { id: 'REQ-2026-0142', supplier: 'Creative Office Depot', amount: 980000, delivery: '14 days', validity: '12 mo', status: 'Completed', received: '01 Nov', opened: false },
  { id: 'REQ-2026-0141', supplier: 'Bytewise Ltd', amount: 630000, delivery: '28 days', validity: '6 mo', status: 'Not assigned', received: '30 Oct', opened: false },
];

const money = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

type PriceComparison = { position: number; spread: number; label: string; tone: string };

/** Compare offers only with other offers for the same requisition. */
function comparePrices(quote: (typeof quotations)[number]): PriceComparison | null {
  const comparable = quotations.filter((item) => item.id === quote.id && item.status === 'Completed');
  if (comparable.length < 2) return null;

  const prices = comparable.map((item) => item.amount);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  const spread = highest - lowest;
  const position = spread === 0 ? 50 : ((quote.amount - lowest) / spread) * 100;
  const isLowest = quote.amount === lowest;
  const isHighest = quote.amount === highest;
  return {
    position,
    spread: lowest === 0 ? 0 : ((quote.amount - lowest) / lowest) * 100,
    label: isLowest ? 'Lowest' : isHighest ? 'Highest' : 'Between',
    tone: isLowest ? 'bg-emerald-500' : isHighest ? 'bg-rose-500' : 'bg-amber-500',
  };
}

export function SupplierQuotationsPage({ onBack, onNavigateStage, requisitionView = false }: { onBack: () => void; onNavigateStage: (stage: string) => void; requisitionView?: boolean }) {
  const [tab, setTab] = useState<QuoteTab>('All');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | QuoteStatus>('all');
  const [selectedQuote, setSelectedQuote] = useState<SupplierQuotation | null>(null);
  const rows = useMemo(() => quotations.filter((quote) => {
    const matchesTab = tab === 'All' || (tab === 'Opened' ? quote.opened : !quote.opened);
    const matchesSearch = !search.trim() || `${quote.id} ${quote.supplier}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = statusFilter === 'all' || quote.status === statusFilter;
    return matchesTab && matchesSearch && matchesStatus;
  }), [search, statusFilter, tab]);
  const count = (value: QuoteTab) => value === 'All' ? quotations.length : quotations.filter((quote) => value === 'Opened' ? quote.opened : !quote.opened).length;

  if (selectedQuote) return <SupplierQuotationDetailsPage
    quote={selectedQuote}
    comparableQuotes={quotations.filter((quote) => quote.id === selectedQuote.id && quote.status === 'Completed')}
    onBack={() => setSelectedQuote(null)}
    onNavigateStage={onNavigateStage}
  />;

  return <DashboardPageLayout
    eyebrow={requisitionView ? 'Home / Requisitions / Quotations' : 'Home / Sourcing / Supplier Quotations'}
    title="Supplier Quotations"
    description="Quotations received and opened per requisition."
    className="procurement-requisitions"
    controls={<button type="button" onClick={() => setTab('Opened')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent/85">Open quotations</button>}
  >
    <ProcurementWorkflowStages activeLabel="Quotations" navigate={() => onBack()} onStageClick={(label) => onNavigateStage(label)} />
    <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/60 p-3">
        <label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-muted"><LuSearch size={14}/><input className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none placeholder:text-muted" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by reference, supplier…" aria-label="Search supplier quotations"/></label>
        <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-muted transition-colors hover:border-accent hover:bg-accent hover:text-white"><LuFilter size={13}/>Filters</button>
        {filtersOpen && <label className="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-2 text-[10px] text-muted"><span>Status</span><select aria-label="Filter quotations by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | QuoteStatus)} className="bg-transparent text-xs text-content"><option value="all">All statuses</option><option value="Completed">Completed</option><option value="Not assigned">Not assigned</option></select></label>}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2" role="tablist" aria-label="Quotation status">
        {(['All', 'Opened', 'Unopened'] as QuoteTab[]).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${tab === item ? 'border-accent text-accent' : 'border-transparent text-muted hover:border-accent/50 hover:text-accent'}`}>{item} <span className="ml-1 text-[10px]">({count(item)})</span></button>)}
      </div>
      <p className="m-0 border-b border-line bg-surface/30 px-3 py-2 text-[10px] text-muted">Price bars compare completed quotations for the same requisition. Green marks the lowest offer; red marks the highest.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[950px] text-left text-xs">
          <thead className="bg-surface text-[9px] uppercase tracking-wide text-muted"><tr>{['Requisition', 'Supplier', 'Quoted amount (UGX)', 'Price comparison', 'Delivery', 'Validity', 'Status', 'Received', 'Action'].map((heading) => <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((quote, index) => {
              const comparison = comparePrices(quote);
              return <tr key={`${quote.id}-${quote.supplier}-${index}`} className="transition-colors hover:bg-accent/10">
              <td className="whitespace-nowrap px-3 py-3 font-semibold text-content">{quote.id}</td>
              <td className="px-3 py-3 text-content">{quote.supplier}</td>
              <td className="whitespace-nowrap px-3 py-3 text-content">{money.format(quote.amount)}</td>
              <td className="min-w-[150px] px-3 py-3">
                {comparison ? <div className="space-y-1" title={`${comparison.label} for this requisition; ${comparison.spread.toFixed(1)}% above its lowest offer`}>
                  <div className="flex items-center justify-between gap-2 text-[9px]">
                    <span className={`font-semibold ${comparison.label === 'Lowest' ? 'text-emerald-600 dark:text-emerald-300' : comparison.label === 'Highest' ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>{comparison.label}</span>
                    <span className="text-muted">{comparison.spread.toFixed(1)}% above low</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface" role="img" aria-label={`${comparison.label} quotation price, ${comparison.spread.toFixed(1)} percent above the lowest quote`}>
                    <div className={`h-full rounded-full ${comparison.tone}`} style={{ width: `${Math.max(5, comparison.position)}%` }}/>
                  </div>
                </div> : <span className="text-[9px] text-muted" title="Price comparison appears when at least two quotations are received for this requisition">Waiting for another quote</span>}
              </td>
              <td className="px-3 py-3 text-muted">{quote.delivery}</td>
              <td className="px-3 py-3 text-muted">{quote.validity}</td>
              <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${quote.status === 'Completed' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>{quote.status}</span></td>
              <td className="whitespace-nowrap px-3 py-3 text-muted">{quote.received}</td>
              <td className="px-3 py-3"><button type="button" className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1.5 text-[10px] font-semibold text-white transition-colors hover:bg-accent/85" onClick={() => setSelectedQuote(quote)}>View <LuExternalLink size={11}/></button></td>
            </tr>;
            })}
            {!rows.length && <tr><td colSpan={9} className="px-4 py-12 text-center text-sm text-muted">No quotations match this view.</td></tr>}
          </tbody>
        </table>
      </div>
      <footer className="flex items-center justify-between border-t border-line bg-surface/40 px-4 py-3 text-[10px] text-muted"><span>Showing {rows.length ? 1 : 0}–{rows.length} of {rows.length} quotations</span><button type="button" onClick={onBack} className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold text-muted transition-colors hover:bg-accent hover:text-white"><LuArrowLeft size={12}/>Back to requisitions</button></footer>
    </section>
  </DashboardPageLayout>;
}
