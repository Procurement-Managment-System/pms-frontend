import { ApprovalBlockedNote } from '../components/approvals/ApprovalBlockedReason.tsx';
import { approvalBlockedReason } from '../lib/approvals/approvalBlockedReason.ts';
import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LuCalendarClock, LuCheck, LuCircleDollarSign, LuShieldCheck, LuTriangleAlert } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord, type RequisitionTracking } from '../api/requisitions/requisitions.ts';
import { formatDateTime, formatMoney } from '../lib/format/index.ts';
import { Select } from '../design-system/ui/index.ts';
import { DetailItem, DetailList } from '../components/detail/index.ts';
import { DataTable } from '../components/data/index.ts';
import { RequestDecisionDialog, type RequestDecision } from '../components/approvals/RequestDecisionDialog.tsx';
import { PurchaseRequestDecisionDialog } from '../components/Requests/PurchaseRequestDecisionDialog.tsx';
import { emitToast } from '../hooks/useToast.ts';

type Decision = RequestDecision | 'exception';

function amountOf(record: RequisitionRecord): number | null {
  if (record.estimated_total != null && Number.isFinite(Number(record.estimated_total))) return Number(record.estimated_total);
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const total = record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
  return Number.isFinite(total) ? total : null;
}

export function BudgetHolderExceptionalBudgetPage({ onToolbarActionsChange }: {
  onToolbarActionsChange?: (actions: BudgetToolbarActions | null) => void;
}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [budgets, setBudgets] = useState<DepartmentBudgetSnapshot[]>([]);
  const [tracking, setTracking] = useState<RequisitionTracking | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackingError, setTrackingError] = useState('');
  const [revision, setRevision] = useState(0);
  const [review, setReview] = useState<RequisitionRecord | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const [reviewResult, budgetResult] = await Promise.allSettled([
        requisitionsApi.listForBudgetHolderReview(controller.signal),
        budgetsApi.getAssignedDepartmentBudgets(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if (reviewResult.status === 'fulfilled') {
        const rows = [...reviewResult.value].sort((left, right) =>
          new Date(right.submitted_at || right.created_at).getTime() - new Date(left.submitted_at || left.created_at).getTime(),
        );
        setRecords(rows);
        setSelectedId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? null);
      } else {
        setRecords([]);
        setSelectedId(null);
        setError(reviewResult.reason instanceof Error ? reviewResult.reason.message : 'Exceptional budget requests could not be loaded.');
      }
      if (budgetResult.status === 'fulfilled') {
        setBudgets(budgetResult.value);
      } else {
        setBudgets([]);
        setError((current) => current || (budgetResult.reason instanceof Error ? budgetResult.reason.message : 'Assigned department budgets could not be loaded.'));
      }
    })().finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const selected = records.find((record) => record.id === selectedId) ?? null;
  const budget = budgets.find((item) => item.department.id === selected?.department) ?? null;
  const requested = selected ? amountOf(selected) : null;
  const rawAvailable = budget?.available ?? selected?.department_budget?.available ?? null;
  const available = rawAvailable == null || !Number.isFinite(Number(rawAvailable)) ? null : Number(rawAvailable);
  const shortfall = requested != null && available != null ? Math.max(0, requested - available) : null;

  useEffect(() => {
    if (selectedId == null) return;
    const controller = new AbortController();
    // The scoped review detail carries the server's decision eligibility for this holder.
    // A detail for another request is ignored below (`reviewable`), so nothing is reset here.
    requisitionsApi.getReview(selectedId, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setReview(result); })
      .catch(() => { if (!controller.signal.aborted) setReview(null); });
    return () => controller.abort();
  }, [selectedId, revision]);

  useEffect(() => {
    if (selectedId == null) { setTracking(null); setTrackingError(''); return; }
    const controller = new AbortController();
    setTrackingLoading(true);
    setTrackingError('');
    void requisitionsApi.tracking(selectedId, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setTracking(result); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setTracking(null);
          setTrackingError(cause instanceof Error ? cause.message : 'Request tracking could not be loaded.');
        }
      })
      .finally(() => { if (!controller.signal.aborted) setTrackingLoading(false); });
    return () => controller.abort();
  }, [selectedId, revision]);

  const yearLabel = budget?.financialYear?.name ?? 'Current financial year';
  const codeRows = useMemo(() => budget?.costCenters ?? [], [budget]);
  const reviews = tracking?.reviews ?? [];
  const refresh = useCallback(() => {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }, []);

  const exportCsv = useCallback(() => {
    const rows = [
      ['Request', 'Title', 'Department', 'Requested (UGX)', 'Available (UGX)', 'Shortfall (UGX)', 'Status'],
      ...records.map((record) => {
        const departmentBudget = budgets.find((item) => item.department.id === record.department)?.available ?? record.department_budget?.available ?? '';
        const requestedAmount = amountOf(record) ?? '';
        const shortfallAmount = requestedAmount === '' || departmentBudget === '' ? '' : Math.max(0, Number(requestedAmount) - Number(departmentBudget));
        return [`REQ-${String(record.id).padStart(4, '0')}`, record.title, record.department_name || '', requestedAmount, departmentBudget, shortfallAmount, record.status_display || record.status];
      }),
    ].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([rows], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-holder-exception-handling.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [budgets, records]);

  useEffect(() => {
    onToolbarActionsChange?.({ refresh, exportCsv, refreshing: loading, exportDisabled: false });
    return () => onToolbarActionsChange?.(null);
  }, [exportCsv, loading, onToolbarActionsChange, records.length, refresh]);

  // Same eligibility and calls as the Budget Holder review screen.
  const reviewable = review?.id === selectedId ? review : null;
  const allowed = (action: RequestDecision, flag: boolean | undefined) => reviewable?.available_actions
    ? reviewable.available_actions.includes(action)
    : flag === true;
  const canApprove = allowed('approve', reviewable?.can_approve);
  const canReturn = allowed('return', reviewable?.can_return);
  const canReject = allowed('reject', reviewable?.can_reject);
  const approveBlocked = approvalBlockedReason(reviewable, !canApprove);
  const canRefer = reviewable?.status === 'SUBMITTED' && reviewable.can_review === true
    && reviewable.department_budget?.requires_exception === true && !reviewable.budget_exception_requested_at;

  async function decide(action: Decision, reason: string) {
    if (!selected) throw new Error('Select a purchase request first.');
    let message: string;
    if (action === 'approve') {
      await requisitionsApi.approve(selected.id, false, reason);
      message = 'Request approved.';
    } else if (action === 'reject') {
      await requisitionsApi.reject(selected.id, reason);
      message = 'Request rejected.';
    } else if (action === 'exception') {
      await requisitionsApi.requestBudgetException(selected.id, reason);
      message = 'Sent for exception review.';
    } else {
      await requisitionsApi.returnForRevision(selected.id, reason);
      message = 'Request sent back for changes.';
    }
    emitToast(message);
    refresh();
  }

  return <DashboardPageLayout eyebrow="Budget Holder / Budget / Exceptional Budget" title="Budget Exception Handling" description="Review requests against your budget balances and refer requests that need an exception to Finance." className="budget-holder-exception-page">
    {error && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">{error}</div>}

    <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-request-select">
      <label id="exception-request-select" className="grid gap-2 text-xs font-semibold">Request from your review queue
        <Select value={selectedId ?? ''} onChange={(event) => setSelectedId(event.target.value ? Number(event.target.value) : null)} disabled={loading || records.length === 0}>
          {records.length === 0 && <option value="">{loading ? 'Loading review queue…' : 'No requests available'}</option>}
          {records.map((record) => <option key={record.id} value={record.id}>REQ-{String(record.id).padStart(4, '0')} · {record.title} · {record.status_display || record.status}</option>)}
        </Select>
      </label>
    </section>

    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard label="Requested Amount" value={formatMoney(requested ?? 0)} note={selected ? `REQ-${String(selected.id).padStart(4, '0')}` : 'Select a request'} icon={<LuCircleDollarSign size={17}/>} />
      <SummaryCard label="Available Balance" value={formatMoney(Number(available ?? 0))} note={budget?.department.name ?? selected?.department_name ?? 'Department budget unavailable'} icon={<LuShieldCheck size={17}/>} />
      <SummaryCard label="Budget Shortfall" value={formatMoney(shortfall ?? 0)} note={shortfall == null ? 'Request total or balance unavailable' : 'Compared with department available balance'} icon={<LuTriangleAlert size={17}/>} warning={shortfall != null && shortfall > 0} />
      <SummaryCard label="Request Status" value={selected?.status_display || selected?.status || (loading ? 'Loading' : '—')} note={tracking?.current_level_name || 'Current approval stage unavailable'} icon={<LuCalendarClock size={17}/>} />
    </div>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,.8fr)]">
      <div className="grid gap-5">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-budget-details">
          <div className="mb-4"><h2 id="exception-budget-details" className="m-0 text-sm font-bold">Request and Budget Details</h2><p className="mb-0 mt-1 text-[10px] text-muted">Review the request and its department budget.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailItem label="Request reference" value={selected ? `REQ-${String(selected.id).padStart(4, '0')}` : '—'} />
            <DetailItem label="Request title" value={selected?.title || '—'} />
            <DetailItem label="Department" value={budget?.department.name ?? selected?.department_name ?? '—'} />
            <DetailItem label="Requested by" value={selected?.requester_name || (selected ? `User ${selected.requester}` : '—')} />
            <DetailItem label="Request cost centre" value={selected?.cost_centre || '—'} />
            <DetailItem label="Financial year" value={yearLabel} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
            ['Allocated', formatMoney(budget?.allocation ?? 0)],
            ['Committed', formatMoney(budget?.committed ?? 0)],
            ['Available', formatMoney(Number(available ?? 0))],
            ['After request', formatMoney(Number(available ?? 0) - (requested ?? 0))],
          ].map(([label, value]) => <div key={label} className="rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">{label}</span><strong className="mt-1 block text-[10px]">{value}</strong></div>)}</div>
          {codeRows.length > 0 && <div className="mt-4"><DataTable label="Assigned budget codes" framed={false} minWidthClass="min-w-0" rows={codeRows} rowKey={(row) => row.id}
            columns={[
              { key: 'code', header: 'Assigned budget code', className: 'font-semibold', cell: (row) => row.code },
              { key: 'name', header: 'Cost centre', cell: (row) => row.name },
              { key: 'allocated', header: 'Allocation', align: 'end', className: 'whitespace-nowrap', cell: (row) => formatMoney(row.allocated) },
            ]} /></div>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-decision">
          <div className="mb-3"><h2 id="exception-decision" className="m-0 text-sm font-bold">Review Decision</h2><p className="mb-0 mt-1 text-[10px] text-muted">Decisions use the same rules as the review queue. A referred exception goes to independent Finance review.</p></div>
          {!selected ? <p className="m-0 text-xs text-muted">Select a request to see the decisions available to you.</p>
            : !reviewable ? <p role="status" className="m-0 text-xs text-muted">Loading the decisions available to you…</p>
            : !(canApprove || canReturn || canReject || canRefer || approveBlocked) ? <p className="m-0 text-xs text-muted">No Budget Holder decision is currently available for this request.</p>
            : <div className="grid gap-2"><div className="flex flex-wrap justify-end gap-2">
              {canReturn && <button type="button" onClick={() => setDecision('return')} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold">Send back for changes</button>}
              {canReject && <button type="button" onClick={() => setDecision('reject')} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold">Reject</button>}
              {canRefer && <button type="button" onClick={() => setDecision('exception')} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold">Request exception</button>}
              {(canApprove || approveBlocked) && <button type="button" disabled={!canApprove} title={approveBlocked ?? undefined} aria-describedby={approveBlocked ? 'exception-approval-blocked-reason' : undefined} onClick={() => setDecision('approve')} className="rounded-md bg-accent px-3 py-2 text-[10px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Approve</button>}
            </div>
            <ApprovalBlockedNote id="exception-approval-blocked-reason" reason={approveBlocked} className="m-0 text-right text-[10px] text-muted" /></div>}
        </section>
      </div>

      <aside className="grid gap-5">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-timeline"><h2 id="exception-timeline" className="m-0 text-sm font-bold">Request Timeline</h2><p className="mb-4 mt-1 text-[10px] text-muted">Follow the progress of this request.</p>
          {trackingError && <p role="alert" className="text-xs text-amber-800">{trackingError}</p>}
          {trackingLoading && <p className="text-xs text-muted">Loading timeline…</p>}
          {!trackingLoading && tracking && <ol className="grid gap-4 border-l border-line pl-4 text-[10px]">
            <TimelineItem title="Request submitted" detail={formatDateTime(tracking.submitted_at)} done={Boolean(tracking.submitted_at)} />
            {reviews.map((review) => <TimelineItem key={review.id} title={`${review.level_name || 'Approval'} · ${review.decision_display}`} detail={`${review.reviewer_name || 'Reviewer'} · ${formatDateTime(review.created_at)}${review.comment ? ` · ${review.comment}` : ''}`} done={review.decision === 'approved'} current={review.decision === 'rejected'} />)}
            <TimelineItem title={tracking.current_level_name || tracking.status_display} detail={`Current request status: ${tracking.status_display}`} current={!['APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED'].includes(tracking.status)} />
          </ol>}
          {!trackingLoading && !tracking && !trackingError && <p className="text-xs text-muted">Select a request to view its timeline.</p>}
        </section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-sm font-bold">Available Actions</h2><DetailList className="mt-3"><DetailItem label="Current stage" value={tracking?.current_level_name || selected?.current_level_name || '—'} /><DetailItem label="Workflow route" value={tracking?.workflow_route_name || selected?.workflow_route_name || '—'} /><DetailItem label="Next step" value={canApprove || canReturn || canReject || canRefer ? 'Use Review Decision to approve, send back, reject or refer an exception.' : 'No Budget Holder decision is currently available.'} /></DetailList><p className="mb-0 mt-3 border-t border-line pt-3 text-[10px] text-muted">Supplementary funding and budget reallocation are handled by Finance.</p></section>
      </aside>
    </div>

    {decision === 'exception' && <RequestDecisionDialog decision={decision}
      reasonOptions={{ label: 'Reason for exception', minLength: 1, maxLength: 1000, description: 'Explain why this request needs an exception review.' }}
      onClose={() => setDecision(null)} onConfirm={(reason) => decide(decision, reason)} />}
    {decision && decision !== 'exception' && selected && <PurchaseRequestDecisionDialog decision={decision} record={selected}
      onClose={() => setDecision(null)} onConfirm={(reason) => decide(decision, reason)} />}
  </DashboardPageLayout>;
}

function SummaryCard({ label, value, note, icon, warning = false }: { label: string; value: string; note: string; icon: ReactNode; warning?: boolean }) {
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-start justify-between gap-2"><div><p className="m-0 text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p><strong className={`mt-1 block text-[clamp(18px,1.8vw,25px)] font-bold leading-tight ${warning ? 'text-amber-700 dark:text-amber-300' : 'text-content'}`}>{value}</strong><small className="mt-1 block text-[10px] text-muted">{note}</small></div><span className={`rounded-md p-2 ${warning ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200' : 'bg-surface text-accent'}`}>{icon}</span></div></article>;
}


function TimelineItem({ title, detail, done = false, current = false }: { title: string; detail: string; done?: boolean; current?: boolean }) {
  return <li className="relative"><span className={`absolute -left-[21px] top-0.5 grid size-3 place-items-center rounded-full ring-4 ring-panel ${done ? 'bg-emerald-600 text-white' : current ? 'bg-amber-500' : 'border border-muted bg-panel'}`}>{done && <LuCheck size={8}/>}</span><strong className={current ? 'text-amber-700 dark:text-amber-300' : 'text-content'}>{title}</strong><p className="mb-0 mt-1 text-[9px] text-muted">{detail}</p></li>;
}
