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
  committed: number | null;
  utilization: number | null;
};

type ApprovalActivityFilter = 'All' | 'Pending' | 'Approved' | 'Rejected';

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
  return snapshots.flatMap((snapshot) => (snapshot.costCenters ?? []).map((center) => ({
      key: `${snapshot.department.id}-${center.id}`,
      code: center.code,
      name: center.name,
      department: snapshot.department.name,
      allocated: center.allocated,
      committed: null,
      utilization: null,
    })));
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
      const reviewTask = requisitionsApi.listReview('', 100, controller.signal).then((value) => {
        if (!controller.signal.aborted) setRecords(value);
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          setError(reason instanceof Error ? reason.message : 'Approval overview could not be loaded.');
        }
      });
      const budgetTask = budgetsApi.getAssignedDepartmentBudgets(controller.signal).then((value) => {
        if (!controller.signal.aborted) {
          setBudgets(value);
          if (!value.length) setBudgetError('No active cost centres are assigned to your account.');
        }
      }).catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setBudgets([]);
          setBudgetError(reason instanceof Error ? reason.message : 'Budget overview could not be loaded.');
        }
      });
      await Promise.all([reviewTask, budgetTask]);
    })().finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (['/api/requisitions/', '/api/requisitions/review/', '/api/cost-centers/', '/api/requisitions/budget/'].some((prefix) => path.startsWith(prefix))) {
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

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
  const activityRecords = records.filter((record) => {
    if (activityFilter === 'Pending') return pending.some((item) => item.id === record.id);
    if (activityFilter === 'Approved') return record.status === 'APPROVED';
    if (activityFilter === 'Rejected') return record.status === 'REJECTED';
    return true;
  });
  const allocated = budgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const committed = budgets.reduce((sum, budget) => sum + budget.committed, 0);
  const spent = budgets.reduce((sum, budget) => sum + (budget.spent ?? 0), 0);
  const utilizationValues = budgets.map((budget) => budget.utilizationPercent).filter((value): value is number => value != null);
  const utilization = allocated > 0 && utilizationValues.length === budgets.length && budgets.length > 0
    ? Math.round((budgets.reduce((sum, budget) => sum + (budget.utilizationPercent ?? 0) * (budget.allocation ?? 0), 0) / allocated))
    : null;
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
        <article className="bh-stat"><span>Available Budget</span><strong>{budgets.length && budgets.every((budget) => budget.available != null) ? money(budgets.reduce((sum, budget) => sum + (budget.available ?? 0), 0)) : '—'}</strong><small>{budgets.length ? `Allocated ${money(allocated)}` : 'No budget data returned'}</small></article>
        <article className="bh-stat"><span>Purchase Orders</span><strong>—</strong><small>Not exposed by the available Budget Holder APIs</small></article>
      </section>

      <section className="bh-card">
        <div className="bh-card-heading"><div><h2>Budget Utilization</h2><p>Current allocations and commitments returned for your assigned departments.</p></div><button type="button" className="bh-text-link" onClick={onOpenBudgets}>See budgets <LuArrowRight size={11} /></button></div>
        <div className="bh-budget-top">
          <div className="bh-donut-block"><strong>Budget Utilization</strong><div className="bh-donut" aria-label={utilization == null ? 'Budget utilization unavailable' : `${utilization} percent budget utilization`}><div><b>{utilization == null ? '—' : `${utilization}%`}</b><small>Utilized</small></div></div></div>
          <div className="bh-legend"><span><i className="bh-dot approved" /> Committed</span><span><i className="bh-dot pending" /> Pending approvals</span><span><i className="bh-dot rejected" /> Spent</span><small>{codeRows.length} cost centres</small></div>
          <div className="bh-budget-metric"><span>Pending Value</span><b>{pendingValue == null ? '—' : money(pendingValue)}</b><small>{pending.length} awaiting your review</small><button type="button" onClick={onOpenApprovals}>Review queue <LuArrowRight size={10} /></button></div>
          <div className="bh-budget-metric"><span>Committed</span><b>{budgets.length ? money(committed) : '—'}</b><small>Across assigned budgets</small></div>
          <div className="bh-budget-metric"><span>Spent</span><b>{budgets.length && budgets.every((budget) => budget.spent != null) ? money(spent) : '—'}</b><small>Recorded expenditure</small></div>
          <div className="bh-budget-metric"><span>Allocated</span><b>{allocated ? money(allocated) : '—'}</b><small>Approved department allocation</small></div>
          <div className="bh-authority"><span>Budget Assignment</span><small><LuCheck /> {budgets.length ? `${budgets.length} assigned department${budgets.length === 1 ? '' : 's'}` : 'Waiting for budget data'}</small><small><LuCheck /> {codeRows.length} cost centres returned</small><small className="warning"><LuTriangleAlert /> Approval limits are not included in these overview responses</small></div>
        </div>
        <div className="bh-budget-table-heading"><strong>Budget Codes</strong><span>Current financial year</span></div>
        <div className="bh-table-scroll"><table className="bh-table"><thead><tr><th>Budget Code</th><th>Department / Cost Centre</th><th>Committed Value</th><th>Commitment Utilization</th><th>Budget Status</th></tr></thead><tbody>
          {codeRows.map((row) => <tr key={row.key}><td><b>{row.code}</b></td><td>{row.department} · {row.name}</td><td>{row.committed == null ? '—' : money(row.committed)}</td><td>{row.utilization == null ? '—' : <><span className="bh-progress"><i style={{ width: `${row.utilization}%` }} /></span><b className="bh-percent">{row.utilization}%</b></>}</td><td><span className="bh-state">Allocation only</span></td></tr>)}
          {!loading && codeRows.length === 0 && <tr><td colSpan={5}>{budgetError || 'No budget codes were returned for the assigned departments.'}</td></tr>}
        </tbody></table></div>
      </section>

      <section className="bh-card" id="budget-holder-approval-activity">
        <div className="bh-card-heading"><div><h2>Approval Activity</h2><p>Requests returned by the Budget Holder review endpoint.</p></div><button type="button" className="bh-text-link" onClick={onOpenApprovals}>View all approvals <LuArrowRight size={11} /></button></div>
        <div className="bh-activity-stats" role="tablist" aria-label="Filter approval activity">
          <button type="button" role="tab" aria-selected={activityFilter === 'Pending'} className={activityFilter === 'Pending' ? 'selected' : ''} onClick={() => setActivityFilter('Pending')}>Pending ({pending.length})</button>
          <button type="button" role="tab" aria-selected={activityFilter === 'Approved'} className={activityFilter === 'Approved' ? 'selected' : ''} onClick={() => setActivityFilter('Approved')}>Approved ({approved})</button>
          <button type="button" role="tab" aria-selected={activityFilter === 'Rejected'} className={activityFilter === 'Rejected' ? 'selected' : ''} onClick={() => setActivityFilter('Rejected')}>Rejected ({rejected})</button>
          <button type="button" role="tab" aria-selected={activityFilter === 'All'} className={activityFilter === 'All' ? 'selected' : ''} onClick={() => setActivityFilter('All')}>All ({records.length})</button>
        </div>
        <div className="bh-table-scroll"><table className="bh-table bh-approval-table"><thead><tr><th>Request</th><th>Department</th><th>Amount</th><th>Status</th><th>Submitted</th><th>Requester</th><th /></tr></thead><tbody>
          {recentRecords.map((record) => <tr key={record.id}><td><b>REQ-{String(record.id).padStart(4, '0')}</b><small>{record.title}</small></td><td>{record.department_name || (record.department ? `Department ${record.department}` : '—')}</td><td>{requestAmount(record) == null ? '—' : money(requestAmount(record)!)}</td><td><span className={record.can_review ? 'bh-pill pending' : 'bh-pill approved'}>{record.status_display || record.status}</span></td><td>{displayDate(record.submitted_at || record.updated_at)}</td><td>{record.requester_name || `User ${record.requester}`}</td><td>{record.can_review ? <button className="bh-review" type="button" onClick={onOpenApprovals}>Review</button> : <LuCheck className="bh-approved-check" size={12} aria-label="Previously reviewed" />}</td></tr>)}
          {!loading && recentRecords.length === 0 && <tr><td colSpan={7}>{activityFilter === 'All' ? 'No review records are available.' : `No ${activityFilter.toLowerCase()} requests are available.`}</td></tr>}
        </tbody></table></div>
      </section>

      <section className="bh-card bh-trends-card">
        <div className="bh-card-heading"><div><h2>Spending Trends</h2><p>Monthly spending history is not returned by the available Budget Holder overview endpoints.</p></div><button type="button" className="bh-text-link" onClick={onOpenBudgets}>View current budget <LuChevronDown size={10} /></button></div>
        <p className="py-4 text-sm text-muted">The budget API returns current-year totals and cost-centre allocations. It does not provide a monthly trend series.</p>
      </section>
    </div>
  );
}
