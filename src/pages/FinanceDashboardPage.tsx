import { useEffect, useMemo, useState } from 'react';
import type { IconType } from 'react-icons';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import {
  LuBuilding2,
  LuChartNoAxesColumnIncreasing,
  LuCircleDollarSign,
  LuRefreshCw,
  LuSearch,
  LuWallet,
} from 'react-icons/lu';
import {
  loadFinanceBudgetDashboard,
  type FinanceBudgetDashboard,
  type FinanceDepartmentBudget,
  type FinanceMoney,
} from '../api/budgets/financeDashboard.ts';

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

function barHeight(value: FinanceMoney, max: number) {
  const parsed = numeric(value);
  return parsed == null || parsed <= 0 ? '0%' : `${Math.max(2, (parsed / max) * 100)}%`;
}

function formatError(reason: unknown) {
  return reason instanceof Error ? reason.message : 'Finance budget data could not be loaded.';
}

function MetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
}: {
  label: string;
  value: FinanceMoney;
  note: string;
  icon: IconType;
  tone: string;
}) {
  return (
    <article className="rounded-2xl border border-line bg-panel p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="workspace-metric-label m-0 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          <p className="workspace-metric-value mb-0 mt-3 text-2xl font-bold tracking-tight">{amount(value)}</p>
        </div>
        <span className={`rounded-xl p-2.5 ${tone}`}>
          <Icon size={19} aria-hidden="true" />
        </span>
      </div>
      <p className="workspace-metric-note mb-0 mt-3 text-xs text-muted">{note}</p>
    </article>
  );
}

