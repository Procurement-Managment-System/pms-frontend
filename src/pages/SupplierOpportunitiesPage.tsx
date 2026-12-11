import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { readSupplierRfqSelection, rememberSupplierRfq } from '../services/supplierRfqSelection.ts';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuArrowUpRight, LuCalendarDays, LuCheck, LuChevronDown, LuClipboardList, LuMessageCircle, LuSend, LuTrash2, LuUpload, LuFileText, LuFilter, LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import './supplierOpportunities.css';
import './supplierRequisitions.css';
import './supplierOpportunitiesReference.css';
import './supplierRfqList.css';
import { formatDateTime, formatMoney } from '../lib/format/index.ts';
import { SearchInput } from '../design-system/ui/index.ts';
import { supplierPortalApi, type SupplierRFQ } from '../api/supplierPortal.ts';

type QuoteLine = { id: number; item: string; quantity: number; unit: string; unitPrice: number };
type Opportunity = SupplierRFQ & { category: string; description: string; campus: string; closes: string; quoted: boolean };
const kinds = ['All categories', 'RFQ', 'RFP', 'OPEN_TENDER', 'RESTRICTED_TENDER'];
const statuses = ['All status', 'Quoted', 'Not quoted'];

function mapRFQ(rfq: SupplierRFQ): Opportunity {
  const lots = Array.isArray(rfq.lots) ? rfq.lots : [];
  const details = lots.flatMap((lot) => [lot.scope, lot.specifications, ...(lot.items ?? []).map((item) => item.details)]).filter((value): value is string => Boolean(value?.trim()));
    const campus = 'Not provided by RFQ';
  return { ...rfq, category: rfq.kind, description: [...new Set(details)].join(' · ') || 'No description was provided by the RFQ.', campus, closes: formatDateTime(rfq.closing_at, { missing: 'Not provided' }), quoted: Boolean(rfq.quote_status) };
}

/** RFPs ask for a proposal; everything else asks for a quotation. */
const wordingFor = (item: Pick<SupplierRFQ, 'kind'>) => item.kind === 'RFP'
  ? { short: 'RFP', document: 'Request for proposal', submit: 'Submit proposal', response: 'proposal' }
  : { short: 'RFQ', document: 'Request for quotation', submit: 'Submit quotation', response: 'quotation' };
const typeLabel = (item: Pick<SupplierRFQ, 'kind' | 'kind_display'>) => item.kind_display || (item.kind === 'RFP' || item.kind === 'RFQ' ? wordingFor(item).document : opportunityKindLabel(item.kind));

