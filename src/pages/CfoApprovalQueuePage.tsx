import { useEffect, useMemo, useState } from 'react';
import { LuArrowLeft, LuCheck, LuSearch, LuUsers, LuX } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { formatUGX } from '../utils/currency.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { EmergencyApprovalBanner } from '../components/approvals/EmergencyApprovalBanner.tsx';
import { EmergencyDueChip } from '../components/approvals/EmergencyDueChip.tsx';
import { DelegationFormDialog } from '../components/shared/DelegationFormDialog.tsx';

type QueueTab = 'Awaiting decision' | 'Exceptions' | 'Approved' | 'Returned' | 'Rejected' | 'All';
const tabs: QueueTab[] = ['All', 'Awaiting decision', 'Exceptions', 'Approved', 'Returned', 'Rejected'];
const amountFor = (record: RequisitionRecord) => {
  const explicit = Number(record.estimated_total);
  if (record.estimated_total != null && Number.isFinite(explicit)) return explicit;
  const amount = record.items.reduce((sum, item) => sum + Number(item.line_total ?? Number(item.estimated_unit_cost ?? item.unit_price ?? 0) * item.quantity), 0);
  return Number.isFinite(amount) ? amount : 0;
};
const requestRef = (id: number) => `REQ-${String(id).padStart(4, '0')}`;
const dateLabel = (value?: string | null) => {
  if (!value) return '—';
  const parsed = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(parsed);
};
const awaitingDecision = (record: RequisitionRecord) => record.status === 'SUBMITTED' && (record.can_review === true || /cfo|executive|financial director/i.test(record.current_level_name ?? ''));
const isException = (record: RequisitionRecord) => Boolean(record.workflow_route_is_exception || record.department_budget?.exceeds_available || record.sourcing_status === 'REJECTED');
const isReturned = (record: RequisitionRecord) => record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION';
const isApproved = (record: RequisitionRecord) => record.status === 'APPROVED' || record.status === 'VERIFIED';

