import { formatDate } from '../lib/format/index.ts';
import { useEffect, useMemo, useState } from 'react';
import { LuFilter } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Button, SearchInput } from '../design-system/ui/index.ts';
import { quotationStatus } from '../lib/status/index.ts';
import { supplierPortalApi, type SupplierQuotation } from '../api/supplierPortal.ts';
import { SupplierQuoteNegotiationPanel } from '../components/procurement/SupplierQuoteNegotiationPanel.tsx';
import type { SupplierQuoteNegotiation } from '../api/procurement/evaluations.ts';

type QuoteStatus = 'Under Review' | 'Received' | 'Evaluation' | 'Awarded' | 'Not Awarded' | 'Withdrawn' | 'Draft' | 'Submitted';
type QuoteRow = { id: number; quotation: string; rfq: string; title: string; submitted: string; amount: string; originalAmount?: string | null; closing: string; responsesOpen: boolean; status: QuoteStatus; rawStatus: string; currency: string; lines: SupplierQuotation['lines']; negotiations: SupplierQuoteNegotiation[]; description?: string; department?: string; published?: string; validity?: string; delivery?: string; payment?: string; statusHistory?: SupplierQuotation['status_history'] };

const tabs = ['All', 'Draft', 'Submitted', 'Received', 'Under Review', 'Evaluation', 'Awarded', 'Not Awarded', 'Withdrawn'] as const;

