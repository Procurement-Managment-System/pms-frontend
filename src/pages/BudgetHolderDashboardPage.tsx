import { useEffect, useMemo, useState } from 'react';
import {
  LuArrowRight,
  LuCheck,
  LuClock3,
  LuClipboardList,
  LuRefreshCw,
  LuSearch,
  LuSlidersHorizontal,
  LuWallet,
} from 'react-icons/lu';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import '../styles/budget-holder/dashboard.css';

type DashboardProps = {
  onOpenApprovals: () => void;
  onOpenBudgets: (tab: 'Allocated Budget' | 'Committed Budget') => void;
  onOpenRequests: () => void;
  onOpenRequest: (id: number) => void;
};

type RequestFilter = 'All' | 'Open' | 'Pending' | 'Approved' | 'Rejected';

const money = (value: number | null) =>
  value == null
    ? '—'
    : `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;
const numeric = (value: number | string | null | undefined) => {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function requestAmount(record: RequisitionRecord) {
  const estimated = numeric(record.estimated_total);
  if (estimated != null) return money(estimated);
  if (!record.items.length || record.items.some((item) => numeric(item.unit_price) == null))
    return '—';
  return money(
    record.items.reduce((sum, item) => sum + (numeric(item.unit_price) ?? 0) * item.quantity, 0),
  );
}

function dateLabel(value: string) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
        date,
      );
}

function totalIfComplete(values: Array<number | null | undefined>) {
  if (!values.length || values.some((value) => value == null || !Number.isFinite(value)))
    return null;
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

export function BudgetHolderDashboardPage({
  onOpenApprovals,
  onOpenBudgets,
  onOpenRequests,
  onOpenRequest,
}: DashboardProps) {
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
    const budgetTask = budgetsApi
      .getAssignedDepartmentBudgets(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setBudgets(value);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setBudgets([]);
          setError(reason instanceof Error ? reason.message : 'Budget data could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    const requestTask = requisitionsApi
      .listReview('', 100, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setRecords(value);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRecords([]);
          setRequestsError(
            reason instanceof Error ? reason.message : 'Request activity could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRequestsLoading(false);
      });
    void Promise.all([budgetTask, requestTask]);
    return () => controller.abort();
  }, [revision]);

  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (
        [
          '/api/requisitions/',
          '/api/requisitions/review/',
          '/api/cost-centers/',
          '/api/requisitions/budget/',
        ].some((prefix) => path.startsWith(prefix))
      ) {
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const pending = records.filter((record) => record.status === 'SUBMITTED' && record.can_review);
  const approved = records.filter((record) => record.status === 'APPROVED').length;
  const rejected = records.filter((record) => record.status === 'REJECTED').length;
  const returned = records.filter(
    (record) => record.status === 'RETURNED' || record.status === 'RETURNED_FOR_REVISION',
  ).length;
  const pendingStatus = pending.length + returned;
  const statusTotal = pendingStatus + approved + rejected;
  const approvedPercent = statusTotal ? Math.round((approved / statusTotal) * 100) : 0;
  const openRequests = records.filter(
    (record) =>
      !['DRAFT', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(
        record.status,
      ),
  ).length;

  const allocated = totalIfComplete(budgets.map((budget) => budget.allocation));
  const committed = totalIfComplete(budgets.map((budget) => budget.committed));
  const spent = totalIfComplete(budgets.map((budget) => budget.spent));
  const remaining = totalIfComplete(budgets.map((budget) => budget.available));
  const utilization =
    allocated != null && allocated > 0 && spent != null && committed != null
      ? Math.min(100, Math.round(((spent + committed) / allocated) * 100))
      : allocated != null &&
          allocated > 0 &&
          budgets.every((budget) => budget.utilizationPercent != null)
        ? Math.round(
            budgets.reduce(
              (sum, budget) => sum + (budget.utilizationPercent ?? 0) * (budget.allocation ?? 0),
              0,
            ) / allocated,
          )
        : null;

  const departmentChart = [...budgets]
    .filter(
      (budget) =>
        budget.allocation != null && budget.allocation > 0 &&
        budget.spent != null && budget.available != null,
    )
    .sort((a, b) => (b.spent ?? 0) - (a.spent ?? 0))
    .slice(0, 3);
  const stackedBudgetTotal = (budget: DepartmentBudgetSnapshot) =>
    Math.max(0, budget.spent ?? 0) + Math.max(0, budget.committed) + Math.max(0, budget.available ?? 0);
  const maxStackedBudget = Math.max(
    25_000_000,
    ...departmentChart.map(stackedBudgetTotal),
  );
  const axisMaximum = Math.ceil(maxStackedBudget / 25_000_000) * 25_000_000;
  const recentRequests = useMemo(
    () =>
      records
        .filter(
          (record) =>
            !search.trim() ||
            [
              record.title,
              record.requester_name,
              record.department_name,
              record.status_display,
              `REQ-${record.id}`,
            ]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
              .includes(search.trim().toLowerCase()),
        )
        .filter((record) => {
          if (requestFilter === 'Open')
            return !['DRAFT', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED'].includes(
              record.status,
            );
          if (requestFilter === 'Pending')
            return ['SUBMITTED', 'RETURNED', 'RETURNED_FOR_REVISION'].includes(record.status);
          if (requestFilter === 'Approved') return record.status === 'APPROVED';
          if (requestFilter === 'Rejected') return record.status === 'REJECTED';
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.updated_at || b.created_at).getTime() -
            new Date(a.updated_at || a.created_at).getTime(),
        )
        .slice(0, 4),
    [records, search, requestFilter],
  );

  return (
    <RoleDashboardLayout
      eyebrow="Home / Dashboard"
      title="Overview"
      description="Review your assigned department budgets and authorized requisition queue."
      className="budget-holder-overview"
      metrics={[
        {
          label: 'Budget allocated',
          value: loading ? '\u2014' : money(allocated),
          icon: LuWallet,
          tone: 'blue',
          onClick: () => onOpenBudgets('Allocated Budget'),
        },
        {
          label: 'Committed budget',
          value: loading ? '\u2014' : money(committed),
          icon: LuWallet,
          tone: 'violet',
          onClick: () => onOpenBudgets('Committed Budget'),
        },
        {
          label: 'Pending approvals',
          value: requestsLoading || requestsError ? '\u2014' : String(pending.length),
          icon: LuClock3,
          tone: 'amber',
          onClick: onOpenApprovals,
        },
        {
          label: 'Open requests',
          value: requestsLoading || requestsError ? '\u2014' : String(openRequests),
          icon: LuClipboardList,
          tone: 'green',
          onClick: onOpenRequests,
        },
      ]}
      actions={
        <>
          <label className="executive-search bho-search">
            <LuSearch size={15} aria-hidden="true" />
            <input
              aria-label="Search anything in requests"
              placeholder="Search anything"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="bho-filter-button"
            aria-expanded={filtersOpen}
            aria-controls="budget-holder-request-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <LuSlidersHorizontal size={14} aria-hidden="true" /> Filters
          </button>
          <button
            type="button"
            className="bho-refresh"
            onClick={() => setRevision((value) => value + 1)}
            disabled={loading || requestsLoading}
          >
            <LuRefreshCw
              size={14}
              className={loading || requestsLoading ? 'animate-spin' : ''}
              aria-hidden="true"
            />{' '}
            Refresh
          </button>
        </>
      }
    >
      {(error || requestsError) && (
        <div className="bho-error" role="alert">
          <span>{error || requestsError}</span>
          <button type="button" onClick={() => setRevision((value) => value + 1)}>
            Retry
          </button>
        </div>
      )}
      {filtersOpen && (
        <div
          id="budget-holder-request-filters"
          className="bho-filter-panel"
          role="group"
          aria-label="Filter recent requests"
        >
          {(['All', 'Open', 'Pending', 'Approved', 'Rejected'] as const).map((filter) => (
            <button
              key={filter}
              type="button"
              aria-pressed={requestFilter === filter}
              className={requestFilter === filter ? 'selected' : ''}
              onClick={() => setRequestFilter(filter)}
            >
              {filter}
            </button>
          ))}
        </div>
      )}
      <section className="overview-charts bho-charts" aria-label="Spend and request charts">
        <article className="bho-panel bho-status-panel">
          <div className="bho-panel-heading">
            <h2>Request status</h2>
          </div>
          <OverviewStatusChart
            label="Request status distribution"
            value={statusTotal ? `${approvedPercent}%` : '—'}
            items={[
              { name: 'Pending', value: pendingStatus, colour: '#f5bd4f' },
              { name: 'Approved', value: approved, colour: '#9980fa' },
              { name: 'Rejected', value: rejected, colour: '#ff9b7b' },
            ]}
          />
        </article>

        <article className="bho-panel bho-department-panel">
          <div className="bho-panel-heading">
            <div>
              <h2>Spend by department</h2>
              <p>Top 3 departments by spend, with share of budget used.</p>
            </div>
            <span className="bho-top-three">TOP<br />3</span>
          </div>
          {departmentChart.length ? (
            <div className="bho-column-chart">
              <div className="bho-axis">
                {[1, 0.75, 0.5, 0.25, 0].map((fraction) => (
                  <span key={fraction}>
                    {fraction === 0 ? '0' : `${Math.round((axisMaximum * fraction) / 1_000_000)}M`}
                  </span>
                ))}
              </div>
              <div className="bho-chart-plot">
                {departmentChart.map((budget) => {
                  const allocation = budget.allocation ?? 0;
                  const spent = Math.max(0, budget.spent ?? 0);
                  const committed = Math.max(0, budget.committed);
                  const remaining = Math.max(0, budget.available ?? 0);
                  const total = spent + committed + remaining;
                  const barHeight = axisMaximum ? (total / axisMaximum) * 100 : 0;
                  const usedPercent = allocation
                    ? Math.round(((spent + committed) / allocation) * 100)
                    : 0;
                  const segmentHeight = (value: number) =>
                    total ? `${(value / total) * 100}%` : '0%';

                  return (
                    <div className="bho-bar-column" key={budget.department.id}>
                      <div
                        className="bho-stack"
                        style={{ height: `${barHeight}%` }}
                        title={`${budget.department.name}: spent ${money(spent)}, committed ${money(committed)}, remaining ${money(remaining)}, ${usedPercent}% of budget used`}
                      >
                        <i className="bho-remaining" style={{ height: segmentHeight(remaining) }} />
                        <i className="bho-committed" style={{ height: segmentHeight(committed) }} />
                        <i className="bho-spent" style={{ height: segmentHeight(spent) }} />
                      </div>
                      <small>{budget.department.name}</small>
                      <strong className="bho-used-percent">{usedPercent}% used</strong>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="bho-empty-chart">
              {loading
                ? 'Loading department spend…'
                : 'Department spend data is unavailable.'}
            </p>
          )}
          {departmentChart.length > 0 && (
            <div className="bho-chart-legend" aria-label="Chart legend">
              <span><i className="bho-spent" />Spent</span>
              <span><i className="bho-committed" />Committed</span>
              <span><i className="bho-remaining" />Remaining</span>
            </div>
          )}
        </article>

        <article className="bho-panel bho-utilization-panel">
          <div className="bho-panel-heading">
            <div>
              <h2>Budget utilization</h2>
            </div>
          </div>
          <OverviewGauge
            percent={utilization}
            caption="Utilised"
            left={{
              value: money(spent != null && committed != null ? spent + committed : null),
              label: 'Used',
              description: `Spent: ${money(spent)}; Committed: ${money(committed)}; Remaining: ${money(remaining)}`,
            }}
            right={{ value: money(allocated), label: 'Total' }}
          />
        </article>
      </section>

      <section className="overview-bottom bho-lower-grid">
        <article className="bho-panel bho-requests-panel">
          <div className="bho-panel-heading">
            <h2>Recent requests</h2>
            <button type="button" onClick={onOpenRequests}>
              View all →
            </button>
          </div>
          <div className="bho-table-scroll">
            <table className="bho-table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Department</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <button
                        type="button"
                        className="bho-request-link"
                        onClick={() => onOpenRequest(record.id)}
                      >
                        <strong>{record.title}</strong>
                        <small>REQ-{record.id}</small>
                      </button>
                    </td>
                    <td>{record.department_name || '—'}</td>
                    <td>{requestAmount(record)}</td>
                    <td>
                      <span
                        className={`bho-pill ${record.status === 'APPROVED' ? 'is-approved' : record.status === 'REJECTED' ? 'is-rejected' : 'is-pending'}`}
                      >
                        {record.status_display || record.status}
                      </span>
                    </td>
                    <td>{dateLabel(record.updated_at || record.created_at)}</td>
                  </tr>
                ))}
                {!recentRequests.length && (
                  <tr>
                    <td colSpan={5} className="bho-empty-row">
                      {requestsLoading
                        ? 'Loading requests…'
                        : requestsError || 'No recent requests are available.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
        <article className="bho-panel bho-tasks-panel">
          <div className="bho-panel-heading">
            <h2>My tasks</h2>
            <button type="button" onClick={onOpenApprovals}>
              View all →
            </button>
          </div>
          {pending.length ? (
            <>
              <button type="button" className="bho-task-summary" onClick={onOpenApprovals}>
                <span className="bho-task-check" />
                <span>
                  <strong>
                    Review {pending.length} pending request{pending.length === 1 ? '' : 's'}
                  </strong>
                  <small>In your approval queue</small>
                </span>
              </button>
              {pending.slice(0, 2).map((record) => (
                <button
                  key={record.id}
                  type="button"
                  className="bho-task-row"
                  onClick={() => onOpenRequest(record.id)}
                >
                  <span className="bho-task-check" />
                  <span>
                    <strong>{record.title}</strong>
                    <small>
                      {record.department_name || 'Assigned department'} · {requestAmount(record)}
                    </small>
                  </span>
                  <LuArrowRight size={13} />
                </button>
              ))}
            </>
          ) : (
            <div className="bho-no-tasks">
              <span>
                <LuCheck size={16} />
              </span>
              <div>
                <strong>{requestsLoading ? 'Loading your tasks' : 'You’re all caught up'}</strong>
                <small>
                  {requestsLoading
                    ? 'Checking your approval queue'
                    : 'No requests are waiting for your review.'}
                </small>
              </div>
            </div>
          )}
        </article>
      </section>
    </RoleDashboardLayout>
  );
}
