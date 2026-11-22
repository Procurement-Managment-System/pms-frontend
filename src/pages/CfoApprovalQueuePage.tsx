import { useEffect, useMemo, useState } from 'react';
import { LuSearch, LuUsers, LuX } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import RequestDetailsPage from './RequestDetailsPage.tsx';
import { formatUGX } from '../utils/currency.ts';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { EmergencyApprovalBanner } from '../components/approvals/EmergencyApprovalBanner.tsx';
import { EmergencyDueChip } from '../components/approvals/EmergencyDueChip.tsx';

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

  if (detailId !== null) return <DashboardPageLayout eyebrow="CFO / Approval queue / Request review" title="Review request" description="Review request details and workflow history before making an executive decision." className="cfo-approval-queue" controls={<button type="button" onClick={() => { setDetailId(null); setRevision((value) => value + 1); }} className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface">Back to queue</button>}><RequestDetailsPage requestId={String(detailId)} onBack={() => { setDetailId(null); setRevision((value) => value + 1); }} onEditReturned={() => undefined} canReview={records.find((record) => record.id === detailId)?.can_review === true} canReturn={records.find((record) => record.id === detailId)?.can_review === true} sharedRequestAccess showTrackingApprovalHistory withoutAuth={false} approvalReviewDesign /></DashboardPageLayout>;

  const delegateButton = <button type="button" onClick={() => setDelegateOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:border-accent hover:bg-surface"><LuUsers size={14}/>Delegate</button>;

  return <DashboardPageLayout showHeader={showHeader} eyebrow="Home / Executive / Approval queue" title="Approval queue" description="Review requisitions waiting for executive approval. Approve, return with a comment, or reject with a reason." className={`cfo-approval-queue ${showHeader ? '' : '!p-0'}`} controls={delegateButton}>
    {!showHeader && <div className="flex justify-end">{delegateButton}</div>}
    {error && <FinanceAlert tone="error"><div className="flex items-center justify-between gap-3"><span>{error}</span><button type="button" className="font-semibold underline" onClick={() => setRevision((value) => value + 1)}>Retry</button></div></FinanceAlert>}
    <EmergencyApprovalBanner requests={emergencyAwaiting} onReview={(request) => setDetailId(request.id)} />
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Executive approval queue status">{tabs.map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${tab === item ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:border-accent'}`}>{item} ({loading ? '—' : counts[item]})</button>)}</div>
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Executive approval requests"><div className="grid gap-2 border-b border-line p-3 lg:grid-cols-[minmax(220px,1fr)_160px_170px]"><label className="flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted"><LuSearch size={14}/><span className="sr-only">Search requests</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests…" className="min-w-0 flex-1 bg-transparent text-xs text-content outline-none"/></label><label className="sr-only" htmlFor="cfo-queue-department">Department</label><select id="cfo-queue-department" value={department} onChange={(event) => setDepartment(event.target.value)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"><option>All departments</option>{departments.map((item) => <option key={item}>{item}</option>)}</select><label className="sr-only" htmlFor="cfo-queue-budget">Budget status</label><select id="cfo-queue-budget" value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} className="min-h-9 rounded-lg border border-line bg-surface px-3 text-xs text-content"><option>All budget statuses</option>{budgetStatuses.map((item) => <option key={item}>{item}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left text-xs"><thead className="bg-table text-[10px] text-muted"><tr>{['Request No.', 'Description', 'Department', 'Requested by', 'Value (UGX)', 'Budget status', 'Stage', 'Needed by', 'Action'].map((label) => <th key={label} className="px-2.5 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{visible.map((record) => { const budget = record.department_budget; const exception = isException(record); const stage = record.status === 'APPROVED' || record.status === 'VERIFIED' ? 'Approved' : isReturned(record) ? 'Returned' : record.status === 'REJECTED' ? 'Rejected' : exception ? 'Exception handling' : record.current_level_name || 'Final decision'; return <tr key={record.id} className="border-t border-line"><td className="px-2.5 py-2.5 font-semibold">{requestRef(record.id)}</td><td className="max-w-44 px-2.5 py-2.5"><span className="block line-clamp-2">{record.title || 'Purchase request'}</span>{record.is_emergency && <span className="mt-1 inline-flex rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">Emergency request</span>}</td><td className="px-2.5 py-2.5">{record.department_name || '—'}</td><td className="px-2.5 py-2.5">{record.requester_name || '—'}</td><td className="whitespace-nowrap px-2.5 py-2.5 font-semibold">{formatUGX(amountFor(record))}</td><td className="px-2.5 py-2.5"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${!budget?.has_budget || exception ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>{!budget?.has_budget ? 'Budget check unavailable' : budget.exceeds_available ? `Over by ${formatUGX(Math.max(0, Number(budget.request_total ?? amountFor(record)) - Number(budget.available)))}` : record.sourcing_status === 'REJECTED' ? 'Quotation blocked' : 'Within budget'}</span></td><td className="max-w-36 px-2.5 py-2.5">{stage}{record.is_emergency && <small className="block text-[9px] text-muted">Emergency request</small>}</td><td className="px-2.5 py-2.5"><div className="grid justify-items-start gap-1"><span>{dateLabel(record.required_date)}</span>{record.is_emergency && <EmergencyDueChip requiredDate={record.required_date} />}</div></td><td className="px-2.5 py-2.5"><button type="button" onClick={() => setDetailId(record.id)} className="rounded-md border border-sky-600 px-2.5 py-1.5 text-[10px] font-semibold text-sky-700 hover:bg-sky-50">View</button></td></tr>; })}{!visible.length && <tr><td colSpan={9} className="px-4 py-8 text-center text-muted">{loading ? 'Loading executive approval queue…' : 'No requests match these filters.'}</td></tr>}</tbody></table></div><footer className="flex justify-between border-t border-line px-3 py-2 text-[10px] text-muted"><span>Showing {visible.length} of {records.length} · Soonest needed first</span><span>{counts['Awaiting decision']} awaiting decision</span></footer></section>
    {delegateOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDelegateOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="cfo-delegate-title" className="w-full max-w-md rounded-xl border border-line bg-panel p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><div><h2 id="cfo-delegate-title" className="m-0 text-base font-semibold">Delegate approvals</h2><p className="mb-0 mt-2 text-xs text-muted">Approval delegation is not connected to a frontend API yet.</p></div><button type="button" aria-label="Close delegation dialog" onClick={() => setDelegateOpen(false)}><LuX size={17}/></button></div><p className="mb-0 mt-4 rounded-lg border border-line bg-surface p-3 text-xs text-muted">An authorized approver can be selected here once delegation is supported by the backend.</p><div className="mt-4 flex justify-end"><button type="button" onClick={() => setDelegateOpen(false)} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white">Close</button></div></section></div>}
  </DashboardPageLayout>;
}
