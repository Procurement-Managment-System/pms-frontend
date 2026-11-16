import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LuCalendarClock, LuCheck, LuCircleDollarSign, LuShieldCheck, LuTriangleAlert } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord, type RequisitionTracking } from '../api/requisitions/requisitions.ts';

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', currencyDisplay: 'code', maximumFractionDigits: 0 });

function amountOf(record: RequisitionRecord): number | null {
  if (record.estimated_total != null && Number.isFinite(Number(record.estimated_total))) return Number(record.estimated_total);
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const total = record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
  return Number.isFinite(total) ? total : null;
}

function dateOf(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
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
  const [resolution, setResolution] = useState('supplement');
  const [reason, setReason] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionMessage, setDecisionMessage] = useState('');
  const [decisionError, setDecisionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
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
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  const exportCsv = useCallback(() => {
    const rows = [
      ['Request', 'Title', 'Department', 'Requested (UGX)', 'Available (UGX)', 'Shortfall (UGX)', 'Status'],
      ...records.map((record) => {
        const departmentBudget = budgets.find((item) => item.department.id === record.department)?.available ?? record.department_budget?.available ?? '';
        const requestedAmount = amountOf(record) ?? '';
        const shortfallAmount = requestedAmount === '' || departmentBudget === '' ? '' : Math.max(0, Number(requestedAmount) - Number(departmentBudget));
        return [`REQ-${String(record.id).padStart(4, '0')}`, record.title, record.department_name || '', requestedAmount, departmentBudget, shortfallAmount, record.status_display || record.status];
      }),
    ].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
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

  async function decide(action: 'approve' | 'return' | 'reject') {
    if (!selected) return;
    const note = decisionReason.trim();
    if (action !== 'approve' && !note) {
      setDecisionError('Enter a reason before returning or rejecting this request.');
      return;
    }
    setDecisionBusy(true);
    setDecisionError('');
    setDecisionMessage('');
    try {
      const updated = action === 'approve'
        ? await requisitionsApi.approve(selected.id)
        : action === 'return'
          ? await requisitionsApi.returnForRevision(selected.id, note)
          : await requisitionsApi.reject(selected.id, note);
      setRecords((current) => current.map((record) => record.id === updated.id ? updated : record));
      setDecisionReason('');
      setDecisionMessage(action === 'approve' ? 'Request approved.' : action === 'return' ? 'Request returned to its requester.' : 'Request rejected.');
      setRevision((value) => value + 1);
    } catch (cause) {
      setDecisionError(cause instanceof Error ? cause.message : 'The request decision could not be saved.');
    } finally {
      setDecisionBusy(false);
    }
  }

  return <DashboardPageLayout eyebrow="Budget Holder / Budget / Exceptional Budget" title="Budget Exception Handling" description="Review live requests and budget balances. Exception submission and supplementary funding are not provided by the available Budget Holder APIs." className="budget-holder-exception-page">
    {error && <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">{error}</div>}

    <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-request-select">
      <label id="exception-request-select" className="grid gap-2 text-xs font-semibold">Request from your review queue
        <select className="rounded-md border border-line bg-surface px-3 py-2.5 text-xs text-content" value={selectedId ?? ''} onChange={(event) => setSelectedId(event.target.value ? Number(event.target.value) : null)} disabled={loading || records.length === 0}>
          {records.length === 0 && <option value="">{loading ? 'Loading review queue…' : 'No requests available'}</option>}
          {records.map((record) => <option key={record.id} value={record.id}>REQ-{String(record.id).padStart(4, '0')} · {record.title} · {record.status_display || record.status}</option>)}
        </select>
      </label>
    </section>

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SummaryCard label="Requested Amount" value={money.format(requested ?? 0)} note={selected ? `REQ-${String(selected.id).padStart(4, '0')}` : 'Select a request'} icon={<LuCircleDollarSign size={17}/>} />
      <SummaryCard label="Available Balance" value={money.format(Number(available ?? 0))} note={budget?.department.name ?? selected?.department_name ?? 'Department budget unavailable'} icon={<LuShieldCheck size={17}/>} />
      <SummaryCard label="Budget Shortfall" value={money.format(shortfall ?? 0)} note={shortfall == null ? 'Request total or balance unavailable' : 'Compared with department available balance'} icon={<LuTriangleAlert size={17}/>} warning={shortfall != null && shortfall > 0} />
      <SummaryCard label="Request Status" value={selected?.status_display || selected?.status || (loading ? 'Loading' : '—')} note={tracking?.current_level_name || 'Current approval stage unavailable'} icon={<LuCalendarClock size={17}/>} />
    </div>

    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,.8fr)]">
      <div className="grid gap-3">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-budget-details">
          <div className="mb-4"><h2 id="exception-budget-details" className="m-0 text-sm font-bold">Request and Budget Details</h2><p className="mb-0 mt-1 text-[10px] text-muted">Loaded from the Budget Holder review and department budget endpoints.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Detail label="Request reference" value={selected ? `REQ-${String(selected.id).padStart(4, '0')}` : '—'} />
            <Detail label="Request title" value={selected?.title || '—'} />
            <Detail label="Department" value={budget?.department.name ?? selected?.department_name ?? '—'} />
            <Detail label="Requested by" value={selected?.requester_name || (selected ? `User ${selected.requester}` : '—')} />
            <Detail label="Request cost centre" value={selected?.cost_centre || '—'} />
            <Detail label="Financial year" value={yearLabel} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
            ['Allocated', money.format(budget?.allocation ?? 0)],
            ['Committed', money.format(budget?.committed ?? 0)],
            ['Available', money.format(Number(available ?? 0))],
            ['After request', money.format(Number(available ?? 0) - (requested ?? 0))],
          ].map(([label, value]) => <div key={label} className="rounded-lg bg-surface p-3"><span className="block text-[9px] text-muted">{label}</span><strong className="mt-1 block text-[10px]">{value}</strong></div>)}</div>
          {codeRows.length > 0 && <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-[10px]"><thead><tr className="border-b border-line text-muted"><th className="py-2">Assigned budget code</th><th>Cost centre</th><th>Allocation</th></tr></thead><tbody>{codeRows.map((row) => <tr key={row.id} className="border-b border-line"><td className="py-2 font-semibold">{row.code}</td><td>{row.name}</td><td>{money.format(row.allocated)}</td></tr>)}</tbody></table></div>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="resolution-options">
          <div className="mb-3"><h2 id="resolution-options" className="m-0 text-sm font-bold">Proposed Resolution</h2><p className="mb-0 mt-1 text-[10px] text-muted">This selection and reason stay in this page; no matching Budget Holder submission endpoint is available.</p></div>
          <label className="grid gap-1.5 text-[10px] font-semibold text-muted"><span>Proposed action</span><select className="rounded-md border border-line bg-surface px-3 py-2.5 text-xs text-content" value={resolution} onChange={(event) => setResolution(event.target.value)}><option value="reallocate">Reallocate budget (proposal only)</option><option value="adjust">Adjust request (proposal only)</option><option value="supplement">Request supplementary funds (not API supported)</option></select></label>
          <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-muted"><span>Reason / notes (not submitted)</span><textarea className="min-h-20 resize-y rounded-md border border-line bg-surface p-3 text-xs font-normal text-content" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Add notes for your own reference."/><small className="text-right font-normal">{reason.length} / 1000</small></label>
          <p role="status" className="mb-0 mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-[10px] text-amber-900">The backend exception authorization endpoint is restricted to Finance/admin users. Budget Holders can use the existing review decision endpoints when a request is at their approval stage.</p>
          {decisionMessage && <p role="status" className="mt-3 text-xs text-emerald-700">{decisionMessage}</p>}
          {decisionError && <p role="alert" className="mt-3 text-xs text-rose-700">{decisionError}</p>}
          {selected?.status === 'SUBMITTED' && selected.can_review && <div className="mt-3 border-t border-line pt-3">
            <h3 className="m-0 text-xs font-bold">Available review decision</h3>
            <label className="mt-2 grid gap-1.5 text-[10px] font-semibold text-muted"><span>Reason for return or rejection</span><textarea className="min-h-16 resize-y rounded-md border border-line bg-surface p-3 text-xs font-normal text-content" value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} maxLength={1000} placeholder="Required for return or rejection." /></label>
            <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" disabled={decisionBusy} onClick={() => void decide('return')} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold disabled:opacity-50">Return</button><button type="button" disabled={decisionBusy} onClick={() => void decide('reject')} className="rounded-md border border-line px-3 py-2 text-[10px] font-semibold disabled:opacity-50">Reject</button><button type="button" disabled={decisionBusy || selected.can_approve === false} onClick={() => void decide('approve')} className="rounded-md bg-accent px-3 py-2 text-[10px] font-semibold text-white disabled:opacity-50">Approve</button></div>
          </div>}
        </section>
      </div>

      <aside className="grid gap-3">
        <section className="rounded-xl border border-line bg-panel p-4" aria-labelledby="exception-timeline"><h2 id="exception-timeline" className="m-0 text-sm font-bold">Request Timeline</h2><p className="mb-4 mt-1 text-[10px] text-muted">Loaded from the request tracking endpoint.</p>
          {trackingError && <p role="alert" className="text-xs text-amber-800">{trackingError}</p>}
          {trackingLoading && <p className="text-xs text-muted">Loading timeline…</p>}
          {!trackingLoading && tracking && <ol className="grid gap-4 border-l border-line pl-4 text-[10px]">
            <TimelineItem title="Request submitted" detail={dateOf(tracking.submitted_at)} done={Boolean(tracking.submitted_at)} />
            {reviews.map((review) => <TimelineItem key={review.id} title={`${review.level_name || 'Approval'} · ${review.decision_display}`} detail={`${review.reviewer_name || 'Reviewer'} · ${dateOf(review.created_at)}${review.comment ? ` · ${review.comment}` : ''}`} done={review.decision === 'approved'} current={review.decision === 'rejected'} />)}
            <TimelineItem title={tracking.current_level_name || tracking.status_display} detail={`Current request status: ${tracking.status_display}`} current={!['APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED'].includes(tracking.status)} />
          </ol>}
          {!trackingLoading && !tracking && !trackingError && <p className="text-xs text-muted">Select a request to view its timeline.</p>}
        </section>
        <section className="rounded-xl border border-line bg-panel p-4"><h2 className="m-0 text-sm font-bold">Available Actions</h2><dl className="mt-3 grid gap-3 text-[10px]"><Detail label="Current stage" value={tracking?.current_level_name || selected?.current_level_name || '—'} /><Detail label="Workflow route" value={tracking?.workflow_route_name || selected?.workflow_route_name || '—'} /><Detail label="Next step" value={selected?.can_review ? 'Use the review queue to approve, return, or reject if permitted.' : 'No Budget Holder decision is currently available.'} /></dl><p className="mb-0 mt-3 border-t border-line pt-3 text-[10px] text-muted">Budget balances and request tracking are read from available APIs. Attachments, draft saving, escalation requests, and supplementary budget submissions have no matching Budget Holder endpoint.</p></section>
      </aside>
    </div>
  </DashboardPageLayout>;
}