function opportunityKindLabel(kind: string) {
  if (kind === 'RFQ' || kind === 'RFP') return kind;
  return kind.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function SupplierOpportunitiesPage({ navigate, initialScreen = 'list' }: { navigate: (page: string) => void; initialScreen?: 'list' | 'details' | 'new-quote' }) {
  const owner = useCurrentSessionUser()?.id;
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'Opportunities' | 'RFQs'>(() => sessionStorage.getItem('supplier-opportunity-tab') === 'RFQs' ? 'RFQs' : 'Opportunities');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All categories');
  const [campus, setCampus] = useState('All campuses');
  const [status, setStatus] = useState('All status');
  const [sort, setSort] = useState('Closing latest');
  const [rfqStatusFilter, setRfqStatusFilter] = useState<'All RFQs' | 'Open' | 'Closing Soon' | 'Closed'>('All RFQs');
  const [rfqPage, setRfqPage] = useState(1);
  const [screen, setScreen] = useState<'list' | 'details' | 'quote'>(initialScreen === 'new-quote' ? 'quote' : initialScreen);
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([]);
  const [response, setResponse] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const requestLocked = useRef(false);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const now = useCurrentTime();
  const [inactive, setInactive] = useState(false);
  const [retryFiles, setRetryFiles] = useState<File[]>([]);
  const [quoteNotice, setQuoteNotice] = useState('');
  const visible = useMemo(() => opportunities.filter((item) => {
    const text = `${item.title} ${item.reference} ${item.description}`.toLowerCase();
    const categoryMatch = category === 'All categories' || item.kind.toLowerCase() === category.toLowerCase();
    const campusMatch = campus === 'All campuses' || item.campus.toLowerCase().includes(campus.toLowerCase());
    const statusMatch = status === 'All status' || (status === 'Quoted' ? item.quoted : !item.quoted);
    return text.includes(search.trim().toLowerCase()) && categoryMatch && campusMatch && statusMatch;
  }).sort((a, b) => sort === 'Closing soon' ? Date.parse(a.closing_at) - Date.parse(b.closing_at) : Date.parse(b.closing_at) - Date.parse(a.closing_at)), [opportunities, search, category, campus, status, sort]);
  const rfqRecords = useMemo(() => opportunities.filter((item) => item.kind === 'RFQ'), [opportunities]);
  const rfqCounts = useMemo(() => {
    const day = 24 * 60 * 60 * 1000;
    return {
      all: rfqRecords.length,
      open: rfqRecords.filter((item) => Date.parse(item.closing_at) > now + 3 * day && item.effective_status === 'PUBLISHED').length,
      closing: rfqRecords.filter((item) => Date.parse(item.closing_at) > now && Date.parse(item.closing_at) <= now + 3 * day && item.effective_status === 'PUBLISHED').length,
      closed: rfqRecords.filter((item) => Date.parse(item.closing_at) <= now || item.effective_status !== 'PUBLISHED').length,
    };
  }, [rfqRecords, now]);
  const filteredRfqs = useMemo(() => {
    const day = 24 * 60 * 60 * 1000;
    const query = search.trim().toLowerCase();
    return rfqRecords.filter((item) => {
      const matchesSearch = `${item.reference} ${item.title} ${item.description} ${item.campus}`.toLowerCase().includes(query);
      const closingAt = Date.parse(item.closing_at);
      const isClosed = closingAt <= now || item.effective_status !== 'PUBLISHED';
      const isClosing = !isClosed && closingAt <= now + 3 * day;
      const matchesFilter = rfqStatusFilter === 'All RFQs' || (rfqStatusFilter === 'Closed' ? isClosed : rfqStatusFilter === 'Closing Soon' ? isClosing : !isClosed && !isClosing);
      return matchesSearch && matchesFilter;
    }).sort((a, b) => Date.parse(a.closing_at) - Date.parse(b.closing_at));
  }, [rfqRecords, search, rfqStatusFilter, now]);
  const rfqPageSize = 20;
  const rfqPageCount = Math.max(1, Math.ceil(filteredRfqs.length / rfqPageSize));
  const pagedRfqs = filteredRfqs.slice((rfqPage - 1) * rfqPageSize, rfqPage * rfqPageSize);

  const openQuote = useCallback((item: Opportunity) => {
    if (inactive || Date.parse(item.closing_at) <= Date.now() || item.effective_status !== 'PUBLISHED' || item.quoted) return;
    setSelected(item); setScreen('quote'); setResponse(''); setAcceptedTerms(false); setQuoteNotice(''); setAttachedFiles([]); setRetryFiles([]);
    setQuoteLines(item.items.map((line, index) => ({ id: index + 1, item: line.name ?? `RFQ item ${index + 1}`, quantity: Number(line.quantity) || 1, unit: line.unit || 'Unit', unitPrice: 0 })));
  }, [inactive]);

  useEffect(() => {
    const controller = new AbortController();
    let publicInvitationId: number | undefined;
    supplierPortalApi.profile(controller.signal).then(async (profile) => {
      if (controller.signal.aborted) return [];
      setInactive(profile.status !== 'ACTIVE');
      if (profile.status !== 'ACTIVE') return [];
      const token = sessionStorage.getItem('supplier-public-tender');
      if (token) {
        try {
          const claimed = await supplierPortalApi.claimPublicTender(token, controller.signal);
          publicInvitationId = claimed.invitation_id;
          sessionStorage.removeItem('supplier-public-tender');
        } catch (reason) {
          if (controller.signal.aborted) return [];
          setQuoteNotice(reason instanceof Error ? reason.message : 'Could not open the public tender.');
        }
      }
      return supplierPortalApi.rfqs(controller.signal);
    }).then((records) => {
      if (controller.signal.aborted) return;
      const mapped = records.map(mapRFQ); setOpportunities(mapped); setError('');
      const publicOpportunity = mapped.find((item) => item.invitation_id === publicInvitationId);
      if (publicOpportunity) {
        setSelected(publicOpportunity);
        setScreen('details');
      }
      if (initialScreen === 'new-quote') {
        const available = mapped.filter((item) => item.effective_status === 'PUBLISHED' && !item.quoted && Date.parse(item.closing_at) > Date.now());
        if (available.length === 1) openQuote(available[0]);
      }
      const requestedId = readSupplierRfqSelection(owner);
      if (initialScreen === 'details' && requestedId) {
        setDetailLoading(true);
        void supplierPortalApi.rfq(requestedId, controller.signal).then((record) => setSelected(mapRFQ(record))).catch((reason: unknown) => {
          if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load this RFQ.');
        }).finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
      }
    }).catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load opportunities.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [initialScreen, owner, openQuote]);

  useEffect(() => {
    if (initialScreen === 'new-quote') sessionStorage.removeItem('supplier-new-quotation');
    const startNewQuotation = () => {
      if (initialScreen === 'details') return;
      sessionStorage.removeItem('supplier-new-quotation');
      setSelected(null);
      setQuoteNotice('');
      setScreen('quote');
    };
    window.addEventListener('supplier:new-quotation', startNewQuotation);
    return () => window.removeEventListener('supplier:new-quotation', startNewQuotation);
  }, [initialScreen]);

  function reset() { setSearch(''); setCategory('All categories'); setCampus('All campuses'); setStatus('All status'); setSort('Closing latest'); }
  async function openDetails(item: Opportunity) {
    rememberSupplierRfq(owner, item.invitation_id); sessionStorage.setItem('supplier-opportunity-tab', tab);
    setSelected(item); setQuoteNotice(''); setDetailLoading(true); setScreen('details');
    try { setSelected(mapRFQ(await supplierPortalApi.rfq(item.invitation_id))); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load RFQ details.'); }
    finally { setDetailLoading(false); }
    navigate('Supplier Requisition Details');
  }
  const quoteAmount = quoteLines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  function changeLine(id: number, field: 'quantity' | 'unitPrice', value: string) {
    setQuoteLines((lines) => lines.map((line) => line.id === id ? { ...line, [field]: Number(value) || 0 } : line));
  }
  async function downloadAttachment(file: SupplierRFQ['attachments'][number]) {
    try { const blob = await supplierPortalApi.downloadRFQAttachment(file.download_url); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = file.name; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'RFQ attachment could not be downloaded.'); }
  }
  async function sendDocuments(invitationId: number, files: File[]) {
    for (const [index, file] of files.entries()) {
      try {
        await supplierPortalApi.uploadQuoteAttachment(invitationId, file);
      } catch (reason) {
        setRetryFiles(files.slice(index));
        setQuoteNotice(`Quotation saved. Could not attach ${file.name}. ${reason instanceof Error ? reason.message : 'Try the attachment again.'}`);
        return;
      }
    }
    setRetryFiles([]);
    setQuoteNotice(files.length ? 'Quotation and supporting documents submitted.' : 'Quotation submitted.');
  }

  async function retryAttachments() {
    if (!selected || !retryFiles.length || requestLocked.current) return;
    requestLocked.current = true;
    setQuoteBusy(true);
    try {
      await sendDocuments(selected.invitation_id, retryFiles);
    } finally {
      requestLocked.current = false;
      setQuoteBusy(false);
    }
  }

  async function submitQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || inactive || requestLocked.current || selected.quoted || selected.effective_status !== 'PUBLISHED' || Date.parse(selected.closing_at) <= Date.now()) return;
    if (!acceptedTerms || !response.trim() || quoteAmount <= 0 || quoteLines.some((line) => line.quantity < 1 || line.unitPrice <= 0)) {
      setQuoteNotice('Enter a positive price for each RFQ item, provide your response and confirm the declaration.'); return;
    }
    requestLocked.current = true;
    setQuoteBusy(true); setQuoteNotice('');
    try {
      const created = await supplierPortalApi.submitQuote(selected.invitation_id, {
        amount: quoteAmount.toFixed(2), response: response.trim(), valid_until: validUntil || null,
        delivery_days: deliveryDays ? Number(deliveryDays) : null,
        delivery_terms: deliveryTerms.trim(), payment_terms: paymentTerms.trim(),
        notes: '', lines: quoteLines.map((line) => ({ line_key: `item-${line.id}`, quantity: line.quantity, unit_price: line.unitPrice.toFixed(2) })),
      });
      setOpportunities((items) => items.map((item) => item.invitation_id === selected.invitation_id ? { ...item, quoted: true, quote_status: String(created.status ?? 'SUBMITTED') } : item));
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/me/quotations/' } }));
      setSelected({ ...selected, quoted: true, quote_status: String(created.status ?? 'SUBMITTED') });
      setScreen('details');
      await sendDocuments(selected.invitation_id, attachedFiles);
    } catch (reason) { setQuoteNotice(reason instanceof Error ? reason.message : 'The quotation could not be submitted.'); }
    finally { requestLocked.current = false; setQuoteBusy(false); }
  }

  if (inactive) return <section className="supplier-opportunities">
    <h1>Opportunities and RFQs</h1>
    <p role="status">Your account must be active to view or quote on requests. You can still edit your profile and upload supporting documents.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-button min-h-10" onClick={() => navigate('Company Profile')}>Edit company profile</button>
      <button type="button" className="secondary-button min-h-10" onClick={() => navigate('Supporting Documents')}>Open supporting documents</button>
    </div>
  </section>;

  if (initialScreen === 'details' && (detailLoading || !selected)) return <section className="supplier-opportunities"><p role={detailLoading ? 'status' : 'alert'}>{detailLoading ? 'Loading RFQ details…' : error || 'Select an RFQ from Opportunities to view its details.'}</p><button type="button" className="supplier-requisition-back" onClick={() => navigate('Opportunities / RFQs')}><LuArrowLeft/> Back to RFQs</button></section>;

  if (screen === 'quote' && !selected) {
    const available = opportunities.filter((item) => item.effective_status === 'PUBLISHED' && !item.quoted && Date.parse(item.closing_at) > now);
    return <section className="supplier-opportunities supplier-new-quote-page" aria-label="Start a quotation">
      <button type="button" className="op-back-link" onClick={() => setScreen('list')}><LuArrowLeft /> Back to opportunities</button>
      <header><h1>Submit Quotation</h1><p>Select an open RFQ to prepare your quotation.</p></header>
      {loading ? <p role="status">Loading open RFQs…</p> : error ? <p role="alert">{error}</p> : available.length ? <div className="supplier-new-quote-list">{available.map((item) => <button type="button" key={item.invitation_id} onClick={() => openQuote(item)}><span><strong>{item.reference}</strong><b>{item.title}</b><small>Closes {item.closes}</small></span><LuArrowUpRight aria-hidden="true" /></button>)}</div> : <p role="status">There are no open RFQs available for quotation.</p>}
    </section>;
  }

  if (selected && screen === 'details') return <section className="supplier-opportunities supplier-opportunity-detail supplier-requisition-detail" aria-label="RFQ details">
    <button type="button" className="supplier-requisition-back" onClick={() => navigate('Opportunities / RFQs')}><LuArrowLeft/> {tab === 'RFQs' ? 'RFQs' : 'Opportunities'}</button>
    {quoteNotice && <p role="status" className="supplier-quote-notice">{quoteNotice}</p>}{error && <p role="alert">{error}</p>}
    {retryFiles.length > 0 && <button className="secondary-button min-h-10" type="button" disabled={quoteBusy}
      onClick={() => void retryAttachments()}>Try the attachment again</button>}
    <header className="supplier-requisition-title"><div><h1>{wordingFor(selected).short} – {selected.reference}</h1><p>{selected.title}</p></div><div>{!selected.quoted && selected.effective_status === 'PUBLISHED' && Date.parse(selected.closing_at) > now && <button type="button" className="supplier-requisition-quote" onClick={() => openQuote(selected)}><LuSend/> {wordingFor(selected).submit}</button>}<button type="button" className="supplier-requisition-message" onClick={() => { rememberSupplierRfq(owner, selected.invitation_id); navigate('Messages'); }}>Ask a question</button></div></header>
    <section className="supplier-requisition-overview"><header><span><LuClipboardList/></span><div><strong>{selected.title}</strong><small>{selected.reference} · {typeLabel(selected)}</small></div><b className={`supplier-requisition-status ${selected.quoted ? 'quoted' : 'open'}`}>{selected.quote_status ?? selected.effective_status}</b></header><div className="supplier-requisition-meta"><div><small>Applicable campus</small><strong>{selected.campus}</strong></div><div><small>Reference</small><strong>{selected.reference}</strong></div><div><small>Closing Date &amp; Time</small><strong><LuCalendarDays/>{selected.closes}</strong></div><div><small>Type</small><strong>{typeLabel(selected)}</strong></div></div></section>
    <section className="supplier-requisition-items"><h2>Requirements &amp; specifications</h2><p>{selected.description}</p><div><table><thead><tr><th>Item / Description</th><th>Quantity</th><th>Unit</th><th>Details</th></tr></thead><tbody>{selected.items.map((line, index) => <tr key={`${selected.invitation_id}-${index}`}><td>{line.name || 'Not provided'}</td><td>{line.quantity ?? 'Not provided'}</td><td>{line.unit || 'Not provided'}</td><td>{line.details || 'Not provided'}</td></tr>)}</tbody></table>{!selected.items.length && <p>No line item details were provided by this RFQ.</p>}</div><footer><strong>Submission requirements</strong><span>Submit a positive {wordingFor(selected).response} amount and response before the stated closing time.</span></footer>
      {selected.attachments.length > 0 && <div><h3>Supporting documents</h3><ul>{selected.attachments.map((file) => <li key={file.id}><button type="button" onClick={() => void downloadAttachment(file)}>{file.name}</button></li>)}</ul></div>}
    </section>
  </section>;

  if (selected && screen === 'quote') return <section className="supplier-opportunities supplier-quote-page" aria-label={wordingFor(selected).submit}>
    <button type="button" className="op-back-link" onClick={() => setScreen('details')}>← Back to {wordingFor(selected).short}</button>
    <header className="supplier-quote-heading"><div><h1>{wordingFor(selected).submit}</h1><p>Respond to {selected.reference}: {selected.title}</p></div></header>
    {quoteNotice && <p className="supplier-quote-notice" role="status">{quoteNotice}</p>}
    <form className="supplier-quote-form" onSubmit={(event) => void submitQuote(event)}>
      <section className="supplier-quote-section"><h2>Quotation details</h2><p>{selected.reference} · Closes {selected.closes}</p><label>Response / offer details<textarea required maxLength={2000} value={response} onChange={(event) => setResponse(event.target.value)} /></label></section>
      <section className="supplier-quote-section"><h2>Pricing schedule (UGX)</h2><div className="supplier-quote-table-wrap"><table><thead><tr><th>RFQ item</th><th>Quantity</th><th>Unit</th><th>Unit price (UGX)</th><th>Line total</th><th/></tr></thead><tbody>{quoteLines.map((line) => <tr key={line.id}><td>{line.item}</td><td><input type="number" min="1" required value={line.quantity} onChange={(event) => changeLine(line.id, 'quantity', event.target.value)}/></td><td>{line.unit}</td><td><input aria-label={`Unit price for ${line.item}`} type="number" min="0.01" step="0.01" required value={line.unitPrice || ''} onChange={(event) => changeLine(line.id, 'unitPrice', event.target.value)}/></td><td>{formatMoney(line.quantity * line.unitPrice)}</td><td><button type="button" aria-label={`Remove ${line.item}`} className="quote-remove-line" onClick={() => setQuoteLines((lines) => lines.filter((entry) => entry.id !== line.id))}><LuTrash2/></button></td></tr>)}</tbody></table>{!quoteLines.length && <p>This RFQ did not provide line items. Enter the offer total below.</p>}</div><label>Total offer (UGX)<input type="number" min="0.01" step="0.01" required value={quoteLines.length ? quoteAmount : undefined} readOnly={Boolean(quoteLines.length)} onChange={(event) => !quoteLines.length && setQuoteLines([{ id: 1, item: 'Total offer', quantity: 1, unit: 'Lot', unitPrice: Number(event.target.value) || 0 }])}/></label></section>
      <section className="supplier-quote-section"><h2>Delivery &amp; payment terms</h2><div className="supplier-quote-terms"><label>Delivery days<input type="number" min="1" value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)}/></label><label>Quotation validity<input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)}/></label><label>Delivery terms<input value={deliveryTerms} onChange={(event) => setDeliveryTerms(event.target.value)}/></label><label>Payment terms<input value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)}/></label></div></section>
      <section className="supplier-quote-section"><h2>Supporting documents</h2><p className="supplier-quote-help">Attach PDF, JPG or PNG files. Each file can be up to 5 MB.</p><label className="quote-upload-row"><span><b>Attach quotation documents</b></span><span className="quote-upload-button"><LuUpload/> Select files<input type="file" accept=".pdf,.png,.jpg,.jpeg" multiple onChange={(event) => { const files = [...(event.target.files ?? [])]; if (files.some((file) => !/\.(pdf|png|jpe?g)$/i.test(file.name) || (file.type && !['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)))) { setQuoteNotice('Choose PDF, JPG or PNG files.'); return; } if (files.some((file) => file.size > 5 * 1024 * 1024)) { setQuoteNotice('Each file must be 5 MB or smaller.'); return; } setAttachedFiles(files); }}/></span></label>{attachedFiles.map((file) => <small className="quote-file" key={`${file.name}-${file.lastModified}`}><LuCheck/> {file.name}</small>)}</section>
      <label className="quote-terms-check"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)}/> I confirm the quotation information is accurate.</label>
      <footer className="supplier-quote-actions supplier-quote-form-actions"><button type="button" className="op-view" onClick={() => setScreen('details')}>Cancel</button><button type="submit" className="op-submit" disabled={quoteBusy}><LuSend/> {quoteBusy ? 'Submitting…' : wordingFor(selected).submit}</button></footer>
    </form>
  </section>;

  return <section className="supplier-opportunities" aria-label="Supplier opportunities">
    {error && <p role="alert" className="api-error-banner">{error}</p>}
    {quoteNotice && <p role="status" className="supplier-quote-notice">{quoteNotice}</p>}
    <div className="supplier-opportunity-subtabs" role="group" aria-label="Opportunity type">
      {tab === 'Opportunities'
        ? <h1><button type="button" aria-pressed="true" className="selected" onClick={() => { setTab('Opportunities'); sessionStorage.setItem('supplier-opportunity-tab', 'Opportunities'); }}>Opportunities ({opportunities.length})</button></h1>
        : <button type="button" aria-pressed="false" onClick={() => { setTab('Opportunities'); sessionStorage.setItem('supplier-opportunity-tab', 'Opportunities'); }}>Opportunities ({opportunities.length})</button>}
      {tab === 'RFQs'
        ? <h1><button type="button" aria-pressed="true" className="selected" onClick={() => { setTab('RFQs'); sessionStorage.setItem('supplier-opportunity-tab', 'RFQs'); }}>RFQs ({rfqRecords.length})</button></h1>
        : <button type="button" aria-pressed="false" onClick={() => { setTab('RFQs'); sessionStorage.setItem('supplier-opportunity-tab', 'RFQs'); }}>RFQs ({rfqRecords.length})</button>}
    </div>
    {tab === 'RFQs' ? <div className="supplier-rfq-page">
      <nav className="supplier-rfq-breadcrumb" aria-label="Breadcrumb"><button type="button" onClick={() => { setTab('Opportunities'); sessionStorage.setItem('supplier-opportunity-tab', 'Opportunities'); }}>Opportunities</button><span aria-hidden="true">›</span><span>RFQs</span></nav>
      <header className="supplier-rfq-heading"><div><h1>Requests for Quotation (RFQs)</h1><p>Browse and respond to open RFQs from GreenHill Schools.</p></div><div className="supplier-rfq-tools"><SearchInput value={search} onValueChange={(value) => { setSearch(value); setRfqPage(1); }} placeholder="Search RFQ (reference, item, campus)..." aria-label="Search RFQs" /><span className="supplier-rfq-filter-indicator"><LuFilter aria-hidden="true"/> Filters</span></div></header>
      <nav className="supplier-rfq-status-tabs" aria-label="Filter RFQs by status">
        {([['All RFQs', rfqCounts.all], ['Open', rfqCounts.open], ['Closing Soon', rfqCounts.closing], ['Closed', rfqCounts.closed]] as const).map(([label, count]) => <button type="button" key={label} className={rfqStatusFilter === label ? 'active' : ''} aria-pressed={rfqStatusFilter === label} onClick={() => { setRfqStatusFilter(label); setRfqPage(1); }}><i className={`status-dot ${label.toLowerCase().replaceAll(' ', '-')}`} aria-hidden="true"/>{label} ({count})</button>)}
      </nav>
      <div className="supplier-rfq-table-wrap"><table className="supplier-rfq-table"><thead><tr><th scope="col">RFQ Reference</th><th scope="col">Title / Description</th><th scope="col">Campus</th><th scope="col">Closing Date &amp; Time</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>
        {pagedRfqs.map((item) => {
          const expired = Date.parse(item.closing_at) <= now || item.effective_status !== 'PUBLISHED';
          const closingSoon = !expired && Date.parse(item.closing_at) <= now + 3 * 24 * 60 * 60 * 1000;
          const statusLabel = item.quoted ? 'Submitted' : expired ? 'Closed' : closingSoon ? 'Closing Soon' : 'Open';
          const statusClass = item.quoted ? 'submitted' : expired ? 'closed' : closingSoon ? 'closing' : 'open';
          return <tr key={item.invitation_id}><td><button type="button" className="supplier-rfq-reference" onClick={() => void openDetails(item)}><span><LuFileText aria-hidden="true"/></span><b>{item.reference}</b></button></td><td><strong>{item.title}</strong><small>{item.description}</small></td><td><span className="supplier-rfq-campus"><LuClipboardList aria-hidden="true"/>{item.campus}</span></td><td><span className="supplier-rfq-closing"><LuCalendarDays aria-hidden="true"/>{item.closes}</span></td><td><span className={`rfq-status ${statusClass}`}>{statusLabel}</span></td><td>{item.quoted ? <button type="button" className="supplier-rfq-submit submitted" onClick={() => navigate('My Quotations')}>View Quotation</button> : <button type="button" className="supplier-rfq-submit" disabled={expired} onClick={() => openQuote(item)}><LuSend aria-hidden="true"/> Submit Quotation</button>}</td></tr>;
        })}
        {!loading && !pagedRfqs.length && <tr><td colSpan={6} className="supplier-rfq-empty">{error ? 'RFQs could not be loaded.' : 'No RFQs match your search or status filter.'}</td></tr>}
      </tbody></table></div>
      <footer className="supplier-rfq-pagination"><span>{loading ? 'Loading RFQs…' : `${filteredRfqs.length ? (rfqPage - 1) * rfqPageSize + 1 : 0}–${Math.min(rfqPage * rfqPageSize, filteredRfqs.length)} of ${filteredRfqs.length} RFQs`}</span><nav aria-label="RFQ pages"><button type="button" aria-label="Previous page" disabled={rfqPage <= 1} onClick={() => setRfqPage((page) => page - 1)}><LuChevronLeft/></button>{Array.from({ length: rfqPageCount }, (_, index) => index + 1).map((page) => <button type="button" key={page} aria-label={`Page ${page}`} aria-current={page === rfqPage ? 'page' : undefined} className={page === rfqPage ? 'active' : ''} onClick={() => setRfqPage(page)}>{page}</button>)}<button type="button" aria-label="Next page" disabled={rfqPage >= rfqPageCount} onClick={() => setRfqPage((page) => page + 1)}><LuChevronRight/></button></nav></footer>
    </div> : <>
    <div className="supplier-opportunity-filters"><div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by title, reference or keyword" aria-label="Search opportunities" /></div><label><select aria-label="Filter by RFQ type" value={category} onChange={(event) => setCategory(event.target.value)}>{kinds.map((item) => <option key={item} value={item}>{item === 'All categories' ? item : item.replaceAll('_', ' ')}</option>)}</select><LuChevronDown/></label><label title="Campus is not available in the current RFQ data"><select aria-label="Campus filter unavailable" value="All campuses" disabled><option>All campuses</option></select><LuChevronDown/></label><label><select aria-label="Filter by supplier submission status" value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select><LuChevronDown/></label><label className="op-sort"><select aria-label="Sort opportunities by closing date" value={sort} onChange={(event) => setSort(event.target.value)}><option>Closing latest</option><option>Closing soon</option></select><LuChevronDown/></label><button className="op-map-toggle" type="button" disabled title="Location mapping is unavailable because RFQ records do not include map coordinates"><span>Show map</span></button><button className="op-reset" type="button" onClick={reset}>Reset filters</button></div>
    <p className="supplier-opportunity-count" aria-live="polite">{loading ? 'Loading opportunities…' : `Showing ${visible.length} of ${opportunities.length} opportunities`}</p>
    <div className="supplier-opportunity-grid">
      {visible.map((item) => {
        const expired = Date.parse(item.closing_at) <= now;
        const statusLabel = item.quoted ? 'Submitted' : expired ? 'Closed' : item.effective_status === 'PUBLISHED' ? 'Open' : item.effective_status.replaceAll('_', ' ').toLowerCase();
        const statusClass = item.quoted ? 'submitted' : expired ? 'closed' : item.effective_status === 'PUBLISHED' ? 'open' : 'pending';
        return <article className="supplier-opportunity-card" key={item.invitation_id}>
          <div className="opportunity-card-content">
            <div className="opportunity-card-badges"><span className="opportunity-kind-badge">{item.kind_display || opportunityKindLabel(item.kind)}</span><span className={`opportunity-status-badge ${statusClass}`}>{statusLabel}</span></div>
            <h2>{item.title}</h2>
            <small>{item.reference}</small>
            <p>{item.description}</p>
            <div className="opportunity-card-meta"><span><LuCalendarDays aria-hidden="true"/> Closes {item.closes}</span></div>
          </div>
          <div className="opportunity-card-actions">
            {item.quoted
              ? <button type="button" className="op-submit" onClick={() => navigate('My Quotations')}>View quote</button>
              : <button type="button" className="op-submit" disabled={expired || item.effective_status !== 'PUBLISHED'} onClick={() => openQuote(item)}>Submit quote</button>}
            <button type="button" className="op-view" onClick={() => void openDetails(item)}>View details</button>
            <button type="button" className="op-message" aria-label={`Message about ${item.title}`} title="Message about this opportunity" onClick={() => { rememberSupplierRfq(owner, item.invitation_id); navigate('Messages'); }}><LuMessageCircle aria-hidden="true"/></button>
          </div>
        </article>;
      })}
    </div>
    {!loading && !visible.length && <p className="supplier-opportunity-count">{error ? 'Opportunities could not be loaded.' : 'No opportunities match your filters.'}</p>}
    </>}
  </section>;
}
