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
}: {
  label: string;
  value: string;
  note: string;
  icon: IconType;
  tone: string;
}) {
  return (
    <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">
            {label}
          </p>
          <p className="workspace-metric-value mb-0 mt-2 text-2xl font-bold tracking-tight">{value}</p>
        </div>
        <span className={`rounded-lg p-2.5 ${tone}`}>
          <Icon size={20} aria-hidden="true" />
        </span>
      </div>
      <p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">{note}</p>
    </article>
  );
}

export function FinanceDashboardPage() {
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
    void loadFinanceBudgetDashboard({ financialYear, campus, department }, controller.signal)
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
  }, [financialYear, campus, department, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    setRequestsLoading(true);
    setRequestsError('');
    void requisitionsApi
      .list(controller.signal)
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
  }, [refresh]);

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
  const pendingApprovals = requisitions.filter((record) =>
    /PENDING|SUBMITTED|REVIEW|AWAITING/i.test(record.status),
  ).length;
  const monthlySpend = data?.monthly_spend ?? [];
  const hasMonthlyData = monthlySpend.some((month) => numeric(month.spent) != null);
  const maxMonthly = Math.max(1, ...monthlySpend.map((month) => numeric(month.spent) ?? 0));

  function resetFilters() {
    setFinancialYear('');
    setCampus('');
    setDepartment('');
  }

  return (
    <DashboardPageLayout
      eyebrow="Home / Dashboard"
      title="Finance & budget workspace"
      description="Validate budget availability, financial coding, approved orders and payments."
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
            aria-label="Refresh finance dashboard"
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
        <label className="space-y-1 text-[11px] font-semibold text-muted">
          Campus
          <select
            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-content"
            value={campus}
            onChange={(event) => { setCampus(event.target.value); setDepartment(''); }}
          >
            <option value="">All campuses</option>
            {(data?.campuses ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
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
          <strong className="block">Some finance data is unavailable</strong>
          <span>{error || requestsError}</span>
        </section>
      )}

      <section aria-label="Finance key performance indicators" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Allocated budget" value={amount(data?.summary.allocated)} note="Approved budget allocations" icon={LuWallet} tone="bg-sky-50 text-sky-700" />
        <MetricCard label="Pending approvals" value={requestsLoading ? '…' : requestsError ? '—' : String(pendingApprovals)} note="Open finance queue" icon={LuCircleDollarSign} tone="bg-amber-50 text-amber-700" />
        <MetricCard label="Approved orders" value="—" note="Purchase order summary unavailable" icon={LuClipboardList} tone="bg-emerald-50 text-emerald-700" />
        <MetricCard label="Payments to process" value="—" note="Payment summary unavailable" icon={LuChartNoAxesColumnIncreasing} tone="bg-rose-50 text-rose-700" />
      </section>

      <section aria-label="Budget balances" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard label="Commitments" value={amount(data?.summary.committed)} note="Approved requests awaiting verification" icon={LuClipboardList} tone="bg-amber-50 text-amber-700" />
        <MetricCard label="Spent" value={amount(data?.summary.spent)} note="Estimated value of verified requests" icon={LuCircleDollarSign} tone="bg-sky-50 text-sky-700" />
        <MetricCard label="Remaining balance" value={amount(data?.summary.remaining)} note="Allocated less commitments and spent" icon={LuWallet} tone="bg-emerald-50 text-emerald-700" />
      </section>
      {data?.calculation_basis && <p className="m-0 text-xs text-muted">{data.calculation_basis}</p>}

      <section className="grid grid-cols-1 gap-3 xl:grid-cols-5">
        <article className="executive-panel rounded-xl border border-line bg-panel p-4 xl:col-span-3">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Spend by month</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Actual spend · UGX</p>
            </div>
            <span className="text-xs text-muted">{data?.financial_years.find((year) => String(year.id) === financialYear)?.name ?? 'All financial years'}</span>
          </div>
          <div className="overflow-x-auto">
            <div className="executive-chart flex h-40 min-w-[460px] items-end justify-between gap-1 border-b border-line px-1 pt-6 sm:gap-2" aria-label="Monthly verified requisition value chart" role="img">
              {monthlySpend.map((month) => {
                const spend = numeric(month.spent) ?? 0;
                const height = spend > 0 ? `${Math.max(2, (spend / maxMonthly) * 100)}%` : '0%';
                return (
                  <div key={month.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                    <span className="w-full max-w-5 rounded-t-sm bg-sky-600" style={{ height }} title={`${month.month}: ${amount(month.spent)}`} />
                    <span className="text-[10px] font-medium text-muted">{month.month}</span>
                  </div>
                );
              })}
              {!hasMonthlyData && <p className="m-auto text-xs text-muted">Monthly spend will appear when budget activity is available.</p>}
            </div>
          </div>
          <p className="mb-0 mt-2 text-center text-[10px] text-muted">Figures use the selected budget filters</p>
        </article>

        <article className="executive-panel rounded-xl border border-line bg-panel p-4 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="m-0 text-base font-semibold">Procurement health</h2>
            <span className="rounded-full bg-surface px-2.5 py-1 text-[9px] font-bold text-muted">DATA STATUS</span>
          </div>
          <div className="space-y-3 rounded-lg bg-surface px-3 py-4">
            {['Requests within budget', 'On-time delivery', 'PO coverage', 'Invoice match rate'].map((label) => (
              <div key={label}>
                <div className="mb-1 flex items-center justify-between gap-3 text-[11px]">
                  <span className="text-muted">{label}</span>
                  <strong className="font-semibold text-muted">—</strong>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-panel" role="img" aria-label={`${label}: unavailable`} />
              </div>
            ))}
            <p className="mb-0 pt-1 text-[10px] text-muted">Indicators will populate when the Finance service provides these figures.</p>
          </div>
        </article>
      </section>

      <section aria-label="Department budgets" className="overflow-hidden rounded-xl border border-line bg-panel">
        <h2 className="m-0 px-4 py-3 text-base font-semibold">Department budgets</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-y border-line text-muted"><tr>{['Department', 'Campus', 'Allocated', 'Committed', 'Spent', 'Remaining'].map((heading) => <th key={heading} scope="col" className="px-4 py-2">{heading}</th>)}</tr></thead>
            <tbody>{(data?.department_budgets ?? []).map((item) => <tr key={item.id} className="border-b border-line last:border-0"><td className="px-4 py-2">{item.name}</td><td className="px-4 py-2">{item.campus || '?'}</td>{[item.allocated, item.committed, item.spent, item.remaining].map((value, index) => <td key={index} className="px-4 py-2">{amount(value)}</td>)}</tr>)}
              {!data?.department_budgets.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">{loading ? 'Loading budgets?' : 'No departments match these filters.'}</td></tr>}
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