function BudgetTable({ rows }: { rows: FinanceDepartmentBudget[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <th className="px-3 py-3 font-semibold">Department</th>
            <th className="px-3 py-3 font-semibold">Campus</th>
            <th className="px-3 py-3 text-right font-semibold">Allocated</th>
            <th className="px-3 py-3 text-right font-semibold">Committed</th>
            <th className="px-3 py-3 text-right font-semibold">Spent</th>
            <th className="px-3 py-3 text-right font-semibold">Remaining</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line/70 last:border-0">
              <td className="px-3 py-3 font-semibold">{row.name}</td>
              <td className="px-3 py-3 text-muted">{row.campus || '—'}</td>
              <td className="px-3 py-3 text-right tabular-nums">{amount(row.allocated)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{amount(row.committed)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{amount(row.spent)}</td>
              <td className="px-3 py-3 text-right font-semibold tabular-nums">
                {amount(row.remaining)}
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={6} className="px-3 py-10 text-center text-sm text-muted">
                No budget records match these filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function FinanceDashboardPage() {
  const [data, setData] = useState<FinanceBudgetDashboard | null>(null);
  const [financialYear, setFinancialYear] = useState('');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void loadFinanceBudgetDashboard({ financialYear, campus, department }, controller.signal)
      .then((snapshot) => {
        if (controller.signal.aborted) return;
        setData(snapshot);
        if (!financialYear && snapshot.financial_years.length) {
          const current = snapshot.financial_years.find((year) => year.is_current);
          if (current) setFinancialYear(String(current.id));
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(formatError(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [financialYear, campus, department, refresh]);

  useEffect(() => {
    const onRecordsChanged = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path;
      if (
        !path ||
        [
          '/api/requisitions/',
          '/api/cost-centers/',
          '/api/financial-periods/',
          '/api/finance/',
        ].some((source) => path.startsWith(source))
      ) {
        setRefresh((value) => value + 1);
      }
    };
    window.addEventListener('greenhill:records-changed', onRecordsChanged);
    return () => window.removeEventListener('greenhill:records-changed', onRecordsChanged);
  }, []);
  const departments = useMemo(
    () =>
      (data?.departments ?? []).filter(
        (item) => !campus || String(item.campus_id ?? '') === campus,
      ),
    [data?.departments, campus],
  );
  const filteredDepartments = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    if (!query) return data?.department_budgets ?? [];
    return (data?.department_budgets ?? []).filter((row) =>
      `${row.name} ${row.campus ?? ''}`.toLocaleLowerCase().includes(query),
    );
  }, [data?.department_budgets, searchTerm]);
  const hasMonthlyData = Boolean(
    data?.monthly_spend.some((month) => month.committed != null || month.spent != null),
  );
  const maxMonthly = Math.max(
    1,
    ...(data?.monthly_spend ?? []).flatMap((month) => [
      numeric(month.committed) ?? 0,
      numeric(month.spent) ?? 0,
    ]),
  );

  const allocated = numeric(data?.summary.allocated);
  const committed = numeric(data?.summary.committed);
  const spent = numeric(data?.summary.spent);
  const utilizationKnown = allocated != null && allocated > 0 && committed != null && spent != null;
  const utilized = utilizationKnown ? committed + spent : null;

  function resetFilters() {
    setFinancialYear('');
    setCampus('');
    setDepartment('');
  }

  return (
    <DashboardPageLayout
      eyebrow="Finance"
      title="Finance & budget workspace"
      description="View approved budgets, commitments, spending, and remaining balances across your organisation."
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
            className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-line bg-panel px-3 text-sm font-semibold hover:bg-surface lg:self-auto"
            onClick={() => setRefresh((value) => value + 1)}
            disabled={loading}
          >
            <LuRefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            Refresh
          </button>
        </>
      }
    >

      <section
        aria-label="Budget filters"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
      >
        <label className="space-y-1.5 text-xs font-semibold text-muted">
          Financial year
          <select
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
            value={financialYear}
            onChange={(event) => setFinancialYear(event.target.value)}
          >
            <option value="">All financial years</option>
            {(data?.financial_years ?? []).map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-muted">
          Campus
          <select
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
            value={campus}
            onChange={(event) => {
              setCampus(event.target.value);
              setDepartment('');
            }}
          >
            <option value="">All campuses</option>
            {(data?.campuses ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs font-semibold text-muted">
          Department
          <select
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
          >
            <option value="">All departments</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="min-h-10 self-end rounded-lg px-3 text-sm font-semibold text-accent hover:bg-accent/10"
          onClick={resetFilters}
        >
          Clear filters
        </button>
      </section>

      {error && (
        <section
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <strong className="block">Budget service unavailable</strong>
          <span>{error}</span>
          <p className="mb-0 mt-1 text-xs">
            Financial figures are hidden until the Finance budget API is available; no preview
            amounts are shown as live data.
          </p>
        </section>
      )}

      <section
        aria-label="Budget balances"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          label="Allocated budget"
          value={data?.summary.allocated ?? null}
          note="Approved allocation for the selected period"
          icon={LuWallet}
          tone="bg-sky-50 text-sky-700"
        />
        <MetricCard
          label="Committed"
          value={data?.summary.committed ?? null}
          note="Approved and pending purchase commitments"
          icon={LuCircleDollarSign}
          tone="bg-violet-50 text-violet-700"
        />
        <MetricCard
          label="Spent"
          value={data?.summary.spent ?? null}
          note="Payments recorded against approved commitments"
          icon={LuChartNoAxesColumnIncreasing}
          tone="bg-amber-50 text-amber-700"
        />
        <MetricCard
          label="Remaining balance"
          value={data?.summary.remaining ?? null}
          note="Allocation less committed and spent amounts"
          icon={LuBuilding2}
          tone="bg-emerald-50 text-emerald-700"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
        <article className="rounded-2xl border border-line bg-panel p-4 shadow-sm sm:p-5">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="m-0 text-base font-semibold">Commitments and spending</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Monthly totals · UGX</p>
            </div>
            <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">
              {data?.financial_years.find((year) => String(year.id) === financialYear)?.name ??
                'All periods'}
            </span>
          </div>
          <div className="flex h-56 items-end gap-2 overflow-x-auto border-b border-line px-1 pb-1">
            {(data?.monthly_spend ?? []).map((month) => (
              <div
                key={month.month}
                className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-2"
              >
                <div className="flex h-[88%] w-full items-end justify-center gap-1">
                  <span
                    className="w-2.5 rounded-t bg-violet-500 sm:w-3"
                    style={{ height: barHeight(month.committed, maxMonthly) }}
                    title={`Committed ${amount(month.committed)}`}
                  />
                  <span
                    className="w-2.5 rounded-t bg-sky-600 sm:w-3"
                    style={{ height: barHeight(month.spent, maxMonthly) }}
                    title={`Spent ${amount(month.spent)}`}
                  />
                </div>
                <span className="text-[10px] font-medium text-muted">{month.month}</span>
              </div>
            ))}
            {!hasMonthlyData && !loading && (
              <p className="m-auto text-sm text-muted">No monthly budget activity to display.</p>
            )}
            {loading && <p className="m-auto text-sm text-muted">Loading budget activity…</p>}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-2">
              <i className="h-2.5 w-2.5 rounded-sm bg-violet-500" />
              Committed
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="h-2.5 w-2.5 rounded-sm bg-sky-600" />
              Spent
            </span>
          </div>
        </article>

        <article className="rounded-2xl border border-line bg-panel p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-start gap-3">
            <span className="rounded-xl bg-accent/10 p-2.5 text-accent">
              <LuChartNoAxesColumnIncreasing size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 className="m-0 text-base font-semibold">Budget utilization</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Committed and spent against allocation</p>
            </div>
          </div>
          {utilizationKnown ? (
            <>
              <div className="mb-2 flex justify-between text-xs text-muted">
                <span>{amount(utilized)} used</span>
                <span>{Math.round(((utilized ?? 0) / (allocated ?? 1)) * 100)}%</span>
              </div>
              <div
                className="h-3 overflow-hidden rounded-full bg-surface"
                role="img"
                aria-label="Budget utilization progress"
              >
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{
                    width: `${Math.min(100, ((utilized ?? 0) / (allocated ?? 1)) * 100)}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <p className="mb-0 rounded-lg bg-surface p-4 text-sm text-muted">
              {loading
                ? 'Loading allocation…'
                : 'Utilization will appear when budget figures are available.'}
            </p>
          )}
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <div>
            <h2 className="m-0 text-base font-semibold">Budget by department</h2>
            <p className="mb-0 mt-1 text-xs text-muted">
              Balances update when the selected budget data changes.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <LuBuilding2 size={14} aria-hidden="true" />
            {filteredDepartments.length} departments
          </span>
        </div>
        {data ? (
          <BudgetTable rows={filteredDepartments} />
        ) : (
          <p className="m-0 border-t border-line px-5 py-8 text-center text-sm text-muted">
            {loading ? 'Loading department budgets…' : 'No live budget data loaded.'}
          </p>
        )}
      </section>
    </DashboardPageLayout>
  );
}
