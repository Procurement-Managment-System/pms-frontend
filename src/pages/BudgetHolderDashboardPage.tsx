import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { LuArrowRight, LuCheck, LuClipboardList, LuRefreshCw, LuSearch, LuSlidersHorizontal, LuWallet } from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/budget-holder/dashboard.css';

type DashboardProps = {
  onOpenApprovals: () => void;
  onOpenBudgets: (tab: 'Allocated Budget' | 'Committed Budget') => void;
  onOpenRequests: () => void;
  onOpenRequest: (id: number) => void;
};

type RequestFilter = 'All' | 'Open' | 'Pending' | 'Approved' | 'Rejected';

const money = (value: number | null) => value == null ? '—' : `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;
const numeric = (value: number | string | null | undefined) => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function requestAmount(record: RequisitionRecord) {
  const estimated = numeric(record.estimated_total);
  if (estimated != null) return money(estimated);
  if (!record.items.length || record.items.some((item) => numeric(item.unit_price) == null)) return '—';
  return money(record.items.reduce((sum, item) => sum + (numeric(item.unit_price) ?? 0) * item.quantity, 0));
}

function dateLabel(value: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function totalIfComplete(values: Array<number | null | undefined>) {
  if (!values.length || values.some((value) => value == null || !Number.isFinite(value))) return null;
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

function OverviewStat({ label, value, icon, tone, onClick }: { label: string; value: string; icon: ReactNode; tone: string; onClick?: () => void }) {
  const content = <><div className="bho-stat-top"><span>{label}</span><i className={tone}>{icon}</i></div><strong data-compact={value.length > 12}>{value}</strong></>;
  return <article className="bho-stat">{onClick ? <button type="button" onClick={onClick} aria-label={`${label}: ${value}`}>{content}</button> : content}</article>;
}

export function BudgetHolderDashboardPage({ onOpenApprovals, onOpenBudgets, onOpenRequests, onOpenRequest }: DashboardProps) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [budgets, setBudgets] = useState<DepartmentBudgetSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestsError, setRequestsError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [requestFilter, setRequestFilter] = useState<RequestFilter>('All');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setRequestsLoading(true);
    setError('');
    setRequestsError('');
    const budgetTask = budgetsApi.getAssignedDepartmentBudgets(controller.signal).then((value) => {
      if (!controller.signal.aborted) setBudgets(value);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setBudgets([]); setError(reason instanceof Error ? reason.message : 'Budget data could not be loaded.'); }
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    const requestTask = requisitionsApi.listReview('', 100, controller.signal).then((value) => {
      if (!controller.signal.aborted) setRecords(value);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setRecords([]); setRequestsError(reason instanceof Error ? reason.message : 'Request activity could not be loaded.'); }
    }).finally(() => { if (!controller.signal.aborted) setRequestsLoading(false); });
    void Promise.all([budgetTask, requestTask]);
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

  const pending = records.filter((record) => record.status === 'SUBMITTED' && record.can_review);
  const approved = records.filter((record) => record.status === 'APPROVED').length;
  const rejected = records.filter((record) => record.status === 'REJECTED').length;
  const returned = records.filter((record) => record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION').length;
  const pendingStatus = pending.length + returned;
  const statusTotal = pendingStatus + approved + rejected;
  const approvedPercent = statusTotal ? Math.round((approved / statusTotal) * 100) : 0;
  const openRequests = records.filter((record) => !['DRAFT', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status)).length;

  const allocated = totalIfComplete(budgets.map((budget) => budget.allocation));
  const committed = totalIfComplete(budgets.map((budget) => budget.committed));
  const spent = totalIfComplete(budgets.map((budget) => budget.spent));
  const remaining = totalIfComplete(budgets.map((budget) => budget.available));
  const utilization = allocated != null && allocated > 0 && spent != null && committed != null
    ? Math.min(100, Math.round(((spent + committed) / allocated) * 100))
    : allocated != null && allocated > 0 && budgets.every((budget) => budget.utilizationPercent != null)
      ? Math.round(budgets.reduce((sum, budget) => sum + (budget.utilizationPercent ?? 0) * (budget.allocation ?? 0), 0) / allocated)
      : null;

  const departmentChart = [...budgets].sort((a, b) => (b.allocation ?? 0) - (a.allocation ?? 0)).slice(0, 3);
  const maxAllocation = Math.max(25_000_000, ...departmentChart.map((budget) => budget.allocation ?? 0));
  const axisMaximum = Math.ceil(maxAllocation / 25_000_000) * 25_000_000;
  const recentRequests = useMemo(() => records
    .filter((record) => !search.trim() || [record.title, record.requester_name, record.department_name, record.status_display, `REQ-${record.id}`].filter(Boolean).join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .filter((record) => {
      if (requestFilter === 'Open') return !['DRAFT', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(record.status);
      if (requestFilter === 'Pending') return ['SUBMITTED', 'RETURNED', 'RETURNED_FOR_REVISION'].includes(record.status);
      if (requestFilter === 'Approved') return record.status === 'APPROVED';
      if (requestFilter === 'Rejected') return record.status === 'REJECTED';
      return true;
    })
    .sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime())
    .slice(0, 4), [records, search, requestFilter]);

  const statusStyle = statusTotal
    ? { background: `conic-gradient(#ef5262 0 ${rejected / statusTotal * 100}%, #17a34a ${rejected / statusTotal * 100}% ${(rejected + approved) / statusTotal * 100}%, #efb71c ${(rejected + approved) / statusTotal * 100}% 100%)` }
    : { background: 'conic-gradient(var(--line) 0 100%)' };

  return (
    <DashboardPageLayout
      eyebrow="Home / Dashboard"
      title="Budget & requisition workspace"
      description="Review your assigned department budgets and authorized requisition queue."
      className="shared-overview budget-holder-overview"
      controls={
        <>
          <label className="executive-search bho-search"><LuSearch size={15} aria-hidden="true" /><input aria-label="Search anything in requests" placeholder="Search anything" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <button type="button" className="bho-filter-button" aria-expanded={filtersOpen} aria-controls="budget-holder-request-filters" onClick={() => setFiltersOpen((open) => !open)}><LuSlidersHorizontal size={14} aria-hidden="true" /> Filters</button>
          <button type="button" className="bho-refresh" onClick={() => setRevision((value) => value + 1)} disabled={loading || requestsLoading}><LuRefreshCw size={14} className={loading || requestsLoading ? 'animate-spin' : ''} aria-hidden="true" /> Refresh</button>
        </>
      }
    >
      {(error || requestsError) && <div className="bho-error" role="alert"><span>{error || requestsError}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></div>}
      {filtersOpen && <div id="budget-holder-request-filters" className="bho-filter-panel" role="group" aria-label="Filter recent requests">{(['All', 'Open', 'Pending', 'Approved', 'Rejected'] as const).map((filter) => <button key={filter} type="button" aria-pressed={requestFilter === filter} className={requestFilter === filter ? 'selected' : ''} onClick={() => setRequestFilter(filter)}>{filter}</button>)}</div>}
      <section className="overview-metrics bho-stats" aria-label="Budget holder summary">
        <OverviewStat label="Budget allocated" value={loading ? '—' : money(allocated)} icon={<LuWallet size={15} />} tone="bho-blue" onClick={() => onOpenBudgets('Allocated Budget')} />
        <OverviewStat label="Committed budget" value={loading ? '—' : money(committed)} icon={<LuWallet size={15} />} tone="bho-violet" onClick={() => onOpenBudgets('Committed Budget')} />
        <OverviewStat label="Pending approvals" value={requestsLoading || requestsError ? '—' : String(pending.length)} icon={<span>◷</span>} tone="bho-amber" onClick={onOpenApprovals} />
        <OverviewStat label="Open requests" value={requestsLoading || requestsError ? '—' : String(openRequests)} icon={<LuClipboardList size={15} />} tone="bho-green" onClick={onOpenRequests} />
      </section>

      <section className="overview-charts bho-charts" aria-label="Budget and request charts">
        <article className="bho-panel bho-status-panel">
          <div className="bho-panel-heading"><h2>Request status</h2><button type="button" onClick={onOpenRequests}>View all →</button></div>
          <div className="bho-status-donut" style={statusStyle} role="img" aria-label={statusTotal ? `${approvedPercent}% approved` : 'Request status unavailable'}><div><strong>{statusTotal ? `${approvedPercent}%` : '—'}</strong><small>approved</small></div></div>
          <div className="bho-status-row"><span><i className="bho-dot pending" />Pending</span><b>{requestsLoading ? '—' : pendingStatus}</b></div>
          <div className="bho-status-row"><span><i className="bho-dot approved" />Approved</span><b>{requestsLoading ? '—' : approved}</b></div>
          <div className="bho-status-row"><span><i className="bho-dot rejected" />Rejected</span><b>{requestsLoading ? '—' : rejected}</b></div>
        </article>

        <article className="bho-panel bho-department-panel">
          <div className="bho-panel-heading"><div><h2>Budget by department</h2></div><span>TOP {departmentChart.length}</span></div>
          {departmentChart.length ? <div className="bho-column-chart">
            <div className="bho-axis">{[1, 0.75, 0.5, 0.25, 0].map((fraction) => <span key={fraction}>{fraction === 0 ? '0' : `${Math.round(axisMaximum * fraction / 1_000_000)}M`}</span>)}</div>
            <div className="bho-chart-plot">
              {departmentChart.map((budget) => {
                const allocation = budget.allocation ?? 0;
                const barHeight = axisMaximum ? (allocation / axisMaximum) * 100 : 0;
                const spentAmount = budget.spent ?? 0;
                const committedAmount = budget.committed ?? 0;
                const remainingAmount = budget.available ?? Math.max(0, allocation - spentAmount - committedAmount);
                const total = spentAmount + committedAmount + remainingAmount;
                return <div className="bho-bar-column" key={budget.department.id}>
                  <div className="bho-stack" style={{ height: `${barHeight}%` }} role="img" aria-label={`${budget.department.name}: spent ${money(budget.spent ?? null)}, committed ${money(budget.committed)}, remaining ${money(budget.available ?? null)}`}>
                    {total > 0 && <><i className="bho-spent" style={{ height: `${spentAmount / total * 100}%` }} /><i className="bho-committed" style={{ height: `${committedAmount / total * 100}%` }} /><i className="bho-remaining" style={{ height: `${remainingAmount / total * 100}%` }} /></>}
                  </div><small>{budget.department.name}</small>
                </div>;
              })}
            </div>
          </div> : <p className="bho-empty-chart">{loading ? 'Loading department budgets…' : 'Department budget comparisons are unavailable.'}</p>}
          <div className="bho-chart-legend"><span><i className="bho-dot spent" />Spent</span><span><i className="bho-dot committed" />Committed</span><span><i className="bho-dot remaining" />Remaining</span></div>
        </article>

        <article className="bho-panel bho-utilization-panel">
          <div className="bho-panel-heading"><div><h2>Budget utilization</h2></div></div>
          <div className="bho-gauge-wrap">
            <svg className="bho-gauge" viewBox="0 0 200 112" role="img" aria-label={utilization == null ? 'Budget utilization unavailable' : `${utilization}% utilised`}>
              {Array.from({ length: 30 }, (_, index) => {
                const angle = Math.PI - (index / 29) * Math.PI;
                const inner = 77;
                const outer = 93;
                const x1 = 100 + inner * Math.cos(angle);
                const y1 = 100 - inner * Math.sin(angle);
                const x2 = 100 + outer * Math.cos(angle);
                const y2 = 100 - outer * Math.sin(angle);
                return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke={utilization != null && index < Math.round(utilization / 100 * 30) ? '#744cff' : '#e8e0ff'} strokeWidth="4" />;
              })}
            </svg>
            <div className="bho-gauge-value"><strong>{utilization == null ? '—' : `${utilization}%`}</strong><small>Utilised</small></div>
          </div>
          <div className="bho-budget-legend">
            <div><span><i className="bho-dot allocated" />Allocated</span><b>{money(allocated)}</b></div>
            <div><span><i className="bho-dot committed" />Committed</span><b>{money(committed)}</b></div>
            <div><span><i className="bho-dot spent" />Spent</span><b>{money(spent)}</b></div>
            <div><span><i className="bho-dot remaining" />Remaining</span><b>{money(remaining)}</b></div>
          </div>
        </article>
      </section>

      <section className="overview-bottom bho-lower-grid">
        <article className="bho-panel bho-requests-panel">
          <div className="bho-panel-heading"><h2>Recent requests</h2><button type="button" onClick={onOpenRequests}>View all →</button></div>
          <div className="bho-table-scroll"><table className="bho-table"><thead><tr><th>Request</th><th>Department</th><th>Amount</th><th>Status</th><th>Updated</th></tr></thead><tbody>
            {recentRequests.map((record) => <tr key={record.id}><td><button type="button" className="bho-request-link" onClick={() => onOpenRequest(record.id)}><strong>{record.title}</strong><small>REQ-{record.id}</small></button></td><td>{record.department_name || '—'}</td><td>{requestAmount(record)}</td><td><span className={`bho-pill ${record.status === 'APPROVED' ? 'is-approved' : record.status === 'REJECTED' ? 'is-rejected' : 'is-pending'}`}>{record.status_display || record.status}</span></td><td>{dateLabel(record.updated_at || record.created_at)}</td></tr>)}
            {!recentRequests.length && <tr><td colSpan={5} className="bho-empty-row">{requestsLoading ? 'Loading requests…' : requestsError || 'No recent requests are available.'}</td></tr>}
          </tbody></table></div>
        </article>
        <article className="bho-panel bho-tasks-panel">
          <div className="bho-panel-heading"><h2>My tasks</h2><button type="button" onClick={onOpenApprovals}>View all →</button></div>
          {pending.length ? <><button type="button" className="bho-task-summary" onClick={onOpenApprovals}><span className="bho-task-check" /><span><strong>Review {pending.length} pending request{pending.length === 1 ? '' : 's'}</strong><small>In your approval queue</small></span></button>{pending.slice(0, 2).map((record) => <button key={record.id} type="button" className="bho-task-row" onClick={() => onOpenRequest(record.id)}><span className="bho-task-check" /><span><strong>{record.title}</strong><small>{record.department_name || 'Assigned department'} · {requestAmount(record)}</small></span><LuArrowRight size={13} /></button>)}</> : <div className="bho-no-tasks"><span><LuCheck size={16} /></span><div><strong>{requestsLoading ? 'Loading your tasks' : 'You’re all caught up'}</strong><small>{requestsLoading ? 'Checking your approval queue' : 'No requests are waiting for your review.'}</small></div></div>}
        </article>
      </section>
    </DashboardPageLayout>
  );
}
