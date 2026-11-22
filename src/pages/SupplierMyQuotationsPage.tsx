import { useMemo, useState } from 'react';
import { LuFilter } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, SearchInput } from '../design-system/ui/index.ts';
import { quotationStatus } from '../lib/status/index.ts';

type QuoteStatus = 'Under Review' | 'Received' | 'Evaluation' | 'Awarded' | 'Not Awarded' | 'Withdrawn' | 'Draft' | 'Submitted';
type QuoteRow = { quotation: string; rfq: string; title: string; submitted: string; amount: string; closing: string; status: QuoteStatus; description?: string; department?: string; published?: string; validity?: string; delivery?: string; payment?: string };

const firstPage: QuoteRow[] = [
  { quotation: 'QT-2026-0416', rfq: 'RFQ-2026-096', title: 'Supply of ICT Equipment', submitted: '28 Sep 2026', amount: 'UGX 48,590,000', closing: '28 Sep 2026', status: 'Under Review', description: 'Procurement of ICT equipment for academic and administrative use.', department: 'ICT Department', published: '22 Sep 2026', validity: '30 days', delivery: 'As per RFQ requirements', payment: 'As agreed in the RFQ' },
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

function QuotationDetailsDialog({ quote, onClose }: { quote: QuoteRow; onClose: () => void }) {
  const [section, setSection] = useState<'Overview' | 'Submitted Offer' | 'Documents' | 'Evaluation & Award'>('Overview');
  const isAwarded = quote.status === 'Awarded';
  const isEvaluated = isAwarded || quote.status === 'Not Awarded';
  const steps = [
    { label: 'Submitted', complete: true },
    { label: 'Under review', complete: quote.status !== 'Submitted' && quote.status !== 'Draft', current: quote.status === 'Under Review' || quote.status === 'Received' },
    { label: 'Evaluated', complete: isEvaluated, current: quote.status === 'Evaluation' },
    { label: 'Awarded', complete: isAwarded, current: false },
  ];
  const tabs = ['Overview', 'Submitted Offer', 'Documents', 'Evaluation & Award'] as const;

  return <div className="supplier-quote-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="supplier-quote-dialog supplier-quote-detail" role="dialog" aria-modal="true" aria-labelledby="supplier-quote-dialog-title">
      <button type="button" className="supplier-quote-dialog-close" aria-label="Close quotation details" onClick={onClose}>×</button>
      <header className="supplier-quote-detail-heading"><h2 id="supplier-quote-dialog-title">{quote.title}</h2><p>{quote.quotation} · {quote.rfq}</p></header>
      <div className="supplier-quote-facts">{[['Quotation no.', quote.quotation], ['RFQ no.', quote.rfq], ['Status', quote.status], ['Closing date', quote.closing]].map(([label, value]) => <div key={label}><small>{label}</small><strong className={label === 'Status' ? `quote-status-${quote.status.toLowerCase().replaceAll(' ', '-')}` : ''}>{value}</strong></div>)}</div>
      <ol className="supplier-quote-timeline" aria-label="Quotation progress">{steps.map((step, index) => <li key={step.label} className={`${step.complete ? 'complete' : ''} ${step.current ? 'current' : ''}`}><span>{step.complete ? '✓' : index + 1}</span><b>{step.label}</b></li>)}</ol>
      <nav className="supplier-quote-detail-tabs" role="tablist" aria-label="Quotation detail sections">{tabs.map((name) => <button key={name} type="button" role="tab" aria-selected={section === name} onClick={() => setSection(name)}>{name}</button>)}</nav>

      {section === 'Overview' && <div className="supplier-quote-detail-content">
        <section className="supplier-quote-amount"><small>Quoted amount</small><strong>{quote.amount}</strong><span>Valid for {quote.validity || 'Not specified'}</span></section>
        <div className="supplier-quote-detail-grid">
          <section><h3>Opportunity</h3><dl><div><dt>Title</dt><dd>{quote.title}</dd></div><div><dt>Description</dt><dd>{quote.description || 'Description is included in the RFQ.'}</dd></div><div><dt>Department</dt><dd>{quote.department || 'Not specified'}</dd></div><div><dt>Published</dt><dd>{quote.published || 'Not available'}</dd></div><div><dt>Closing</dt><dd>{quote.closing}</dd></div></dl></section>
          <section><h3>Terms</h3><dl><div><dt>Submitted</dt><dd>{quote.submitted}</dd></div><div><dt>Validity period</dt><dd>{quote.validity || 'Not specified'}</dd></div><div><dt>Delivery</dt><dd>{quote.delivery || 'As per RFQ requirements'}</dd></div><div><dt>Payment</dt><dd>{quote.payment || 'As agreed in the RFQ'}</dd></div></dl></section>
        </div>
      </div>}
      {section === 'Submitted Offer' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Submitted offer</h3><dl><div><dt>Quotation reference</dt><dd>{quote.quotation}</dd></div><div><dt>Quoted amount</dt><dd>{quote.amount}</dd></div><div><dt>Validity period</dt><dd>{quote.validity || 'Not specified'}</dd></div><div><dt>Delivery terms</dt><dd>{quote.delivery || 'As per RFQ requirements'}</dd></div><div><dt>Payment terms</dt><dd>{quote.payment || 'As agreed in the RFQ'}</dd></div></dl></section></div>}
      {section === 'Documents' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Submitted documents</h3><p>Documents submitted with this quotation are not available in this preview.</p></section></div>}
      {section === 'Evaluation & Award' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Evaluation &amp; award</h3><p>Current status: <strong>{quote.status}</strong></p><p>Evaluation notes and award details will appear here when shared by procurement.</p></section></div>}

      <footer className="supplier-quote-detail-footer"><span><button type="button" disabled title="Submission download is not available in this preview">Download submission</button><button type="button" disabled title="RFQ download is not available in this preview">Download RFQ</button></span><span><button type="button" onClick={() => window.print()}>Print</button><button type="button" className="primary" onClick={() => setSection('Submitted Offer')}>View full submission</button></span></footer>
    </section>
  </div>;
}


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
      <div className="min-w-0"><SearchInput value={search} onValueChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search quotation or RFQ..." aria-label="Search quotation or RFQ" /></div>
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
        { key: 'status', header: 'Status', cell: (quote) => <StatusBadge status={quotationStatus(quote.status)} className="role-status-pill" /> },
        { key: 'action', header: 'Action', cell: (quote) => <Button size="sm" variant="outline" onClick={() => setSelected(quote)}>View</Button> },
      ]}
    />
    <p className="supplier-quotations-help">Select <b>View</b> to review your quotation, submitted documents and procurement status.</p>
    {selected && <QuotationDetailsDialog quote={selected} onClose={() => setSelected(null)} />}
  </section>;
}
