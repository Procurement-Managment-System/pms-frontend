import { useMemo, useState } from 'react';
import { LuFilter, LuSearch } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button } from '../design-system/ui/index.ts';
import { quotationStatus } from '../lib/status/index.ts';

type QuoteStatus = 'Under Review' | 'Received' | 'Evaluation' | 'Awarded' | 'Not Awarded' | 'Withdrawn' | 'Draft' | 'Submitted';
type QuoteRow = { quotation: string; rfq: string; title: string; submitted: string; amount: string; closing: string; status: QuoteStatus };

const firstPage: QuoteRow[] = [
  { quotation: 'QT-2026-0416', rfq: 'RFQ-2026-016', title: 'Supply of ICT Equipment', submitted: '28 Sep', amount: 'UGX 48.5M', closing: '28 Sep 2026', status: 'Under Review' },
  { quotation: 'QT-2026-0415', rfq: 'RFQ-2026-015', title: 'Office Stationery Supply', submitted: '26 Sep', amount: 'UGX 12.5M', closing: '26 Sep 2026', status: 'Received' },
  { quotation: 'QT-2026-0414', rfq: 'RFQ-2026-012', title: 'Science Laboratory Equipment', submitted: '22 Sep', amount: 'UGX 35.2M', closing: '22 Sep 2026', status: 'Evaluation' },
  { quotation: 'QT-2026-0398', rfq: 'RFQ-2026-009', title: 'Classroom Wooden Furniture', submitted: '18 Sep', amount: 'UGX 22.0M', closing: '18 Sep 2026', status: 'Awarded' },
  { quotation: 'QT-2026-0390', rfq: 'RFQ-2026-008', title: 'School Network Maintenance', submitted: '12 Sep', amount: 'UGX 8.5M', closing: '12 Sep 2026', status: 'Not Awarded' },
  { quotation: 'QT-2026-0271', rfq: 'RFQ-2026-002', title: 'Electrical Supply Cables', submitted: '01 Sep', amount: 'UGX 4.2M', closing: '05 Sep 2026', status: 'Withdrawn' },
  { quotation: 'QT-2026-0352', rfq: 'RFQ-2025-098', title: 'Primary Textbook Supply', submitted: '24 Aug', amount: 'UGX 15.0M', closing: '25 Aug 2025', status: 'Awarded' },
  { quotation: 'QT-2026-0340', rfq: 'RFQ-2025-094', title: 'Sanitary Fittings & Services', submitted: '10 Aug', amount: 'UGX 6.9M', closing: '12 Aug 2025', status: 'Not Awarded' },
];
const quotations: QuoteRow[] = Array.from({ length: 24 }, (_, index) => {
  if (index < firstPage.length) return firstPage[index]!;
  const original = firstPage[index % firstPage.length]!;
  return { ...original, quotation: `QT-2026-${String(332 - index).padStart(4, '0')}`, rfq: `RFQ-2025-${String(90 - index).padStart(3, '0')}` };
});
const tabs = ['All', 'Draft', 'Submitted', 'Received', 'Under Review', 'Evaluation', 'Awarded', 'Not Awarded', 'Withdrawn'] as const;


export function SupplierMyQuotationsPage() {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<(typeof tabs)[number]>('All');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<QuoteRow | null>(null);
  const filtered = useMemo(() => quotations.filter((quote) => {
    const query = search.trim().toLowerCase();
    return (!query || `${quote.quotation} ${quote.rfq} ${quote.title}`.toLowerCase().includes(query)) &&
      (tab === 'All' || quote.status === tab);
  }), [search, tab]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 8));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * 8, currentPage * 8);
  const countFor = (name: (typeof tabs)[number]) => quotations.filter((quote) => name === 'All' || quote.status === name).length;

  return <section className="supplier-quotations-page" aria-label="My quotations">
    <div className="supplier-quotations-toolbar">
      <label className="supplier-quotations-search"><LuSearch size={14} aria-hidden="true"/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search quotation or RFQ..." aria-label="Search quotation or RFQ"/></label>
      <button type="button" className="supplier-quotations-filter-button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}><LuFilter size={13}/>More Filters</button>
    </div>
    {filtersOpen && <div className="supplier-quotations-filter-panel"><label>Status<select value={tab} onChange={(event) => { setTab(event.target.value as (typeof tabs)[number]); setPage(1); }}>{tabs.map((name) => <option key={name}>{name}</option>)}</select></label><button type="button" onClick={() => { setTab('All'); setSearch(''); setPage(1); }}>Reset filters</button></div>}
    <div className="supplier-quotation-tabs" role="tablist" aria-label="Filter quotations by status">{tabs.map((name) => <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? 'active' : ''} onClick={() => { setTab(name); setPage(1); }}>{name}<span>{countFor(name)}</span></button>)}</div>
    <DataTable
      label="Quotations"
      rows={rows}
      rowKey={(quote) => quote.quotation}
      empty={{ title: 'No quotations match these filters.' }}
      summary={`Showing ${filtered.length ? (currentPage - 1) * 8 + 1 : 0}–${Math.min(currentPage * 8, filtered.length)} of ${filtered.length} quotations`}
      pagination={{ page: currentPage, pageCount, onPageChange: setPage }}
      columns={[
        { key: 'quotation', header: 'Quotation No.', className: 'font-semibold', cell: (quote) => quote.quotation },
        { key: 'rfq', header: 'RFQ', cell: (quote) => quote.rfq },
        { key: 'title', header: 'Opportunity Title', className: 'max-w-56', cell: (quote) => <span className="block truncate" title={quote.title}>{quote.title}</span> },
        { key: 'submitted', header: 'Submitted', className: 'whitespace-nowrap', cell: (quote) => quote.submitted },
        { key: 'amount', header: 'Amount', align: 'end', className: 'whitespace-nowrap', cell: (quote) => quote.amount },
        { key: 'closing', header: 'Closing Date', className: 'whitespace-nowrap', cell: (quote) => quote.closing },
        { key: 'status', header: 'Status', cell: (quote) => <StatusBadge status={quotationStatus(quote.status)} /> },
        { key: 'action', header: 'Action', cell: (quote) => <Button size="sm" variant="outline" onClick={() => setSelected(quote)}>View</Button> },
      ]}
    />
    <p className="supplier-quotations-help">Select <b>View</b> to review your quotation, submitted documents and procurement status.</p>
    {selected && <div className="supplier-quote-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}><section className="supplier-quote-dialog" role="dialog" aria-modal="true" aria-labelledby="supplier-quote-dialog-title"><button type="button" className="supplier-quote-dialog-close" aria-label="Close quotation details" onClick={() => setSelected(null)}>×</button><h2 id="supplier-quote-dialog-title">Quotation details</h2><dl>{[['Quotation No.', selected.quotation], ['RFQ', selected.rfq], ['Opportunity', selected.title], ['Submitted', selected.submitted], ['Amount', selected.amount], ['Closing Date', selected.closing], ['Status', selected.status]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section></div>}
  </section>;
}
