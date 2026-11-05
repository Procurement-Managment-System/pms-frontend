import { useEffect, useMemo, useState } from 'react';
import type { IconType } from 'react-icons';
import {
  LuChartNoAxesColumnIncreasing,
  LuCircleDollarSign,
  LuClipboardList,
  LuRefreshCw,
  LuSearch,
  LuSlidersHorizontal,
  LuWallet,
} from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { budgetsApi, type DepartmentBudgetSnapshot } from '../api/budgets/budgets.ts';
import {
  loadFinanceBudgetDashboard,
  type FinanceBudgetDashboard,
  type FinanceMoney,
} from '../api/budgets/financeDashboard.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

const ugx = new Intl.NumberFormat('en-UG', {
  style: 'currency',
  currency: 'UGX',
  maximumFractionDigits: 0,
});

function numeric(value: FinanceMoney | undefined) {
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function aggregateSnapshots(snapshots: DepartmentBudgetSnapshot[], field: 'allocation' | 'committed' | 'spent' | 'available'): FinanceMoney {
  if (!snapshots.length) return null;
  const values = snapshots.map((snapshot) => snapshot[field]);
  if (values.some((value) => value == null || !Number.isFinite(Number(value)))) return null;
  return values.reduce<number>((sum, value) => sum + Number(value), 0);
}

function mapBudgetHolderSnapshots(snapshots: DepartmentBudgetSnapshot[]): FinanceBudgetDashboard {
  const years = [...new Map(snapshots.flatMap((item) => item.availableYears ?? []).map((year) => [year.id, year])).values()];
  return {
    calculation_basis: 'Budget Holder totals are returned by the assigned department budget API. Monthly spend history is not provided.',
    financial_years: years,
    campuses: [],
    departments: snapshots.map((item) => ({ id: item.department.id, name: item.department.name })),
    summary: {
      allocated: aggregateSnapshots(snapshots, 'allocation'),
      committed: aggregateSnapshots(snapshots, 'committed'),
      spent: aggregateSnapshots(snapshots, 'spent'),
      remaining: aggregateSnapshots(snapshots, 'available'),
    },
    monthly_spend: [],
    department_budgets: snapshots.map((item) => ({
      id: item.department.id,
      name: item.department.name,
      campus: '',
      allocated: item.allocation,
      committed: item.committed,
      spent: item.spent ?? null,
      remaining: item.available ?? null,
    })),
  };
}

function amount(value: FinanceMoney | undefined) {
  const parsed = numeric(value);
  return parsed == null ? '—' : ugx.format(parsed);
}

function requestAmount(record: RequisitionRecord) {
  if (!record.items.length) return '—';
  const itemAmounts = record.items.map((item) => {
    const unitPrice = Number(item.unit_price);
    return Number.isFinite(unitPrice) ? unitPrice * item.quantity : null;
  });
  if (itemAmounts.some((item) => item == null)) return '—';
  return ugx.format(itemAmounts.reduce<number>((sum, item) => sum + (item ?? 0), 0));
}

function formatDate(value: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-UG', { day: 'numeric', month: 'short' }).format(date);
}

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  note: string;
  icon: IconType;
  tone: string;
  onClick?: () => void;
}) {
  const content = <>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <p className="workspace-metric-value mb-0 mt-2 text-2xl font-bold tracking-tight">{value}</p>
      </div>
      <span className={`rounded-lg p-2.5 ${tone}`}><Icon size={20} aria-hidden="true" /></span>
    </div>
    <p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">{note}</p>
  </>;
  return (
    <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
      {onClick ? <button type="button" className="block w-full rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent" onClick={onClick}>{content}</button> : content}
    </article>
  );
}