function SummaryCard({ label, value, note, icon, warning = false }: { label: string; value: string; note: string; icon: ReactNode; warning?: boolean }) {
  return <article className="rounded-xl border border-line bg-panel p-3"><div className="flex items-start justify-between gap-2"><div><p className="m-0 text-[10px] font-bold uppercase tracking-wide text-muted">{label}</p><strong className={`mt-1 block text-[clamp(18px,1.8vw,25px)] font-bold leading-tight ${warning ? 'text-amber-700 dark:text-amber-300' : 'text-content'}`}>{value}</strong><small className="mt-1 block text-[10px] text-muted">{note}</small></div><span className={`rounded-md p-2 ${warning ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200' : 'bg-surface text-accent'}`}>{icon}</span></div></article>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</dt><dd className="mb-0 mt-1 text-[10px] font-medium text-content">{value}</dd></div>;
}

function TimelineItem({ title, detail, done = false, current = false }: { title: string; detail: string; done?: boolean; current?: boolean }) {
  return <li className="relative"><span className={`absolute -left-[21px] top-0.5 grid size-3 place-items-center rounded-full ring-4 ring-panel ${done ? 'bg-emerald-600 text-white' : current ? 'bg-amber-500' : 'border border-muted bg-panel'}`}>{done && <LuCheck size={8}/>}</span><strong className={current ? 'text-amber-700 dark:text-amber-300' : 'text-content'}>{title}</strong><p className="mb-0 mt-1 text-[9px] text-muted">{detail}</p></li>;
}