function QuotationDetailsDialog({ quote, onClose }: { quote: QuoteRow; onClose: () => void }) {
  const [section, setSection] = useState<'Overview' | 'Submitted Offer' | 'Documents' | 'Negotiation' | 'Evaluation & Award'>('Overview');
  const responsesOpen = quote.responsesOpen;
  const negotiationUnavailableMessage = 'Negotiation opens after the RFQ closes and any scheduled opening time has passed.';
  const isAwarded = quote.status === 'Awarded';
  const isEvaluated = isAwarded || quote.status === 'Not Awarded';
  const steps = [
    { label: 'Submitted', complete: true },
    { label: 'Under review', complete: quote.status === 'Evaluation' || isEvaluated, current: quote.status === 'Submitted' },
    { label: 'Evaluated', complete: isEvaluated, current: quote.status === 'Evaluation' },
    { label: quote.status === 'Not Awarded' ? 'Not selected' : 'Awarded', complete: isEvaluated, current: false },
  ];
  const tabs = ['Overview', 'Submitted Offer', 'Documents', 'Negotiation', 'Evaluation & Award'] as const;

  return <div className="supplier-quote-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="supplier-quote-dialog supplier-quote-detail" role="dialog" aria-modal="true" aria-labelledby="supplier-quote-dialog-title">
      <button type="button" className="supplier-quote-dialog-close" aria-label="Close quotation details" onClick={onClose}>×</button>
      <header className="supplier-quote-detail-heading"><h2 id="supplier-quote-dialog-title">{quote.title}</h2><p>{quote.quotation} · {quote.rfq}</p></header>
      <div className="supplier-quote-facts">{[['Quotation no.', quote.quotation], ['RFQ no.', quote.rfq], ['Status', quote.status || 'Submitted'], ['Closing date', quote.closing]].map(([label, value]) => <div key={label}><small>{label}</small><strong className={label === 'Status' ? `quote-status-${String(quote.status || 'Submitted').toLowerCase().replaceAll(' ', '-')}` : ''}>{value}</strong></div>)}</div>
      <ol className="supplier-quote-timeline" aria-label="Quotation progress">{steps.map((step, index) => <li key={step.label} className={`${step.complete ? 'complete' : ''} ${step.current ? 'current' : ''}`}><span>{step.complete ? '✓' : index + 1}</span><b>{step.label}</b></li>)}</ol>
      <nav className="supplier-quote-detail-tabs" role="tablist" aria-label="Quotation detail sections">{tabs.map((name) => <button key={name} type="button" role="tab" aria-selected={section === name} onClick={() => setSection(name)}>{name}</button>)}</nav>

      {section === 'Overview' && <div className="supplier-quote-detail-content">
        <section className="supplier-quote-amount"><small>{quote.originalAmount ? 'Current negotiated amount' : 'Quoted amount'}</small><strong>{quote.amount}</strong><span>Valid for {quote.validity || 'Not specified'}</span></section>
        <div className="supplier-quote-detail-grid">
          <section><h3>Opportunity</h3><dl><div><dt>Title</dt><dd>{quote.title}</dd></div><div><dt>Description</dt><dd>{quote.description || 'No quotation note was provided.'}</dd></div><div><dt>RFQ reference</dt><dd>{quote.rfq}</dd></div><div><dt>Department</dt><dd>{quote.department || 'Not recorded'}</dd></div><div><dt>Closing</dt><dd>{quote.closing}</dd></div></dl></section>
          <section><h3>Terms</h3><dl><div><dt>Submitted</dt><dd>{quote.submitted}</dd></div><div><dt>Validity period</dt><dd>{quote.validity || 'Not specified'}</dd></div><div><dt>Delivery</dt><dd>{quote.delivery || 'As per RFQ requirements'}</dd></div><div><dt>Payment</dt><dd>{quote.payment || 'As agreed in the RFQ'}</dd></div></dl></section>
        </div>
      </div>}
      {section === 'Submitted Offer' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Submitted offer</h3><dl><div><dt>Quotation reference</dt><dd>{quote.quotation}</dd></div><div><dt>Original quoted amount</dt><dd>{quote.originalAmount ?? quote.amount}</dd></div><div><dt>Validity period</dt><dd>{quote.validity || 'Not specified'}</dd></div><div><dt>Delivery terms</dt><dd>{quote.delivery || 'As per RFQ requirements'}</dd></div><div><dt>Payment terms</dt><dd>{quote.payment || 'As agreed in the RFQ'}</dd></div></dl></section></div>}
      {section === 'Documents' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Submitted documents</h3><p>Quotation attachments cannot be viewed here yet.</p></section></div>}
      {section === 'Negotiation' && <div className="supplier-quote-detail-content"><SupplierQuoteNegotiationPanel quoteId={quote.id} amount={quote.amount} originalAmount={quote.originalAmount} lines={quote.lines} initialHistory={quote.negotiations} side="SUPPLIER" canNegotiate={responsesOpen && quote.rawStatus === 'SUBMITTED' && !quote.negotiations.some((item) => item.action === 'ACCEPTED')} unavailableMessage={responsesOpen ? undefined : negotiationUnavailableMessage} /></div>}
      {section === 'Evaluation & Award' && <div className="supplier-quote-detail-content"><section className="supplier-quote-offer"><h3>Evaluation &amp; award</h3><p>Current status: <strong>{quote.status}</strong></p>{quote.statusHistory?.length ? <ol>{quote.statusHistory.map((change) => <li key={change.id}><strong>{change.from_status} → {change.to_status}</strong><time>{new Date(change.changed_at).toLocaleString()}</time>{change.note && <p>{change.note}</p>}</li>)}</ol> : <p>No status history is available for this quotation.</p>}</section></div>}

      <footer className="supplier-quote-detail-footer"><span><button type="button" disabled title="Submission download is not available in this preview">Download submission</button><button type="button" disabled title="RFQ download is not available in this preview">Download RFQ</button></span><span><button type="button" onClick={() => window.print()}>Print</button>{section !== 'Submitted Offer' && <button type="button" className="primary" onClick={() => setSection('Submitted Offer')}>View submitted offer</button>}</span></footer>
    </section>
  </div>;
}


