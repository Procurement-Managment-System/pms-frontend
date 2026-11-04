import { useEffect, useMemo, useState } from 'react';
import { LuArrowRight, LuCheck, LuChevronDown, LuPlus, LuRefreshCw, LuTriangleAlert } from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import '../styles/budget-holder/dashboard.css';

type DashboardProps = {
  onCreateRequest: () => void;
  onOpenApprovals: () => void;
  onOpenBudgets: () => void;
};

type BudgetCodeRow = {
  key: string;
  code: string;
  name: string;
  department: string;
  allocated: number;
  committed: number;
  utilization: number;
};

type ApprovalActivityFilter = 'All' | 'Pending' | 'Approved' | 'Rejected' | 'Escalated';

const money = (value: number) => 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value);

function requestAmount(record: RequisitionRecord): number | null {
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '')) return null;
  const total = record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
  return Number.isFinite(total) ? total : null;
}

function displayDate(value: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function budgetCodeRows(snapshots: DepartmentBudgetSnapshot[]): BudgetCodeRow[] {
  return snapshots.flatMap((snapshot) => (snapshot.costCenters ?? []).map((center) => {
    const normalizedCode = center.code.trim().toLowerCase();
    const normalizedName = center.name.trim().toLowerCase();
    const committed = snapshot.commitments.reduce((sum, item) => {
      const costCentre = item.costCentre.trim().toLowerCase();
      return costCentre === normalizedCode || costCentre === normalizedName
        ? sum + (item.amount ?? 0)
        : sum;
    }, 0);
    const allocated = center.allocated;
    return {
      key: `${snapshot.department.id}-${center.id}`,
      code: center.code,
      name: center.name,
      department: snapshot.department.name,
      allocated,
      committed,
      utilization: allocated > 0 ? Math.min(100, Math.round((committed / allocated) * 100)) : 0,
    };
  }));
}

export function BudgetHolderDashboardPage({ onCreateRequest, onOpenApprovals, onOpenBudgets }: DashboardProps) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [budgets, setBudgets] = useState<DepartmentBudgetSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [revision, setRevision] = useState(0);
  const [activityFilter, setActivityFilter] = useState<ApprovalActivityFilter>('All');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setBudgetError('');
    void (async () => {
      let reviewRecords: RequisitionRecord[] = [];
      let reviewLoaded = false;
      try {
        reviewRecords = await requisitionsApi.listReview('', 100, controller.signal);
        if (controller.signal.aborted) return;
        reviewLoaded = true;
        setRecords(reviewRecords);
      } catch (reason) {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : 'Approval overview could not be loaded.');
        setRecords([]);
      }

      // Department budget requests need the department context from the review
      // endpoint. Avoid a second failing request and duplicate network banner.
      if (!reviewLoaded || controller.signal.aborted) return;

      const departments = new Map<number, string>();
      reviewRecords.forEach((record) => {
        if (record.department != null && record.department_name) departments.set(record.department, record.department_name);
      });

      try {
        const results = departments.size
          ? await Promise.allSettled([...departments.keys()].map((departmentId) =>
              budgetsApi.getDepartmentBudget(controller.signal, undefined, false, departmentId),
            ))
          : await Promise.allSettled([budgetsApi.getDepartmentBudget(controller.signal)]);
        if (controller.signal.aborted) return;
        const loaded = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
        setBudgets(loaded);
        if (!loaded.length) {
          const rejected = results.find((result) => result.status === 'rejected');
          setBudgetError(rejected?.status === 'rejected' && rejected.reason instanceof Error
            ? rejected.reason.message
            : 'No assigned department budget is available.');
        } else if (results.some((result) => result.status === 'rejected')) {
          setBudgetError('Some assigned department budgets could not be loaded.');
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setBudgets([]);
          setBudgetError(reason instanceof Error ? reason.message : 'Budget overview could not be loaded.');
        }
      }
    })().finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

  const pending = useMemo(
    () => records.filter((record) => record.status === 'SUBMITTED' && record.can_review),
    [records],
  );
  const pendingValue = useMemo(() => {
    const amounts = pending.map(requestAmount);
    return amounts.some((amount) => amount == null)
      ? null
      : amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
  }, [pending]);
  const approved = records.filter((record) => record.status === 'APPROVED').length;
  const rejected = records.filter((record) => record.status === 'REJECTED').length;
  const escalatedRecords = records.filter((record) => /ESCALAT/i.test(`${record.status} ${record.status_display ?? ''} ${record.current_level_name ?? ''}`));
  const activityRecords = records.filter((record) => {
    if (activityFilter === 'Pending') return pending.some((item) => item.id === record.id);
    if (activityFilter === 'Approved') return record.status === 'APPROVED';
    if (activityFilter === 'Rejected') return record.status === 'REJECTED';
    if (activityFilter === 'Escalated') return escalatedRecords.some((item) => item.id === record.id);
    return true;
  });
  const allocated = budgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const committed = budgets.reduce((sum, budget) => sum + budget.committed, 0);
  const spent = budgets.reduce((sum, budget) => sum + (budget.spent ?? 0), 0);
  const utilization = allocated > 0 ? Math.min(100, Math.round(((committed + spent) / allocated) * 100)) : null;
  const codeRows = budgetCodeRows(budgets);
  const recentRecords = [...activityRecords].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 4);

  return (
    <div className="budget-holder-dashboard" aria-busy={loading}>
      <div className="bh-heading-row">
        <div><p className="bh-breadcrumb">Budget Holder / Overview</p><h1>Overview</h1><p className="bh-description">Your assigned budgets and review queue at a glance.</p></div>
        <div className="flex gap-2">
          <button type="button" className="bh-text-link" onClick={() => setRevision((value) => value + 1)} disabled={loading}><LuRefreshCw size={12} /> Refresh</button>
          <button type="button" className="bh-new-request" onClick={onCreateRequest}><LuPlus size={13} /> New Request</button>
        </div>
      </div>

      {error && <div className="bh-card bh-api-error" role="alert"><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}
      {budgetError && budgetError !== error && <div className="bh-card bh-api-error" role="status"><span>{budgetError}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}

      <section className="bh-stat-grid" aria-label="Budget holder summary">
        <article className="bh-stat"><span>Pending Approvals</span><strong>{loading ? '—' : pending.length}</strong><small className="bh-amber">{pendingValue == null ? 'Request value unavailable' : `${money(pendingValue)} waiting`}</small></article>
        <article className="bh-stat"><span>Approved Requests</span><strong>{loading ? '—' : approved}</strong><small className="bh-green">Visible in your assigned review history</small></article>
        <article className="bh-stat"><span>Budget Used</span><strong>{budgets.length ? money(committed + spent) : '—'}</strong><small>{allocated > 0 ? `${utilization}% of ${money(allocated)} allocated` : 'No allocation returned'}</small></article>
        <article className="bh-stat"><span>Purchase Orders</span><strong>—</strong><small>Not exposed by the available Budget Holder APIs</small></article>
      </section>

      <section className="bh-card">
        <div className="bh-card-heading"><div><h2>Budget Utilization</h2><p>Current allocations and commitments returned for your assigned departments.</p></div><button type="button" className="bh-text-link" onClick={onOpenBudgets}>See budgets <LuArrowRight size={11} /></button></div>
        <div className="bh-budget-top">
          <div className="bh-donut-block"><strong>Budget Utilization</strong><div className="bh-donut" aria-label={utilization == null ? 'Budget utilization unavailable' : `${utilization} percent budget utilization`}><div><b>{utilization == null ? '—' : `${utilization}%`}</b><small>Utilized</small></div></div></div>
          <div className="bh-legend"><span><i className="bh-dot approved" /> Committed</span><span><i className="bh-dot pending" /> Pending approvals</span><span><i className="bh-dot rejected" /> Spent</span><small>{codeRows.length} cost centres</small></div>
          <div className="bh-budget-metric"><span>Pending Value</span><b>{pendingValue == null ? '—' : money(pendingValue)}</b><small>{pending.length} awaiting your review</small><button type="button" onClick={onOpenApprovals}>Review queue <LuArrowRight size={10} /></button></div>
          <div className="bh-budget-metric"><span>Committed</span><b>{budgets.length ? money(committed) : '—'}</b><small>Across assigned budgets</small></div>
          <div className="bh-authority"><span>Budget Assignment</span><small><LuCheck /> {budgets.length ? `${budgets.length} assigned department${budgets.length === 1 ? '' : 's'}` : 'Waiting for budget data'}</small><small><LuCheck /> {codeRows.length} cost centres returned</small><small className="warning"><LuTriangleAlert /> Approval limits are not included in these overview responses</small></div>
        </div>
        <div className="bh-budget-table-heading"><strong>Budget Codes</strong><span>Current financial year</span></div>
        <div className="bh-table-scroll"><table className="bh-table"><thead><tr><th>Budget Code</th><th>Department / Cost Centre</th><th>Committed Value</th><th>Commitment Utilization</th><th>Budget Status</th></tr></thead><tbody>
          {codeRows.map((row) => <tr key={row.key}><td><b>{row.code}</b></td><td>{row.department} · {row.name}</td><td>{money(row.committed)}</td><td><span className="bh-progress"><i style={{ width: `${row.utilization}%` }} /></span><b className="bh-percent">{row.utilization}%</b></td><td><span className={row.utilization >= 90 ? 'bh-state warning' : 'bh-state healthy'}>{row.utilization >= 90 ? 'Near limit' : 'Available'}</span></td></tr>)}
          {!loading && codeRows.length === 0 && <tr><td colSpan={5}>{budgetError || 'No budget codes were returned for the assigned departments.'}</td></tr>}
        </tbody></table></div>
      </section>

      <section className="bh-card" id="budget-holder-approval-activity">
        <div className="bh-card-heading"><div><h2>Approval Activity</h2><p>Requests returned by the Budget Holder review endpoint.</p></div><button type="button" className="bh-text-link" onClick={onOpenApprovals}>View all approvals <LuArrowRight size={11} /></button></div>
        <div className="bh-activity-stats" role="group" aria-label="Filter approval activity">
          <button type="button" aria-pressed={activityFilter === 'Pending'} className={activityFilter === 'Pending' ? 'selected' : ''} onClick={() => setActivityFilter(activityFilter === 'Pending' ? 'All' : 'Pending')}><span>Pending</span><b>{pending.length}</b><small>awaiting your action</small></button>
          <button type="button" aria-pressed={activityFilter === 'Approved'} className={activityFilter === 'Approved' ? 'selected' : ''} onClick={() => setActivityFilter(activityFilter === 'Approved' ? 'All' : 'Approved')}><span>Approved</span><b>{approved}</b><small>in visible review history</small></button>
          <button type="button" aria-pressed={activityFilter === 'Rejected'} className={activityFilter === 'Rejected' ? 'selected' : ''} onClick={() => setActivityFilter(activityFilter === 'Rejected' ? 'All' : 'Rejected')}><span>Rejected</span><b>{rejected}</b><small>in visible review history</small></button>
          <button type="button" aria-pressed={activityFilter === 'Escalated'} className={activityFilter === 'Escalated' ? 'selected' : ''} onClick={() => setActivityFilter(activityFilter === 'Escalated' ? 'All' : 'Escalated')}><span>Escalated</span><b>{escalatedRecords.length}</b><small>in visible review history</small></button>
        </div>
        <div className="bh-table-scroll"><table className="bh-table bh-approval-table"><thead><tr><th>Request</th><th>Amount</th><th>Status</th><th>Updated</th><th>Requester</th><th /></tr></thead><tbody>
          {recentRecords.map((record) => <tr key={record.id}><td><b>REQ-{String(record.id).padStart(4, '0')}</b><small>{record.title}</small></td><td>{requestAmount(record) == null ? '—' : money(requestAmount(record)!)}</td><td><span className={record.can_review ? 'bh-pill pending' : 'bh-pill approved'}>{record.status_display || record.status}</span></td><td>{displayDate(record.updated_at)}</td><td>{record.requester_name || `User ${record.requester}`}</td><td>{record.can_review ? <button className="bh-review" type="button" onClick={onOpenApprovals}>Review</button> : <LuCheck className="bh-approved-check" size={12} aria-label="Previously reviewed" />}</td></tr>)}
          {!loading && recentRecords.length === 0 && <tr><td colSpan={6}>{activityFilter === 'All' ? 'No review records are available.' : `No ${activityFilter.toLowerCase()} requests are available.`}</td></tr>}
        </tbody></table></div>
      </section>

      <section className="bh-card bh-trends-card">
        <div className="bh-card-heading"><div><h2>Spending Trends</h2><p>Monthly spending history is not returned by the available Budget Holder overview endpoints.</p></div><button type="button" className="bh-text-link" onClick={onOpenBudgets}>View current budget <LuChevronDown size={10} /></button></div>
        <p className="py-4 text-sm text-muted">The budget API returns current-year totals and cost-centre allocations. It does not provide a monthly trend series.</p>
      </section>
    </div>
  );
}
