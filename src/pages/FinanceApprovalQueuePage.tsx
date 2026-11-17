import { CatalogueManagement } from '../components/system-admin/CatalogueManagement.tsx';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCheck, LuChevronDown, LuChevronRight, LuFileText, LuRefreshCw, LuSearch, LuSlidersHorizontal } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import '../styles/financeApprovalQueue.css';
import { formatUGX } from '../utils/currency.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';

type Decision = 'approve' | 'reject' | 'return';
type FinanceOutcome = 'Approved' | 'Rejected' | 'Returned';
type FinanceFilter = 'Pending' | 'Approved' | 'Rejected' | 'Returned' | 'All';

function amountFor(record: RequisitionRecord): number | null {
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const values = record.items.map((item) => Number(item.unit_price) * item.quantity);
  return values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : null;
}

function requestCode(id: number) { return `REQ-${String(id).padStart(4, '0')}`; }
function dateLabel(value: string | null) {
  if (!value) return 'Submission date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Submission date unavailable' : new Intl.DateTimeFormat('en-UG', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function FinanceApprovalQueuePage({ includeSupplementalApprovals = true }: { includeSupplementalApprovals?: boolean } = {}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [reviewDetails, setReviewDetails] = useState<Record<number, RequisitionRecord>>({});
  const [budgetDetailErrors, setBudgetDetailErrors] = useState<Record<number, string>>({});
  const requestedBudgetDetails = useRef(new Set<number>());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FinanceFilter>('Pending');
  const [oldestFirst, setOldestFirst] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [reasonFor, setReasonFor] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [outcomes, setOutcomes] = useState<Record<number, FinanceOutcome>>({});
  const [votedIds, setVotedIds] = useState<number[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void requisitionsApi.listForReview(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          requestedBudgetDetails.current.clear();
          setReviewDetails({});
          setBudgetDetailErrors({});
          setRecords(items);
        }
      })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Finance approvals could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const missing = records.filter((record) =>
      record.status === 'SUBMITTED'
      && !reviewDetails[record.id]
      && !requestedBudgetDetails.current.has(record.id),
    );
    if (!missing.length) return;

    const controller = new AbortController();
    missing.forEach((record) => requestedBudgetDetails.current.add(record.id));
    void Promise.all(missing.map(async (record) => {
      try {
        return { id: record.id, detail: await requisitionsApi.getFinanceReview(record.id, controller.signal) };
      } catch (cause: unknown) {
        return {
          id: record.id,
          error: cause instanceof Error ? cause.message : 'Department budget details could not be loaded.',
        };
      }
    })).then((results) => {
      if (controller.signal.aborted) return;
      const nextDetails: Record<number, RequisitionRecord> = {};
      const nextErrors: Record<number, string> = {};
      results.forEach((result) => {
        if (result.detail) nextDetails[result.id] = result.detail;
        else nextErrors[result.id] = result.error ?? 'Department budget details could not be loaded.';
      });
      setReviewDetails((current) => ({ ...current, ...nextDetails }));
      setBudgetDetailErrors((current) => ({ ...current, ...nextErrors }));
    });
    return () => controller.abort();
  }, [records, reviewDetails]);

  const pending = useMemo(() => records.filter((record) => record.status === 'SUBMITTED' && record.can_review && !outcomes[record.id] && !votedIds.includes(record.id)), [records, outcomes, votedIds]);
  const inProgressCount = records.filter((record) => !outcomes[record.id] && record.status === 'SUBMITTED' && (!record.can_review || votedIds.includes(record.id))).length;
  const completeCount = Object.keys(outcomes).length;
  const statusTotal = pending.length + inProgressCount + completeCount;
  const pendingShare = statusTotal ? (pending.length / statusTotal) * 100 : 0;
  const inProgressShare = statusTotal ? (inProgressCount / statusTotal) * 100 : 0;
  const completionShare = statusTotal ? (completeCount / statusTotal) * 100 : 0;
  const pendingAmounts = pending.map(amountFor);
  const pendingValue = pendingAmounts.every((value) => value != null)
    ? pendingAmounts.reduce<number>((sum, value) => sum + (value ?? 0), 0)
    : null;
  const displayed = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const filtered = records.filter((record) => {
      const outcome = outcomes[record.id];
      if (statusFilter === 'Pending') return pending.some((item) => item.id === record.id);
      if (statusFilter === 'Approved') return outcome === 'Approved';
      if (statusFilter === 'Rejected') return outcome === 'Rejected';
      if (statusFilter === 'Returned') return outcome === 'Returned';
      return true;
    });
    return filtered.filter((record) => [requestCode(record.id), record.title, record.department_name, record.requester_name, record.cost_centre].filter(Boolean).join(' ').toLocaleLowerCase().includes(query))
      .sort((a, b) => {
        const left = new Date(a.submitted_at || a.created_at).getTime();
        const right = new Date(b.submitted_at || b.created_at).getTime();
        return oldestFirst ? left - right : right - left;
      });
  }, [oldestFirst, outcomes, pending, records, search, statusFilter]);

  async function decide(record: RequisitionRecord, decision: Decision) {
    const note = reasonFor === record.id ? reason.trim() : '';
    if (decision !== 'approve' && !note) {
      setReasonFor(record.id);
      setActionError('Enter a reason before rejecting or returning this request.');
      return;
    }
    setSavingId(record.id);
    setActionError('');
    setNotice('');
    try {
      let updated: RequisitionRecord;
      if (decision === 'approve') {
        const validation = await requisitionsApi.validateFinanceBudget(record.id);
        setReviewDetails((current) => {
          const detail = current[record.id];
          return detail
            ? { ...current, [record.id]: { ...detail, finance_budget_validation: validation } }
            : current;
        });
        if (!validation.is_sufficient) {
          setActionError(validation.message || 'Available department funds are insufficient for this request.');
          return;
        }
        updated = await requisitionsApi.approve(record.id);
      } else if (decision === 'reject') {
        updated = await requisitionsApi.reject(record.id, note);
      } else {
        updated = await requisitionsApi.returnForRevision(record.id, note);
      }
      const outcome: FinanceOutcome = decision === 'approve' ? 'Approved' : decision === 'reject' ? 'Rejected' : 'Returned';
      setRecords((current) => current.map((item) => item.id === record.id ? updated : item));
      const stageCompleted = decision !== 'approve' || updated.status !== 'SUBMITTED' || updated.current_level !== record.current_level;
      if (decision === 'approve' && !stageCompleted) setVotedIds((current) => current.includes(record.id) ? current : [...current, record.id]);
      if (stageCompleted) setOutcomes((current) => ({ ...current, [record.id]: outcome }));
      setReasonFor(null);
      setReason('');
      setNotice(stageCompleted
        ? `${requestCode(record.id)} ${outcome.toLowerCase()} successfully.`
        : `${requestCode(record.id)} approval recorded. The backend has kept it at the Finance stage.`);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : 'The decision could not be saved.');
    } finally {
      setSavingId(null);
    }
  }

  if (detailId !== null) {
    return <DashboardPageLayout eyebrow="Finance / Approval queue / Review" title="Review request" description="Review request information, workflow progress, budget details, items and supporting documents." className="finance-dashboard" controls={<button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={() => setRevision((value) => value + 1)}><LuRefreshCw size={14}/>Refresh queue</button>}>
      <RequestDetailsPage
        requestId={String(detailId)}
        onBack={() => { setDetailId(null); setRevision((value) => value + 1); }}
        onEditReturned={() => undefined}
        canReview={records.find((record) => record.id === detailId)?.can_review === true && !votedIds.includes(detailId)}
        canReturn={records.find((record) => record.id === detailId)?.can_review === true && !votedIds.includes(detailId)}
        sharedRequestAccess
        showTrackingApprovalHistory
        withoutAuth={false}
        onDecisionSaved={(decision, id) => {
          if (decision === 'APPROVED') setVotedIds((current) => current.includes(id) ? current : [...current, id]);
          else setOutcomes((current) => ({ ...current, [id]: decision === 'REJECTED' ? 'Rejected' : 'Returned' }));
          setRevision((value) => value + 1);
        }}
        approvalReviewDesign
      />
    </DashboardPageLayout>;
  }
  return <DashboardPageLayout
    eyebrow="Finance / Approval queue"
    title="Finance approvals"
    description="Review requests currently assigned to Finance, then record an approval or rejection."
    className="finance-dashboard"
    controls={<>
      <label className="executive-search !h-9 !w-56 !justify-self-auto"><LuSearch size={15} aria-hidden="true"/><input aria-label="Search approvals" placeholder="Search by title or ID" value={search} onChange={(event) => setSearch(event.target.value)}/></label>
      <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold" onClick={() => setRevision((value) => value + 1)} disabled={loading}><LuRefreshCw className={loading ? 'animate-spin' : ''} size={14}/>{loading ? 'Refreshing' : 'Refresh'}</button>
    </>}
  >
    {includeSupplementalApprovals && <CatalogueManagement review />}
    {includeSupplementalApprovals && <OrganisationApprovalRequests />}
    {(error || (actionError && reasonFor === null)) && <FinanceAlert tone="error"><strong className="mb-1 block">{error ? 'Approval queue could not be loaded' : 'Action could not be completed'}</strong>{error || actionError}</FinanceAlert>}
    {notice && <FinanceAlert tone="success">{notice}</FinanceAlert>}
    <div className="flex flex-wrap items-center justify-between gap-3" aria-label="Filter finance approvals">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Approval status">
        {(['Pending', 'Approved', 'Rejected', 'Returned', 'All'] as FinanceFilter[]).map((tab) => {
          const count = tab === 'Pending' ? pending.length : tab === 'Approved' ? Object.values(outcomes).filter((value) => value === 'Approved').length : tab === 'Rejected' ? Object.values(outcomes).filter((value) => value === 'Rejected').length : tab === 'Returned' ? Object.values(outcomes).filter((value) => value === 'Returned').length : records.length;
          return <button key={tab} type="button" role="tab" aria-selected={statusFilter === tab} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${statusFilter === tab ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`} onClick={() => setStatusFilter(tab)}>{tab} ({count})</button>;
        })}
      </div>
      <span className="text-[10px] text-muted">{loading ? 'Loading Finance queue…' : `${displayed.length} request${displayed.length === 1 ? '' : 's'} · ${oldestFirst ? 'Oldest' : 'Newest'} first`}</span>
    </div>
    <section className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(230px,0.8fr)_minmax(280px,1.1fr)_minmax(230px,0.9fr)]" aria-label="Finance approval summary">
      <article className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-3 text-xs font-semibold">Pending status</h2><div className="flex items-center justify-center gap-4"><div className="grid size-24 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(#9a72dd 0 ${pendingShare}%, #eb8e6b ${pendingShare}% ${pendingShare + inProgressShare}%, #b8becb ${pendingShare + inProgressShare}% 100%)`}} role="img" aria-label={`${Math.round(completionShare)}% complete`}><span className="grid size-[58px] place-items-center rounded-full bg-panel text-sm font-bold">{Math.round(completionShare)}%</span></div><ul className="m-0 grid list-none gap-2 p-0 text-xs"><li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-violet-400"/>Pending</span><strong>{loading ? '…' : pending.length}</strong></li><li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-orange-400"/>In progress</span><strong>{inProgressCount}</strong></li><li className="flex items-center justify-between gap-4"><span><i className="mr-2 inline-block size-2 rounded-full bg-slate-400"/>Complete</span><strong>{completeCount}</strong></li></ul></div></article>
      <article className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-2 text-xs font-semibold">Pending value</h2><p className="m-0 text-xl font-bold">{pendingValue == null ? 'Pricing incomplete' : formatUGX(pendingValue)}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-accent transition-all" style={{width: pending.length ? `${Math.max(6, pendingShare)}%` : '0%'}}/></div><p className="mb-0 mt-3 text-[10px] text-muted">{pendingValue == null ? 'Some request item prices are missing.' : 'Total of priced requests awaiting Finance review.'}</p><p className="mb-0 mt-2 text-[10px] text-muted">{pending.length} pending request{pending.length === 1 ? '' : 's'} across {new Set(pending.map((record) => record.department_name).filter(Boolean)).size} departments</p></article>
      <article className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-2 text-xs font-semibold">This session</h2><div className="mt-1 grid min-h-[116px] grid-rows-[auto_1fr_auto]"><div className="flex justify-between text-[10px] text-muted"><span>Approved</span><span>Remaining</span></div><svg className="mx-auto block h-[92px] w-full max-w-[190px] overflow-visible" viewBox="0 0 100 74" role="img" aria-label={`${Math.round(completionShare)}% resolved; ${completeCount} completed of ${statusTotal} assigned`}>{Array.from({length:11},(_,index)=>{const angle=((-160+index*14)*Math.PI)/180;const done=index<Math.round((completionShare/100)*11);return <line key={index} x1={50+30*Math.cos(angle)} y1={49+30*Math.sin(angle)} x2={50+39*Math.cos(angle)} y2={49+39*Math.sin(angle)} stroke={done?'#526b57':'#e7ecea'} strokeLinecap="round" strokeWidth="6"/>})}<text x="50" y="53" fill="var(--content)" fontSize="10" fontWeight="700" textAnchor="middle">{Math.round(completionShare)}%</text><text x="50" y="61" fill="var(--muted)" fontSize="5.5" textAnchor="middle">resolved</text></svg><div className="flex justify-between px-[18%] text-[9px] text-muted"><span>{completeCount}</span><span>{statusTotal}</span></div></div></article>
    </section>
    <section className="executive-panel finance-approval-queue overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div><h2 className="m-0 text-sm font-bold">Finance Request review</h2><p className="mb-0 mt-1 text-xs text-muted">Queue data is loaded from the approvals.</p></div>
        <FinanceStatusBadge status="Pending">{pending.length} pending</FinanceStatusBadge>
      </div>
      <div className="flex items-center justify-between border-b border-line bg-surface/60 px-4 py-2 text-[10px] text-muted"><span>Showing {statusFilter.toLowerCase()} requests</span><button type="button" className="inline-flex items-center gap-1 font-semibold" onClick={() => setOldestFirst((value) => !value)}><LuSlidersHorizontal size={12}/>{oldestFirst ? 'Oldest first' : 'Newest first'}<LuChevronDown size={12}/></button></div>
      <div className="divide-y divide-line">
        {displayed.map((record) => {
          const total = amountFor(record);
          const budgetRecord = reviewDetails[record.id] ?? record;
          const budget = budgetRecord.department_budget;
          const outcome = outcomes[record.id];
          const available = budget?.available == null ? null : Number(budget.available);
          const availableAfterRequest = budget?.available_after_request == null ? available : Number(budget.available_after_request);
          const allocated = budget?.allocated == null ? null : Number(budget.allocated);
          const utilization = budget?.allocated && available != null ? Math.max(0, Math.min(100, Math.round(((Number(budget.allocated) - available) / Number(budget.allocated)) * 100))) : null;
          const budgetStatus = !budget
            ? budgetDetailErrors[record.id] ? 'Budget details unavailable' : 'Loading department budget'
            : !budget.has_budget ? 'No department allocation'
              : budget.exceeds_available ? 'Over Budget' : 'Within Budget';
          return <article key={record.id} className="finance-approval-item p-4">
            <div className="finance-approval-item-header flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3"><span className="rounded-lg bg-surface p-2 text-muted"><LuFileText size={17}/></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="m-0 text-sm font-bold">{record.title || 'Purchase request'}</h3><FinanceStatusBadge status={outcome || 'Pending'} /></div><p className="mb-0 mt-1 text-[11px] text-muted">{requestCode(record.id)} · {record.department_name || 'Department not set'} · Requested by {record.requester_name || `User ${record.requester}`} · {dateLabel(record.submitted_at)}</p></div></div>
              <strong className="text-sm">{total == null ? 'Amount incomplete' : formatUGX(total)}</strong>
            </div>
            <div className="mt-3 rounded-lg border border-line bg-surface/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]"><strong className="text-content">Department budget · {record.department_name || 'Department not provided'}</strong><span className="text-muted">{availableAfterRequest == null ? budgetDetailErrors[record.id] ? 'Budget details could not be loaded' : 'Loading department budget…' : `${formatUGX(availableAfterRequest)} available after request`}</span></div>
              {allocated != null && <p className="mb-2 text-[10px] text-muted">Allocated {formatUGX(allocated)}</p>}
              <div className="flex flex-wrap gap-2"><FinanceStatusBadge status={budgetStatus}>{budgetStatus}</FinanceStatusBadge><FinanceStatusBadge status={record.current_level_name || 'Finance approval stage'} /> <FinanceStatusBadge status={total == null ? 'Pending' : 'Priced'}>{total == null ? 'Item pricing incomplete' : `${record.items.length} priced item${record.items.length === 1 ? '' : 's'}`}</FinanceStatusBadge></div>
              {utilization != null && <><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${utilization}%` }}/></div><p className="mb-0 mt-1 text-right text-[9px] text-muted">{utilization}% budget committed or spent</p></>}
            </div>
            {reasonFor === record.id && <div className="mt-3 grid gap-2">{actionError && <FinanceAlert tone="error">{actionError}</FinanceAlert>}<label className="text-[10px] font-semibold text-muted">Reason for rejection<textarea className="mt-1 min-h-20 w-full rounded-lg border border-line bg-panel p-2 text-xs text-content" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain why the request is being returned or rejected."/></label></div>}
            <div className="finance-approval-item-footer mt-3 flex flex-wrap items-center justify-between gap-2"><button type="button" className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent hover:underline" onClick={() => { setActionError(''); setDetailId(record.id); }}>Review request <LuChevronRight size={12}/></button>{outcome ? <span className="text-[10px] font-semibold text-muted">Finance stage decision: {outcome}</span> : votedIds.includes(record.id) ? <span className="text-[10px] text-muted">Your approval was recorded; awaiting the next workflow stage.</span> : !record.can_review ? <span className="text-[10px] text-muted">Awaiting an eligible Finance approver</span> : <div className="flex flex-wrap gap-2">{reasonFor === record.id ? <><button type="button" className="rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold" onClick={() => { setReasonFor(null); setReason(''); setActionError(''); }}>Cancel</button><button type="button" disabled={!reason.trim() || savingId === record.id} onClick={() => void decide(record, 'return')} className="rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-40">Return for clarification</button><button type="button" disabled={!reason.trim() || savingId === record.id} onClick={() => void decide(record, 'reject')} className="rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-40">Reject</button></> : <><button type="button" disabled={savingId === record.id || total == null} onClick={() => void decide(record, 'approve')} className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-1.5 text-[10px] font-semibold text-white hover:brightness-110 disabled:opacity-40">{savingId === record.id ? <LuRefreshCw className="animate-spin" size={12}/> : <LuCheck size={12}/>}Approve</button><button type="button" disabled={savingId === record.id} onClick={() => { setReasonFor(record.id); setActionError(''); }} className="rounded-md border border-line bg-panel px-3 py-1.5 text-[10px] font-semibold disabled:opacity-40">Return / reject</button></>}</div>}</div>
          </article>;
        })}
        {!loading && !error && !displayed.length && <p className="p-8 text-center text-xs text-muted">No Finance approvals match this view.</p>}
      </div>
    </section>
  </DashboardPageLayout>;
}