export function FinanceDashboardPage({ onOpenBudget, audience = 'finance' }: { onOpenBudget: (tab: 'Allocated Budget' | 'Committed Budget') => void; audience?: 'finance' | 'budget-holder' }) {
  const [data, setData] = useState<FinanceBudgetDashboard | null>(null);
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [financialYear, setFinancialYear] = useState('');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestsError, setRequestsError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError('');
    const load = audience === 'budget-holder'
      ? budgetsApi.getAssignedDepartmentBudgets(controller.signal, financialYear || undefined).then((snapshots) =>
          mapBudgetHolderSnapshots(department ? snapshots.filter((item) => String(item.department.id) === department) : snapshots),
        )
      : loadFinanceBudgetDashboard({ financialYear, campus, department }, controller.signal);
    void load
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setData(snapshot);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Finance budget data could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [audience, financialYear, campus, department, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    setRequestsLoading(true);
    setRequestsError('');
    const loadRequests = audience === 'budget-holder'
      ? requisitionsApi.listReview('', 100, controller.signal)
      : requisitionsApi.list(controller.signal);
    void loadRequests
      .then((records) => {
        if (!controller.signal.aborted) setRequisitions(records);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setRequestsError(reason instanceof Error ? reason.message : 'Request activity could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRequestsLoading(false);
      });
    return () => controller.abort();
  }, [audience, refresh]);

  useEffect(() => {
    const onRecordsChanged = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path;
      if (
        !path ||
        ['/api/requisitions/', '/api/cost-centers/', '/api/financial-periods/', '/api/finance/'].some(
          (source) => path.startsWith(source),
        )
      ) {
        setRefresh((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', onRecordsChanged);
    return () => window.removeEventListener('greenhill:records-changed', onRecordsChanged);
  }, []);

  const departments = useMemo(
    () => (data?.departments ?? []).filter((item) => !campus || String(item.campus_id ?? '') === campus),
    [data?.departments, campus],
  );
  const matchingRequests = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return [...requisitions]
      .filter((record) =>
        !query ||
        [record.title, record.requester_name, record.department_name, record.status_display, `REQ-${record.id}`]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase()
          .includes(query),
      )
      .sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime());
  }, [requisitions, searchTerm]);
  const pendingApprovals = audience === 'budget-holder'
    ? requisitions.filter((record) => record.status === 'SUBMITTED' && record.can_review).length
    : requisitions.filter((record) => /PENDING|SUBMITTED|REVIEW|AWAITING/i.test(record.status)).length;
  const approvedRequests = requisitions.filter((record) => record.status === 'APPROVED').length;
  const rejectedRequests = requisitions.filter((record) => record.status === 'REJECTED').length;
  const monthlySpend = data?.monthly_spend ?? [];
  const monthlyTrend = monthlySpend.slice(-6);
  const hasMonthlyData = monthlyTrend.some((month) => numeric(month.spent) != null);
  const maxMonthly = Math.max(1, ...monthlyTrend.map((month) => numeric(month.spent) ?? 0));
  const allocatedValue = numeric(data?.summary.allocated);
  const spentValue = numeric(data?.summary.spent);
  const committedValue = numeric(data?.summary.committed);
  const utilizationPercent = allocatedValue != null && allocatedValue > 0 && spentValue != null && committedValue != null
    ? Math.min(100, Math.round(((spentValue + committedValue) / allocatedValue) * 100))
    : null;
  const departmentChart = [...(data?.department_budgets ?? [])]
    .sort((a, b) => (numeric(b.allocated) ?? 0) - (numeric(a.allocated) ?? 0))
    .slice(0, 6);

  function compactAmount(value: number) {
    if (value >= 1_000_000_000) return `UGX ${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `UGX ${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `UGX ${Math.round(value / 1_000)}k`;
    return `UGX ${Math.round(value)}`;
  }

  function resetFilters() {
    setFinancialYear('');
    setCampus('');
    setDepartment('');
  }

  return (
    <DashboardPageLayout
      eyebrow="Home / Dashboard"
      title={audience === 'budget-holder' ? 'Budget & requisition workspace' : 'Finance & budget workspace'}
      description={audience === 'budget-holder' ? 'Review your assigned department budgets and authorized requisition queue.' : 'Validate budget availability, financial coding, approved orders and payments.'}
      className="finance-dashboard"
      controls={
        <>
          <label className="executive-search">
            <LuSearch size={15} aria-hidden="true" />
            <input
              aria-label="Search anything"
              placeholder="Search anything"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold hover:bg-surface"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            aria-controls="finance-dashboard-filters"
          >
            <LuSlidersHorizontal size={14} aria-hidden="true" />
            Filters
          </button>
          <button
            type="button"
            className="inline-flex min-h-9 items-center justify-center gap-2 self-start rounded-lg border border-line bg-panel px-3 text-xs font-semibold hover:bg-surface lg:self-auto"
            onClick={() => setRefresh((value) => value + 1)}
            disabled={loading || requestsLoading}
            aria-label={audience === 'budget-holder' ? 'Refresh budget holder dashboard' : 'Refresh finance dashboard'}
          >
            <LuRefreshCw size={14} className={loading || requestsLoading ? 'animate-spin' : ''} aria-hidden="true" />
            Refresh
          </button>
        </>
      }
    >
      {filtersOpen && <section
        id="finance-dashboard-filters"
        aria-label="Budget filters"
        className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-panel p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      >
        <label className="space-y-1 text-[11px] font-semibold text-muted">
          Financial year
          <select
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-content"
            value={financialYear}
            onChange={(event) => setFinancialYear(event.target.value)}
          >
            <option value="">All financial years</option>
            {(data?.financial_years ?? []).map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
          </select>
        </label>
        {audience === 'finance' && <label className="space-y-1 text-[11px] font-semibold text-muted">
          Campus
          <select
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-content"
            value={campus}
            onChange={(event) => { setCampus(event.target.value); setDepartment(''); }}
          >
            <option value="">All campuses</option>
            {(data?.campuses ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
        <label className="space-y-1 text-[11px] font-semibold text-muted">
          Department
          <select
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-content"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="">All departments</option>
            {departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button type="button" className="min-h-9 self-end rounded-lg px-3 text-xs font-semibold text-accent hover:bg-accent/10" onClick={resetFilters}>
          Clear filters
        </button>
      </section>}

      {(error || requestsError) && (
        <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <strong className="block">{audience === 'budget-holder' ? 'Some budget or review data is unavailable' : 'Some finance data is unavailable'}</strong>
          <span>{error || requestsError}</span>
        </section>
      )}

      <section aria-label={audience === 'budget-holder' ? 'Budget holder key performance indicators' : 'Finance key performance indicators'} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Budget allocated" value={amount(data?.summary.allocated)} note={audience === 'budget-holder' ? 'Allocation across assigned departments · View details' : 'Selected approved allocation · View details'} icon={LuWallet} tone="bg-sky-50 text-sky-700" onClick={() => onOpenBudget('Allocated Budget')} />
        <MetricCard label="Committed budget" value={amount(data?.summary.committed)} note={audience === 'budget-holder' ? 'Backend committed total for assigned departments · View details' : 'Reserved and pending commitments · View details'} icon={LuWallet} tone="bg-violet-50 text-violet-700" onClick={() => onOpenBudget('Committed Budget')} />
        <MetricCard label="Pending approvals" value={requestsLoading ? '…' : requestsError ? '—' : String(pendingApprovals)} note={audience === 'budget-holder' ? 'Requests you are authorized to review' : 'Open finance queue'} icon={LuCircleDollarSign} tone="bg-amber-50 text-amber-700" />
        <MetricCard label={audience === 'budget-holder' ? 'Purchase orders' : 'Approved orders'} value="—" note="Purchase order summary unavailable" icon={LuClipboardList} tone="bg-emerald-50 text-emerald-700" />
        <MetricCard label="Payments to process" value="—" note="Payment summary unavailable" icon={LuChartNoAxesColumnIncreasing} tone="bg-rose-50 text-rose-700" />
      </section>

      {data?.calculation_basis && <p className="m-0 text-xs text-muted">{data.calculation_basis}</p>}

      <section className="finance-dashboard-charts grid grid-cols-1 gap-3 xl:grid-cols-5" aria-label="Budget charts">
        <article className="executive-panel finance-utilization-card rounded-xl border border-line bg-panel p-4 xl:col-span-2">
          <div className="mb-4">
            <h2 className="m-0 text-base font-semibold">Budget utilization</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Current allocations and committed spend across selected departments.</p>
          </div>
          {utilizationPercent != null ? <div className="finance-utilization-content">
            <div className="finance-utilization-donut" style={{ background: `conic-gradient(#2c5077 0 ${utilizationPercent}%, #e6ebef ${utilizationPercent}% 100%)` }} role="img" aria-label={`${utilizationPercent}% of allocated budget utilized`}>
              <div><strong>{utilizationPercent}%</strong><span>used</span></div>
            </div>
            <div className="finance-approval-legend">
              <strong>{audience === 'budget-holder' ? 'Review queue' : 'Budget Approval'}</strong>
              <span><i className="approved" />Approved <b>{requestsError ? '—' : approvedRequests}</b></span>
              <span><i className="pending" />Pending <b>{requestsError ? '—' : pendingApprovals}</b></span>
              <span><i className="rejected" />Rejected <b>{requestsError ? '—' : rejectedRequests}</b></span>
              <small>{departmentChart.length} departments</small>
            </div>
          </div> : <p className="finance-chart-empty">Budget utilization will appear when allocation data is available.</p>}
          <div className="finance-utilization-totals">
            <div><span>Allocated</span><strong>{amount(data?.summary.allocated)}</strong></div>
            <div><span>Committed</span><strong>{amount(data?.summary.committed)}</strong></div>
            <div><span>Spent</span><strong>{amount(data?.summary.spent)}</strong></div>
            <div><span>Remaining</span><strong>{amount(data?.summary.remaining)}</strong></div>
          </div>
        </article>

        <article className="executive-panel finance-spend-card rounded-xl border border-line bg-panel p-4 xl:col-span-3">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Spending trends</h2>
              <p className="mb-0 mt-1 text-xs text-muted">{audience === 'budget-holder' ? 'Monthly spend history is not provided by the Budget Holder API.' : 'Monthly actual spend · UGX'}</p>
            </div>
            <span className="text-xs text-muted">{data?.financial_years.find((year) => String(year.id) === financialYear)?.name ?? 'All financial years'}</span>
          </div>
          <div className="finance-monthly-chart" role="img" aria-label="Monthly actual spend chart">
            <div className="finance-chart-axis"><span>{compactAmount(maxMonthly)}</span><span>{compactAmount(maxMonthly * 0.66)}</span><span>{compactAmount(maxMonthly * 0.33)}</span><span>UGX 0</span></div>
            <div className="finance-monthly-bars">
              {monthlyTrend.map((month) => {
                const spend = numeric(month.spent) ?? 0;
                const height = spend > 0 ? `${Math.max(3, (spend / maxMonthly) * 100)}%` : '0%';
                return <div key={month.month} className="finance-month-column">
                  <span className="finance-month-bar" style={{ height }} title={`${month.month}: ${amount(month.spent)}`} />
                  <small>{month.month}</small>
                </div>;
              })}
              {!hasMonthlyData && <p className="finance-chart-empty">Monthly spend will appear when budget activity is available.</p>}
            </div>
          </div>
          <p className="mb-0 mt-2 text-center text-[10px] text-muted">Figures use the selected budget filters</p>
        </article>

        <article className="executive-panel finance-department-chart rounded-xl border border-line bg-panel p-4 xl:col-span-5">
          <div className="finance-department-heading"><div><h3>Budget by department</h3><p>Spent, committed and remaining by allocation.</p></div><span>TOP {departmentChart.length}</span></div>
          {departmentChart.length ? <>
            <div className="finance-department-legend"><span><i className="is-spent" />Spent</span><span><i className="is-committed" />Committed</span><span><i className="is-remaining" />Remaining</span></div>
            <div className="finance-department-rows">
              {departmentChart.map((item) => {
                const allocation = numeric(item.allocated) ?? 0;
                const spent = Math.max(0, numeric(item.spent) ?? 0);
                const committed = Math.max(0, numeric(item.committed) ?? 0);
                const remaining = Math.max(0, numeric(item.remaining) ?? 0);
                const spentWidth = allocation > 0 ? Math.min(100, (spent / allocation) * 100) : 0;
                const committedWidth = allocation > 0 ? Math.min(100 - spentWidth, (committed / allocation) * 100) : 0;
                const remainingWidth = allocation > 0 ? Math.min(100 - spentWidth - committedWidth, (remaining / allocation) * 100) : 0;
                return <div className="finance-department-row" key={item.id}>
                  <div className="finance-department-label"><strong>{item.name}</strong><span>{item.campus}</span></div>
                  <div className="finance-department-track" role="img" aria-label={`${item.name}: spent ${amount(item.spent)}, committed ${amount(item.committed)}, remaining ${amount(item.remaining)} of ${amount(item.allocated)}`}>
                    {item.allocated != null && item.spent != null && item.committed != null && item.remaining != null
                      ? <><i className="is-spent" style={{ width: `${spentWidth}%` }} /><i className="is-committed" style={{ width: `${committedWidth}%` }} /><i className="is-remaining" style={{ width: `${remainingWidth}%` }} /></>
                      : <span className="finance-chart-empty">Breakdown unavailable</span>}
                  </div>
                  <div className="finance-department-total">{amount(item.allocated)}</div>
                </div>;
              })}
            </div>
          </> : <p className="finance-chart-empty">Department budget comparisons will appear when Finance data is available.</p>}
        </article>

      </section>

      <section aria-label="Department budgets" className="overflow-hidden rounded-xl border border-line bg-panel">
        <h2 className="m-0 px-4 py-3 text-base font-semibold">Department budgets</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-y border-line text-muted"><tr>{['Department', 'Campus', 'Allocated', 'Committed', 'Spent', 'Remaining'].map((heading) => <th key={heading} scope="col" className="px-4 py-2">{heading}</th>)}</tr></thead>
            <tbody>{(data?.department_budgets ?? []).map((item) => <tr key={item.id} className="border-b border-line last:border-0"><td className="px-4 py-2">{item.name}</td><td className="px-4 py-2">{item.campus || '—'}</td>{[item.allocated, item.committed, item.spent, item.remaining].map((value, index) => <td key={index} className="px-4 py-2">{amount(value)}</td>)}</tr>)}
              {!data?.department_budgets.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">{loading ? 'Loading budgets…' : 'No departments match these filters.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="executive-activity overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
          <div><h2 className="m-0 text-base font-semibold">Recent activity</h2></div>
          <button
            type="button"
            className="executive-view-all"
            onClick={() => setShowAllActivity((show) => !show)}
            aria-expanded={showAllActivity}
          >
            {showAllActivity ? 'Show less' : 'View all'}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-y border-line text-[9px] uppercase text-muted">
                <th scope="col" className="px-4 py-2 font-semibold">Reference</th>
                <th scope="col" className="px-4 py-2 font-semibold">Request / supplier</th>
                <th scope="col" className="px-4 py-2 font-semibold">Owner</th>
                <th scope="col" className="px-4 py-2 font-semibold">Amount</th>
                <th scope="col" className="px-4 py-2 font-semibold">Status</th>
                <th scope="col" className="px-4 py-2 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {matchingRequests.slice(0, showAllActivity ? undefined : 5).map((record) => (
                <tr key={record.id} className="border-b border-line text-[10px] last:border-0">
                  <td className="whitespace-nowrap px-4 py-2.5 font-semibold">REQ-{record.id}</td>
                  <td className="px-4 py-2.5">{record.title}{record.department_name ? ` · ${record.department_name}` : ''}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{record.requester_name || '—'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{requestAmount(record)}</td>
                  <td className="px-4 py-2.5"><span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-semibold text-amber-800">{record.status_display || record.status}</span></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{formatDate(record.updated_at || record.created_at)}</td>
                </tr>
              ))}
              {!matchingRequests.length && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-muted">{requestsLoading ? 'Loading recent activity…' : requestsError || 'No recent requests match your search.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>      </section>
    </DashboardPageLayout>
  );
}