export function CfoApprovalQueuePage({ showHeader = true }: { showHeader?: boolean } = {}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<QueueTab>('All');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetStatus, setBudgetStatus] = useState('All budget statuses');
  const [detailId, setDetailId] = useState<number | null>(null);
  const [exceptionDetailId, setExceptionDetailId] = useState<number | null>(null);
  const [delegateOpen, setDelegateOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void requisitionsApi.listAll(controller.signal).then((items) => {
      if (!controller.signal.aborted) setRecords(items.filter((item) => item.status !== 'DRAFT'));
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setRecords([]); setError(reason instanceof Error ? reason.message : 'Executive approval queue could not be loaded.'); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const departments = [...new Set(records.map((record) => record.department_name || '—'))].sort();
  const budgetStatuses = [...new Set(records.map((record) => !record.department_budget?.has_budget ? 'Budget check unavailable' : record.department_budget.exceeds_available ? 'Over budget' : 'Within budget'))];
  const emergencyAwaiting = records.filter((record) => record.is_emergency && awaitingDecision(record));
  const counts: Record<QueueTab, number> = {
    'Awaiting decision': records.filter(awaitingDecision).length,
    Exceptions: records.filter(isException).length,
    Approved: records.filter(isApproved).length,
    Returned: records.filter(isReturned).length,
    Rejected: records.filter((record) => record.status === 'REJECTED').length,
    All: records.length,
  };
  const visible = useMemo(() => records.filter((record) => {
    const status = !record.department_budget?.has_budget ? 'Budget check unavailable' : record.department_budget.exceeds_available ? 'Over budget' : 'Within budget';
    const matchesTab = tab === 'All' || tab === 'Exceptions' ? tab === 'All' || isException(record) : tab === 'Awaiting decision' ? awaitingDecision(record) : tab === 'Approved' ? isApproved(record) : tab === 'Returned' ? isReturned(record) : record.status === 'REJECTED';
    const text = `${requestRef(record.id)} ${record.title} ${record.department_name ?? ''} ${record.requester_name ?? ''}`.toLowerCase();
    return matchesTab && (department === 'All departments' || (record.department_name || '—') === department) && (budgetStatus === 'All budget statuses' || status === budgetStatus) && (!search.trim() || text.includes(search.trim().toLowerCase()));
  }), [records, tab, department, budgetStatus, search]);

  if (exceptionDetailId !== null) {
    const exceptionRecord = records.find((record) => record.id === exceptionDetailId);
    if (exceptionRecord) return <CfoExceptionReviewScreen record={exceptionRecord} onBack={() => { setExceptionDetailId(null); setRevision((value) => value + 1); }} onDecisionSaved={() => { setExceptionDetailId(null); setRevision((value) => value + 1); }} />;
  }

  if (detailId !== null) return <DashboardPageLayout eyebrow="CFO / Approval queue / Request review" title="Review request" description="Review request details and workflow history before making an executive decision." className="cfo-approval-queue" controls={<button type="button" onClick={() => { setDetailId(null); setRevision((value) => value + 1); }} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Back to queue</button>}><RequestDetailsPage requestId={String(detailId)} onBack={() => { setDetailId(null); setRevision((value) => value + 1); }} onEditReturned={() => undefined} canReview={records.find((record) => record.id === detailId)?.can_review === true} canReturn={records.find((record) => record.id === detailId)?.can_review === true} sharedRequestAccess showTrackingApprovalHistory withoutAuth={false} approvalReviewDesign /></DashboardPageLayout>;

  const delegateButton = <button type="button" onClick={() => setDelegateOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:border-accent hover:bg-surface"><LuUsers size={14}/>Delegate</button>;

  return <DashboardPageLayout showHeader={showHeader} eyebrow="Home / Executive / Approval queue" title="Approval queue" description="Review requisitions waiting for executive approval. Approve, return with a comment, or reject with a reason." className={`cfo-approval-queue ${showHeader ? '' : '!p-0'}`} controls={delegateButton}>
    {!showHeader && <div className="flex justify-end">{delegateButton}</div>}
    {error && <FinanceAlert tone="error"><div className="flex items-center justify-between gap-3"><span>{error}</span><button type="button" className="font-semibold underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div></FinanceAlert>}
    <EmergencyApprovalBanner requests={emergencyAwaiting} onReview={(request) => setDetailId(request.id)} />
    <div className="relative z-10 flex flex-wrap gap-2" role="group" aria-label="Executive approval queue status">{tabs.map((item) => <button key={item} type="button" aria-pressed={tab === item} aria-controls="executive-approval-results" onClick={(event) => { event.preventDefault(); setTab(item); }} className={`relative cursor-pointer rounded-full border px-3 py-1.5 text-[10px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${tab === item ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:border-accent'}`}>{item} ({loading ? '—' : counts[item]})</button>)}</div>
    <section id="executive-approval-results" className="overflow-hidden rounded-xl border border-line bg-panel" aria-label={`Executive approval requests: ${tab}`}><div className="grid gap-2 border-b border-line p-3 lg:grid-cols-[minmax(220px,1fr)_160px_170px]"><label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted"><LuSearch size={14}/><span className="sr-only">Search requests</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests…" className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none"/></label><label className="sr-only" htmlFor="cfo-queue-department">Department</label><select id="cfo-queue-department" value={department} onChange={(event) => setDepartment(event.target.value)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"><option>All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select><label className="sr-only" htmlFor="cfo-queue-budget">Budget status</label><select id="cfo-queue-budget" value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"><option>All budget statuses</option>{budgetStatuses.map((item) => <option key={item}>{item}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-xs"><thead className="bg-table text-[10px] text-muted"><tr>{['Request No.', 'Description', 'Department', 'Requested by', 'Value (UGX)', 'Budget status', 'Stage', 'Needed by', 'Action'].map((label) => <th key={label} className="px-2.5 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{visible.map((record) => { const budget = record.department_budget; const exception = isException(record); const stage = record.status === 'APPROVED' || record.status === 'VERIFIED' ? 'Approved' : isReturned(record) ? 'Returned' : record.status === 'REJECTED' ? 'Rejected' : exception ? 'Exception handling' : record.current_level_name || 'Final decision'; return <tr key={record.id} className="border-t border-line"><td className="px-2.5 py-2.5 font-semibold">{requestRef(record.id)}</td><td className="max-w-44 px-2.5 py-2.5"><span className="block line-clamp-2">{record.title || 'Purchase request'}</span>{record.is_emergency && <span className="mt-1 inline-flex rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">Emergency request</span>}</td><td className="px-2.5 py-2.5">{record.department_name || '—'}</td><td className="px-2.5 py-2.5">{record.requester_name || '—'}</td><td className="whitespace-nowrap px-2.5 py-2.5 font-semibold">{formatUGX(amountFor(record))}</td><td className="px-2.5 py-2.5"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${!budget?.has_budget || exception ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{!budget?.has_budget ? 'Budget check unavailable' : budget.exceeds_available ? `Over by ${formatUGX(Math.max(0, Number(budget.request_total ?? amountFor(record)) - Number(budget.available)))}` : record.sourcing_status === 'REJECTED' ? 'Quotation blocked' : 'Within budget'}</span></td><td className="max-w-36 px-2.5 py-2.5">{stage}{record.is_emergency && <small className="block text-[9px] text-muted">Emergency request</small>}</td><td className="px-2.5 py-2.5"><div className="grid justify-items-start gap-1"><span>{dateLabel(record.required_date)}</span>{record.is_emergency && <EmergencyDueChip requiredDate={record.required_date} />}</div></td><td className="px-2.5 py-2.5"><button type="button" onClick={() => exception && tab === 'Exceptions' ? setExceptionDetailId(record.id) : setDetailId(record.id)} className="rounded-md border border-line px-2.5 py-1.5 text-[10px] font-semibold text-content hover:border-accent hover:bg-surface">{exception && tab === 'Exceptions' ? 'Handle exception' : 'View'}</button></td></tr>; })}{!visible.length && <tr><td colSpan={9} className="px-4 py-8 text-center text-muted">{loading ? 'Loading executive approval queue…' : 'No requests match these filters.'}</td></tr>}</tbody></table></div><footer className="flex justify-between border-t border-line px-3 py-2 text-[10px] text-muted"><span>Showing {visible.length} of {records.length} · Soonest needed first</span><span>{counts['Awaiting decision']} awaiting decision</span></footer></section>
    {delegateOpen && <DelegationFormDialog onClose={() => setDelegateOpen(false)} />}
  </DashboardPageLayout>;
}

function CfoExceptionReviewScreen({ record, onBack, onDecisionSaved }: { record: RequisitionRecord; onBack: () => void; onDecisionSaved: () => void }) {
  const [furtherApproval, setFurtherApproval] = useState('yes');
  const [decisionError, setDecisionError] = useState('');
  const [decision, setDecision] = useState<'return' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const budget = record.department_budget;
  const requested = amountFor(record);
  const available = Number(budget?.available ?? 0);
  const shortfall = Math.max(0, requested - available);
  const budgetLine = record.cost_centre || record.category || 'Budget line';
  const number = requestRef(record.id);
  const note = record.exception_reason || (record.sourcing_status === 'REJECTED' ? 'Quotation or sourcing exception requires executive review.' : 'The requested amount exceeds the available balance on this budget line.');
  const buttonClass = 'min-h-9 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface';

  async function submitReview(action: 'forward' | 'approve' | 'return' | 'reject') {
    if ((action === 'return' || action === 'reject') && reason.trim().length < 3) {
      setDecisionError(`Enter a reason to ${action === 'return' ? 'return' : 'reject'} this request.`);
      return;
    }
    setSaving(true);
    setDecisionError('');
    try {
      if (action === 'return') await requisitionsApi.returnForRevision(record.id, reason.trim());
      else if (action === 'reject') await requisitionsApi.reject(record.id, reason.trim());
      else if (action === 'approve') await requisitionsApi.approve(record.id, false, 'Approved with budget exception.');
      else await requisitionsApi.approve(record.id, false, 'Exception reviewed; continue through the configured approval workflow.');
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }));
      onDecisionSaved();
    } catch (cause: unknown) {
      setDecisionError(cause instanceof Error ? cause.message : 'The decision could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return <DashboardPageLayout eyebrow={`Home / Executive / Approval queue / Exceptions / ${number}`} title={`${number} · ${record.title || 'Purchase request'} · ${record.department_name || 'Department'}`} description="Review the budget exception and choose how it should proceed." className="cfo-approval-queue" controls={<button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface"><LuArrowLeft size={14}/>Back to approval queue</button>}>
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[10px] text-muted"><span className="rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-800">{budget?.exceeds_available ? 'Over budget' : 'Exception handling'}</span><span>Exception handling</span><span>·</span><span>Needed by {dateLabel(record.required_date)}</span></div>
    {decisionError && <FinanceAlert tone="error">{decisionError}</FinanceAlert>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Exception request summary">
      <ExceptionMetric label="Requested amount" value={formatUGX(requested)} detail={number}/>
      <ExceptionMetric label="Available balance" value={formatUGX(available)} detail={budgetLine}/>
      <ExceptionMetric label="Budget shortfall" value={formatUGX(shortfall)} detail="Requested minus available" warning/>
      <ExceptionMetric label="Request status" value={record.status_display || record.status} detail={record.current_level_name || 'Current approval stage'}/>
    </section>
    <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(290px,0.9fr)]">
      <div className="grid content-start gap-3">
        <section className="rounded-xl border border-line bg-panel p-4">
          <h2 className="m-0 text-sm font-bold">Proposed resolution</h2><p className="mb-3 mt-1 text-[10px] text-muted">Prepared by the budget holder</p>
          <dl className="m-0 grid gap-2 text-xs"><div className="flex justify-between gap-3 border-b border-line pb-2"><dt className="text-muted">Proposed action</dt><dd className="m-0 text-right font-semibold">Request extra funds · {formatUGX(shortfall)}</dd></div><div className="flex justify-between gap-3"><dt className="text-muted">Reason / notes</dt><dd className="m-0 max-w-[65%] text-right">{note}</dd></div></dl>
        </section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-3 mt-0 text-sm font-bold">Request</h2><dl className="m-0 grid gap-2 text-xs">{[['Department', record.department_name || '—'], ['Requested by', record.requester_name || '—'], ['Date submitted', dateLabel(record.created_at)], ['Verification', record.finance_budget_validation?.message || 'Not available'], ['Request value', formatUGX(requested)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0"><dt className="text-muted">{label}</dt><dd className="m-0 text-right font-semibold">{value}</dd></div>)}</dl></section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-3 mt-0 text-sm font-bold">Exception</h2><p className="m-0 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{shortfall > 0 ? `Over budget by ${formatUGX(shortfall)}. The request is ${formatUGX(requested)} but ${formatUGX(available)} is available on this budget line.` : note}</p><p className="mb-2 mt-3 text-[10px] text-muted">{record.department_name || 'Department'} · {budgetLine}</p><dl className="m-0 grid gap-2 text-xs">{[['Approved budget', formatUGX(Number(budget?.allocated ?? 0))], ['Spent', formatUGX(Number(budget?.spent ?? 0))], ['Committed', formatUGX(Number(budget?.committed ?? 0))], ['Available', formatUGX(available)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0"><dt className="text-muted">{label}</dt><dd className="m-0 font-semibold">{value}</dd></div>)}</dl></section>
      </div>
      <div className="grid content-start gap-3">
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-3 mt-0 text-sm font-bold">Exception handling</h2><p className="mb-2 text-xs font-semibold">1 · Does this need further approval?</p><div className="grid gap-2">{[['yes', 'Yes', 'Send to the next approver'], ['no', 'No', 'Go to the final decision']].map(([value, label, detail]) => <label key={value} className={`flex cursor-pointer gap-2 rounded-lg border p-3 text-xs ${furtherApproval === value ? 'border-accent bg-surface' : 'border-line'}`}><input type="radio" name="further-approval" value={value} checked={furtherApproval === value} onChange={() => setFurtherApproval(value)} className="accent-[var(--accent)]"/><span><strong className="block">{label}</strong><small className="text-muted">{detail}</small></span></label>)}</div>{furtherApproval === 'yes' && <p className="mb-0 mt-3 rounded-lg border border-line bg-surface p-3 text-[10px] text-muted">Next approver is selected by the configured approval workflow.</p>}<button type="button" disabled={saving} className={`${buttonClass} mt-3 w-full disabled:opacity-60`} onClick={() => void submitReview(furtherApproval === 'yes' ? 'forward' : 'approve')}>{saving ? 'Saving…' : furtherApproval === 'yes' ? 'Send to next approver' : 'Record final approval'}</button><p className="mb-0 mt-3 text-[10px] leading-4 text-muted">The current approval step is recorded and the backend workflow determines the next approver.</p></section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="mb-1 mt-0 text-sm font-bold">Final decision</h2><p className="mb-3 mt-0 text-[10px] text-muted">Use this when no further approval is needed.</p><div className="grid gap-2"><button type="button" disabled={saving} className={`${buttonClass} disabled:opacity-60`} onClick={() => void submitReview('approve')}><LuCheck className="mr-1 inline" size={13}/>{saving ? 'Saving…' : 'Approve with exception'}</button><button type="button" disabled={saving} className={`${buttonClass} disabled:opacity-60`} onClick={() => { setDecision('return'); setReason(''); setDecisionError(''); }}>Return with comment</button><button type="button" disabled={saving} className="min-h-9 rounded-lg border border-rose-300 bg-panel px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60" onClick={() => { setDecision('reject'); setReason(''); setDecisionError(''); }}>Reject with reason</button></div>{decision && <div className="mt-3 grid gap-2"><label className="grid gap-1 text-[10px] font-semibold text-muted">{decision === 'return' ? 'Comment for requester' : 'Reason for rejection'}<textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} maxLength={1000} className="rounded-lg border border-line bg-surface p-2 text-xs text-content" placeholder={decision === 'return' ? 'Explain what needs to be updated…' : 'Explain why this request is rejected…'}/></label><div className="flex justify-end gap-2"><button type="button" disabled={saving} className={buttonClass} onClick={() => setDecision(null)}>Cancel</button><button type="button" disabled={saving || reason.trim().length < 3} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-60" onClick={() => void submitReview(decision)}>{saving ? 'Saving…' : decision === 'return' ? 'Submit return' : 'Submit rejection'}</button></div></div>}<p className="mb-0 mt-3 text-[10px] leading-4 text-muted">Return needs a comment and reject needs a reason. The API records the decision.</p></section>
      </div>
    </div>
  </DashboardPageLayout>;
}

function ExceptionMetric({ label, value, detail, warning = false }: { label: string; value: string; detail: string; warning?: boolean }) {
  return <article className={`rounded-xl border p-4 ${warning ? 'border-amber-200 bg-amber-50' : 'border-line bg-panel'}`}><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p><strong className={`mt-2 block text-base ${warning ? 'text-amber-800' : 'text-content'}`}>{value}</strong><p className="mb-0 mt-1 text-[10px] text-muted">{detail}</p></article>;
}
