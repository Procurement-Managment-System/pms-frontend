import { useEffect, useMemo, useState } from 'react';
import { LuArrowDownToLine, LuCalendarDays, LuCheck, LuCircleCheck, LuCircleX, LuClock3, LuFileText, LuFilter, LuLandmark, LuSearch, LuUserRound, LuWallet, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/finance-request-review.css';
import { formatUGX } from '../utils/currency.ts';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';

type ReviewState = 'In Review' | 'Verified' | 'Returned';
type RequestRow = { record: RequisitionRecord; id: string; description: string; department: string; value: number; budget: string; state: ReviewState; date: string; requester: string };
const tabs = ['All Requests', 'In Review', 'Verified', 'Returned'] as const;
const requestRef = (id: number, submittedAt?: string | null) => `REQ-${submittedAt?.slice(0, 4) || new Date().getFullYear()}-${String(id).padStart(4, '0')}`;
const formatDate = (value?: string | null) => value ? new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' }).format(new Date(value)) : '—';
const money = (value?: string | number | null) => value == null ? '—' : formatUGX(Number(value));
const requestAmount = (record: RequisitionRecord) => Number(record.estimated_total ?? record.items.reduce((sum, item) => sum + Number(item.line_total ?? (Number(item.estimated_unit_cost ?? item.unit_price ?? 0) * item.quantity)), 0));
const reviewRow = (record: RequisitionRecord): RequestRow => ({
  record,
  id: requestRef(record.id, record.submitted_at),
  description: record.title || record.items.map((item) => item.item_name || item.custom_name || item.catalogue_item_name).filter(Boolean).join(', ') || 'Purchase request',
  department: record.department_name || '—',
  value: requestAmount(record),
  budget: record.department_budget ? (record.department_budget.exceeds_available ? 'Over Budget' : 'Within Budget') : 'Pending check',
  state: record.status === 'RETURNED_FOR_REVISION' || record.status === 'RETURNED' ? 'Returned' : record.status === 'APPROVED' || record.status === 'VERIFIED' ? 'Verified' : 'In Review',
  date: formatDate(record.submitted_at),
  requester: record.requester_name || '—',
});

export function FinanceRequestReviewPage() {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('All Requests');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetStatus, setBudgetStatus] = useState('All statuses');
  const [selected, setSelected] = useState<RequestRow | null>(null);
  const [detail, setDetail] = useState<RequisitionRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const rows = useMemo(() => records.map(reviewRow), [records]);

  useEffect(() => {
    const controller = new AbortController();
      const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      void requisitionsApi.listForReview(controller.signal).then((result) => {
        if (!controller.signal.aborted) setRecords(result);
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) { setRecords([]); setError(reason instanceof Error ? reason.message : 'Finance review requests could not be loaded.'); }
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [reloadKey]);
  useEffect(() => {
    const timer = window.setInterval(() => setReloadKey((value) => value + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const filtered = useMemo(() => rows.filter((request) => {
    const matchesTab = activeTab === 'All Requests' || request.state === activeTab;
    const matchesSearch = `${request.id} ${request.description} ${request.department} ${request.requester}`.toLowerCase().includes(search.toLowerCase());
    const matchesDepartment = department === 'All departments' || request.department === department;
    const matchesBudget = budgetStatus === 'All statuses' || request.budget === budgetStatus;
    return matchesTab && matchesSearch && matchesDepartment && matchesBudget;
  }), [activeTab, budgetStatus, department, rows, search]);
  const counts: Record<(typeof tabs)[number], number> = {
    'All Requests': rows.length,
    'In Review': rows.filter((row) => row.state === 'In Review').length,
    Verified: rows.filter((row) => row.state === 'Verified').length,
    Returned: rows.filter((row) => row.state === 'Returned').length,
  };

  async function openRequest(row: RequestRow) {
    setSelected(row); setDetailLoading(true); setDetail(null); setError('');
    try { setDetail(await requisitionsApi.getFinanceReview(row.record.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Request details could not be loaded.'); }
    finally { setDetailLoading(false); }
  }

  async function decide(action: 'approve' | 'return' | 'reject') {
    if (!detail) return;
    const reason = action === 'approve' ? '' : window.prompt(action === 'return' ? 'Enter the clarification required from the requester:' : 'Enter a reason for rejecting this request:')?.trim();
    if (action !== 'approve' && !reason) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'approve') {
        const validation = await requisitionsApi.validateFinanceBudget(detail.id);
        if (!validation.is_sufficient) {
          setNotice(validation.message || 'Available budget is insufficient for this request.');
          setDetail(await requisitionsApi.getFinanceReview(detail.id));
          return;
        }
        await requisitionsApi.approve(detail.id);
        setNotice('Request verified and approved.');
      } else if (action === 'return') {
        await requisitionsApi.financeReturn(detail.id, reason!);
        setNotice('Request returned to the requester for clarification.');
      } else {
        await requisitionsApi.financeReject(detail.id, reason!);
        setNotice('Request rejected.');
      }
      setSelected(null); setDetail(null); setReloadKey((value) => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The Finance decision could not be saved.'); }
    finally { setBusy(false); }
  }

  const financeCount = records.length;
  const budget = detail?.department_budget;
  const documents = detail?.attachments ?? [];
  return <DashboardPageLayout eyebrow="Finance" title="Request Review" description="Review approved requisitions, verify financial details, budget impact and supporting documents before payment." className="finance-request-review-page" controls={<button type="button" className="frr-export"><LuArrowDownToLine size={14}/> Export</button>}>
    {error && <div className="frr-message frr-message-error" role="alert">{error}</div>}
    {notice && <div className="frr-message" role="status">{notice}</div>}
    <div className="frr-summary" aria-label="Request summary">
      <article className="frr-summary-card frr-summary-purple"><span className="frr-summary-icon"><LuFileText/></span><div><strong>{loading ? '—' : financeCount}</strong><b>Requests for Finance</b><small>Dept. approved &amp; awaiting finance</small></div></article>
      <article className="frr-summary-card frr-summary-amber"><span className="frr-summary-icon"><LuClock3/></span><div><strong>{loading ? '—' : counts['In Review']}</strong><b>In Review</b><small>Currently under verification</small></div></article>
      <article className="frr-summary-card frr-summary-green"><span className="frr-summary-icon"><LuCircleCheck/></span><div><strong>{counts.Verified}</strong><b>Verified</b><small>Financially verified</small></div></article>
      <article className="frr-summary-card frr-summary-red"><span className="frr-summary-icon"><LuCircleX/></span><div><strong>{counts.Returned}</strong><b>Returned</b><small>Returned for clarification</small></div></article>
    </div>
    <div className="frr-tabs" role="tablist" aria-label="Request status">
      {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'is-active' : ''} onClick={() => setActiveTab(tab)}>{tab} ({counts[tab]})</button>)}
    </div>
    <div className="frr-review-layout">
      <section className="frr-list-panel" aria-label="Finance requests">
        <div className="frr-filters">
          <label className="frr-search"><LuSearch size={14}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests…" aria-label="Search requests"/></label>
          <select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter department"><option>All departments</option>{[...new Set(rows.map((item) => item.department).filter((item) => item !== '—'))].map((item) => <option key={item}>{item}</option>)}</select>
          <select value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} aria-label="Filter budget status"><option>All statuses</option><option>Within Budget</option><option>Over Budget</option><option>Pending check</option></select>
          <button className="frr-filter-button" type="button" aria-label="More filters"><LuFilter size={14}/></button>
        </div>
        <div className="frr-table-wrap"><table className="frr-table"><thead><tr><th><input type="checkbox" aria-label="Select all requests"/></th><th>Request No.</th><th>Description</th><th>Department</th><th>Value (UGX)</th><th>Budget Status</th><th>Status</th><th>Received</th></tr></thead><tbody>
          {filtered.map((row) => <tr key={row.id} className={selected?.id === row.id ? 'is-selected' : ''} onClick={() => void openRequest(row)}><td><input type="checkbox" aria-label={`Select ${row.id}`} onClick={(event) => event.stopPropagation()}/></td><td><button type="button" className="frr-request-link" onClick={(event) => { event.stopPropagation(); void openRequest(row); }}>{row.id}</button></td><td>{row.description}</td><td>{row.department}</td><td>{formatUGX(row.value)}</td><td><FinanceStatusBadge status={row.budget}/></td><td><FinanceStatusBadge status={row.state}/></td><td>{row.date}</td></tr>)}
          {!filtered.length && <tr><td colSpan={8} className="frr-empty">{loading ? 'Loading Finance requests…' : 'No Finance requests match this view.'}</td></tr>}
        </tbody></table></div>
        <footer className="frr-pagination"><span>{loading ? 'Loading requests…' : `Showing ${filtered.length ? 1 : 0}–${filtered.length} of ${filtered.length} requests`}</span></footer>
      </section>
    </div>
    {selected && <div className="frr-modal-backdrop" onMouseDown={() => { setSelected(null); setDetail(null); }}><aside className="frr-detail frr-detail-modal" role="dialog" aria-modal="true" aria-labelledby="frr-detail-title" onMouseDown={(event) => event.stopPropagation()}>
        <header><div><h2 id="frr-detail-title">Request Details</h2><FinanceStatusBadge status="In Review">{detailLoading ? 'Loading…' : 'For Review'}</FinanceStatusBadge></div><button type="button" aria-label="Close request details" onClick={() => { setSelected(null); setDetail(null); }}><LuX size={15}/></button></header>
        <strong className="frr-selected-id">{selected.id}</strong><p className="frr-selected-description">{detail?.title ?? selected.description}</p>
        {detailLoading ? <p className="frr-detail-loading">Loading request information…</p> : detail && <>
          <dl className="frr-request-facts"><div><dt><LuLandmark/>Department</dt><dd>{detail.department_name || '—'}</dd></div><div><dt><LuUserRound/>Requested by</dt><dd>{detail.requester_name || '—'}</dd></div><div><dt><LuCalendarDays/>Date Submitted</dt><dd>{formatDate(detail.submitted_at)}</dd></div><div><dt><LuCheck/>Finance budget check</dt><dd>{detail.finance_budget_validation ? (detail.finance_budget_validation.is_sufficient ? 'Passed' : 'Insufficient funds') : 'Not checked'}</dd></div><div><dt><LuWallet/>Request Value</dt><dd>{money(detail.estimated_total ?? selected.value)}</dd></div></dl>
          <section className="frr-detail-section"><header><h3>Budget Impact</h3></header><div className="frr-budget-stats"><div><small>Allocated</small><strong>{money(budget?.allocated)}</strong></div><div><small>Committed</small><strong>{money(budget?.committed)}</strong></div><div><small>Available</small><strong className="available">{money(budget?.available_after_request ?? budget?.available)}</strong></div></div>{detail.finance_budget_validation && <p>{detail.finance_budget_validation.message}</p>}</section>
          <section className="frr-detail-section"><header><h3>Supporting Documents ({documents.length})</h3></header><ul className="frr-documents">{documents.map((document) => <li key={document.id}><span className="frr-pdf">FILE</span><span>{document.original_name}<small>{formatDate(document.uploaded_at)}</small></span><a href={document.file} target="_blank" rel="noreferrer" aria-label={`Download ${document.original_name}`}><LuArrowDownToLine size={13}/></a></li>)}{!documents.length && <li>No supporting documents attached.</li>}</ul></section>
          <div className="frr-actions"><button type="button" className="return" disabled={busy || !detail.can_return} onClick={() => void decide('return')}>Return</button><button type="button" className="verify" disabled={busy || !detail.can_validate_budget && !detail.can_approve} onClick={() => void decide('approve')}><LuCheck size={13}/> {busy ? 'Saving…' : 'Verify & Approve'}</button><button type="button" className="clarify" disabled={busy || !detail.can_reject} onClick={() => void decide('reject')}>Reject</button></div>
        </>}
      </aside></div>}
  </DashboardPageLayout>;
}