export function SupplierMyQuotationsPage() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<(typeof tabs)[number]>('All');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<QuoteRow | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.quotations(controller.signal).then((data) => {
      if (!controller.signal.aborted) { setQuotes(data.map(mapQuotation)); setError(''); }
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load quotations.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const filtered = useMemo(() => quotes.filter((quote) => {
    const query = search.trim().toLowerCase();
    return (!query || `${quote.quotation} ${quote.rfq} ${quote.title}`.toLowerCase().includes(query)) &&
      (tab === 'All' || quote.status === tab);
  }), [quotes, search, tab]);
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const countFor = (name: (typeof tabs)[number]) => quotes.filter((quote) => name === 'All' || quote.status === name).length;
  async function openQuotation(quote: QuoteRow) {
    setDetailLoading(true); setDetailError('');
    try { setSelected(mapQuotation(await supplierPortalApi.quotation(quote.id))); }
    catch (reason) { setDetailError(reason instanceof Error ? reason.message : 'Unable to load quotation details.'); }
    finally { setDetailLoading(false); }
  }

  return <section className="supplier-quotations-page" aria-label="My quotations">
    <header className="supplier-quotations-heading"><h1>My Quotations</h1><p>Review quotations submitted to GreenHill Schools.</p></header>
    <div className="supplier-quotations-toolbar">
      <div className="min-w-0"><SearchInput value={search} onValueChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search quotation or RFQ..." aria-label="Search quotation or RFQ" /></div>
      <button type="button" className="supplier-quotations-filter-button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}><LuFilter size={13}/>More Filters</button>
    </div>
    {filtersOpen && <div className="supplier-quotations-filter-panel"><label>Status<select value={tab} onChange={(event) => { setTab(event.target.value as (typeof tabs)[number]); setPage(1); }}>{tabs.map((name) => <option key={name}>{name}</option>)}</select></label><button type="button" onClick={() => { setTab('All'); setSearch(''); setPage(1); }}>Reset filters</button></div>}
    {error && <p role="alert" className="api-error-banner">{error}</p>}
    <div className="supplier-quotation-tabs" role="tablist" aria-label="Filter quotations by status">{tabs.map((name) => <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? 'active' : ''} onClick={() => { setTab(name); setPage(1); }}>{name}<span>{countFor(name)}</span></button>)}</div>
    <DataTable
      label="Quotations"
      rows={loading ? [] : rows}
      rowKey={(quote) => quote.quotation}
      empty={{ title: loading ? 'Loading supplier quotations…' : error ? 'Quotations could not be loaded.' : 'No quotations match these filters.' }}
      summary={`Showing ${filtered.length ? (currentPage - 1) * pageSize + 1 : 0}–${Math.min(currentPage * pageSize, filtered.length)} of ${filtered.length} quotations`}
      pagination={{ page: currentPage, pageCount, onPageChange: setPage }}
      columns={[
        { key: 'quotation', header: 'Quotation No.', className: 'font-semibold', cell: (quote) => quote.quotation },
        { key: 'rfq', header: 'RFQ', cell: (quote) => quote.rfq },
        { key: 'title', header: 'Opportunity Title', className: 'max-w-56', cell: (quote) => <span className="block truncate" title={quote.title}>{quote.title}</span> },
        { key: 'submitted', header: 'Submitted', className: 'whitespace-nowrap', cell: (quote) => quote.submitted },
        { key: 'amount', header: 'Amount', align: 'end', className: 'whitespace-nowrap', cell: (quote) => quote.amount },
        { key: 'closing', header: 'Closing Date', className: 'whitespace-nowrap', cell: (quote) => quote.closing },
        { key: 'status', header: 'Status', cell: (quote) => <StatusBadge status={quotationStatus(quote.status)} className="role-status-pill" /> },
        { key: 'action', header: 'Action', cell: (quote) => <Button size="sm" variant="outline" onClick={() => void openQuotation(quote)}>View</Button> },
      ]}
    />
    <p className="supplier-quotations-help">Select <b>View</b> to review your quotation, submitted documents and procurement status.</p>
    {detailLoading && <p role="status">Loading quotation details…</p>}{detailError && <p role="alert" className="api-error-banner">{detailError}</p>}{selected && <QuotationDetailsDialog quote={selected} onClose={() => setSelected(null)} />}
  </section>;
}

function mapQuotation(record: SupplierQuotation): QuoteRow {
  const rawStatus = record.status || 'SUBMITTED';
  const status: QuoteStatus = ({ SUBMITTED: 'Submitted', UNDER_EVALUATION: 'Evaluation', AWARDED: 'Awarded', NOT_SELECTED: 'Not Awarded' } as Record<string, QuoteStatus>)[rawStatus] ?? rawStatus as QuoteStatus;
  return {
    id: record.id, quotation: record.reference, rfq: record.solicitation_reference || 'Not available', title: record.solicitation_title,
    submitted: formatDate(record.submitted_at),
    amount: `${record.amount} UGX`, closing: formatDate(record.solicitation_closing_at, { missing: 'Not available' }),
    responsesOpen: record.solicitation_responses_open,
    validity: record.valid_until ?? 'Not provided', delivery: record.delivery_terms || (record.delivery_days == null ? 'Not provided' : `${record.delivery_days} days`),
    payment: record.payment_terms || 'Not provided', description: record.notes || 'Not provided', statusHistory: record.status_history,
    status, rawStatus, originalAmount: record.original_amount, currency: 'UGX', lines: record.lines ?? [], negotiations: record.negotiations ?? [],
  };
}
