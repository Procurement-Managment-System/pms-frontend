import { useEffect, useMemo, useState } from 'react';
import { LuCalendarDays, LuCircleDollarSign, LuSettings2, LuTrendingUp, LuWallet } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard, type FinanceMoney } from '../api/budgets/financeDashboard.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import { formatAmount, formatDate, formatMoney } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { Button, Dialog, Select } from '../design-system/ui/index.ts';

const amount = (value: FinanceMoney | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
export function CfoBudgetOversightPage() {
  const [data, setData] = useState<FinanceBudgetDashboard | null>(null);
  const [years, setYears] = useState<FinancialPeriodRecord[]>([]);
  const [periods, setPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [year, setYear] = useState('');
  const [period, setPeriod] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showPeriodInfo, setShowPeriodInfo] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      systemSettingsApi.loadFinancialYears(controller.signal),
      systemSettingsApi.listFinancialPeriods({ page: 1, kind: 'budget_period', signal: controller.signal }),
    ]).then(([financialYears, budgetPeriods]) => {
      if (controller.signal.aborted) return;
      setYears(financialYears);
      setPeriods(budgetPeriods.results);
      const currentYear = financialYears.find((item) => item.status === 'active') ?? financialYears[0];
      if (currentYear) setYear((current) => current || currentYear.id);
      const currentPeriod = budgetPeriods.results.find((item) => item.status === 'active' && item.parentId === currentYear?.id) ?? budgetPeriods.results.find((item) => item.parentId === currentYear?.id);
      if (currentPeriod) setPeriod(currentPeriod.id);
    }).catch(() => {
      // Budget dashboard remains useful if period setup is unavailable.
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void loadFinanceBudgetDashboard({ financialYear: year || undefined }, controller.signal)
      .then((snapshot) => { if (!controller.signal.aborted) setData(snapshot); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setData(null); setError(reason instanceof Error ? reason.message : 'Budget oversight data could not be loaded.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year]);

  const totals = data?.summary;
  const allocated = amount(totals?.allocated);
  const spent = amount(totals?.spent);
  const remaining = amount(totals?.remaining);
  const utilization = allocated ? Math.round((spent / allocated) * 100) : 0;
  const selectedYear = years.find((item) => item.id === year);
  const yearPeriods = useMemo(() => periods.filter((item) => !item.parentId || item.parentId === year), [periods, year]);
  const selectedPeriod = yearPeriods.find((item) => item.id === period) ?? yearPeriods.find((item) => item.status === 'active') ?? yearPeriods[0];
  const rows = data?.department_budgets ?? [];

  return <DashboardPageLayout eyebrow="Home / Finance / Budget oversight" title="Budget oversight" description="Follow budget use by department and manage the financial year and budget periods." className="cfo-budget-oversight">
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Budget summary">
      {[
        { label: 'Approved budget', value: totals ? formatMoney(allocated) : '—', detail: 'Read from Finance budget data', icon: LuWallet, tone: 'blue' },
        { label: 'Spent', value: totals ? formatMoney(spent) : '—', detail: selectedYear?.name ?? 'Across selected financial years', icon: LuCircleDollarSign, tone: 'green' },
        { label: 'Remaining', value: totals ? formatMoney(remaining) : '—', detail: 'Available to spend', icon: LuTrendingUp, tone: 'violet' },
        { label: 'Budget used', value: totals ? `${utilization}%` : '—', detail: `${rows.length} department${rows.length === 1 ? '' : 's'}`, icon: LuCalendarDays, tone: 'amber' },
      ].map((item) => <article key={item.label} className="flex min-h-[92px] items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className={`grid size-10 shrink-0 place-items-center rounded-lg cfo-budget-icon cfo-budget-icon--${item.tone}`}><item.icon size={18} aria-hidden="true"/></span><div className="min-w-0"><p className="mb-0 text-xs text-muted">{item.label}</p><strong className="block truncate text-base font-bold">{item.value}</strong><small className="block truncate text-xs text-muted">{item.detail}</small></div></article>)}
    </section>

    <section className="grid gap-4">
      <article className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4"><div><h2 className="m-0 text-lg font-semibold">Utilization by department</h2><p className="mb-0 mt-1 text-xs text-muted">Approved budget, spend, remaining balance and utilization</p></div><span className="rounded bg-success-bg px-2 py-1 text-xs font-semibold text-success-text">Live finance data</span></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] table-fixed text-left text-xs">
            <colgroup>
              <col style={{ width: '30%' }} />
              <col style={{ width: '23%' }} />
              <col style={{ width: '15%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '16%' }} />
            </colgroup>
            <thead className="bg-table text-muted">
              <tr>
                {['Department', 'Approved budget (UGX)', 'Spent (UGX)', 'Remaining (UGX)', 'Utilization'].map((label) => (
                  <th
                    key={label}
                    className={`px-4 py-2 font-medium ${['Approved budget (UGX)', 'Spent (UGX)', 'Remaining (UGX)'].includes(label) ? 'text-right' : ''}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const budget = amount(row.allocated);
                const deptSpent = amount(row.spent);
                const deptRemaining = amount(row.remaining);
                const percent = budget ? Math.round((deptSpent / budget) * 100) : 0;
                return (
                  <tr key={`${row.id}-${row.name}`} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 text-left font-semibold">{row.name}</th>
                    <td className="px-4 py-3 text-right tabular-nums">{formatAmount(budget)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatAmount(deptSpent)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatAmount(deptRemaining)}</td>
                    <td className="px-4 py-3">
                      <span className="mb-1 block font-semibold tabular-nums">{percent}%</span>
                      <span className="block h-1.5 overflow-hidden rounded-full bg-table">
                        <i className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(percent, 100))}%` }} />
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted">
                    {loading ? 'Loading department budgets…' : 'No department budget data is available.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </article>
    </section>

    <DataTable
      label="Financial year and periods"
      minWidthClass="min-w-115"
      toolbar={(
        <div className="-m-3 grid gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Financial year &amp; periods</h2>
              <p className="mb-0 mt-1 text-xs text-muted">{selectedYear ? `${selectedYear.name} · ${formatDate(selectedYear.startDate)} to ${formatDate(selectedYear.endDate)}` : 'Manage reporting periods'}</p>
            </div>
            <Button variant="outline" size="sm" iconStart={<LuSettings2 size={14} />} onClick={() => setShowPeriodInfo(true)}>
              Configure financial year &amp; budget periods
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <label className="sr-only" htmlFor="cfo-budget-year">Financial year</label>
            <Select id="cfo-budget-year" value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="">All financial years</option>
              {years.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <span className="inline-flex min-h-10 items-center rounded-control border border-line bg-panel px-3 text-sm font-medium text-content">
              {selectedPeriod?.name ?? 'No period'}
            </span>
          </div>
        </div>
      )}
      rows={yearPeriods}
      rowKey={(item) => item.id}
      empty={{ title: loading ? 'Loading financial periods…' : 'No periods are configured for this financial year.' }}
      columns={[
        { key: 'period', header: 'Period', className: 'font-medium', cell: (item) => item.name },
        { key: 'dates', header: 'Dates', cell: (item) => `${formatDate(item.startDate)} – ${formatDate(item.endDate)}` },
        { key: 'status', header: 'Status', cell: (item) => <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${item.status === 'active' ? 'bg-emerald-50 text-emerald-800' : item.status === 'closed' ? 'bg-slate-100 text-slate-600' : 'bg-sky-50 text-sky-700'}`}>{item.status === 'active' ? 'Open · current' : item.status === 'closed' ? 'Closed' : 'Upcoming'}</span> },
      ]}
    />

    {showPeriodInfo && (
<Dialog open onClose={() => setShowPeriodInfo(false)} title="Financial year &amp; budget periods" description="Configuration is managed by the System Administrator. CFO access is read-only here." footer={<><button type="button" className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white" onClick={() => setShowPeriodInfo(false)}>Done</button></>}>
<dl className="mt-4 grid gap-3 text-sm"><div><dt className="text-xs text-muted">Selected financial year</dt><dd className="m-0 mt-1 font-semibold">{selectedYear?.name ?? 'All financial years'}</dd></div><div><dt className="text-xs text-muted">Selected period</dt><dd className="m-0 mt-1 font-semibold">{selectedPeriod?.name ?? 'No current period selected'}</dd></div></dl>
</Dialog>
)}
  </DashboardPageLayout>;
}
