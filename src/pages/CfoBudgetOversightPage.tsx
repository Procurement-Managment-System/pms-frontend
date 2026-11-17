import { useEffect, useMemo, useState } from 'react';
import { LuCalendarDays, LuCircleDollarSign, LuRefreshCw, LuSettings2, LuTrendingUp, LuWallet, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard, type FinanceMoney } from '../api/budgets/financeDashboard.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import { formatUGX } from '../utils/currency.ts';

const amount = (value: FinanceMoney | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const numberFormat = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });
const dateLabel = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

export function CfoBudgetOversightPage() {
  const [data, setData] = useState<FinanceBudgetDashboard | null>(null);
  const [years, setYears] = useState<FinancialPeriodRecord[]>([]);
  const [periods, setPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [year, setYear] = useState('');
  const [period, setPeriod] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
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
      if (!year && currentYear) setYear(currentYear.id);
      const currentPeriod = budgetPeriods.results.find((item) => item.status === 'active' && item.parentId === currentYear?.id) ?? budgetPeriods.results.find((item) => item.parentId === currentYear?.id);
      if (currentPeriod) setPeriod(currentPeriod.id);
    }).catch(() => {
      // Budget dashboard remains useful if period setup is unavailable.
    });
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void loadFinanceBudgetDashboard({ financialYear: year || undefined }, controller.signal)
      .then((snapshot) => { if (!controller.signal.aborted) setData(snapshot); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setData(null); setError(reason instanceof Error ? reason.message : 'Budget oversight data could not be loaded.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [year, refreshKey]);

  const totals = data?.summary;
  const allocated = amount(totals?.allocated);
  const spent = amount(totals?.spent);
  const remaining = amount(totals?.remaining);
  const utilization = allocated ? Math.round((spent / allocated) * 100) : 0;
  const selectedYear = years.find((item) => item.id === year);
  const yearPeriods = useMemo(() => periods.filter((item) => !item.parentId || item.parentId === year), [periods, year]);
  const selectedPeriod = yearPeriods.find((item) => item.id === period) ?? yearPeriods.find((item) => item.status === 'active') ?? yearPeriods[0];
  const rows = data?.department_budgets ?? [];

  return <DashboardPageLayout eyebrow="Home / Finance / Budget oversight" title="Budget oversight" description="Follow budget use by department and manage the financial year and budget periods." className="cfo-budget-oversight" controls={<div className="flex flex-wrap items-center gap-2"><label className="sr-only" htmlFor="cfo-budget-year">Financial year</label><select id="cfo-budget-year" className="min-h-9 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content" value={year} onChange={(event) => setYear(event.target.value)}><option value="">All financial years</option>{years.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><span className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content">{selectedPeriod?.name ?? "No period"}</span><button type="button" className="cfo-refresh-button inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}><LuRefreshCw size={14} aria-hidden="true"/>Refresh</button></div>}>
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Budget summary">
      {[
        { label: 'Approved budget', value: totals ? formatUGX(allocated) : '—', detail: 'Read from Finance budget data', icon: LuWallet, tone: 'blue' },
        { label: 'Spent', value: totals ? formatUGX(spent) : '—', detail: selectedYear?.name ?? 'Across selected financial years', icon: LuCircleDollarSign, tone: 'green' },
        { label: 'Remaining', value: totals ? formatUGX(remaining) : '—', detail: 'Available to spend', icon: LuTrendingUp, tone: 'violet' },
        { label: 'Budget used', value: totals ? `${utilization}%` : '—', detail: `${rows.length} department${rows.length === 1 ? '' : 's'}`, icon: LuCalendarDays, tone: 'amber' },
      ].map((item) => <article key={item.label} className="flex min-h-[92px] items-center gap-3 rounded-xl border border-line bg-panel p-4"><span className={`grid size-10 shrink-0 place-items-center rounded-lg cfo-budget-icon cfo-budget-icon--${item.tone}`}><item.icon size={18} aria-hidden="true"/></span><div className="min-w-0"><p className="mb-0 text-xs text-muted">{item.label}</p><strong className="block truncate text-base font-bold">{item.value}</strong><small className="block truncate text-[10px] text-muted">{item.detail}</small></div></article>)}
    </section>

    <section className="grid gap-4">
      <article className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3"><div><h2 className="m-0 text-sm font-semibold">Utilization by department</h2><p className="mb-0 mt-1 text-[10px] text-muted">Approved budget, spend, remaining balance and utilization</p></div><span className="rounded bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-800">Live finance data</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead className="bg-table text-[10px] text-muted"><tr>{['Department', 'Approved budget (UGX)', 'Spent (UGX)', 'Remaining (UGX)', 'Utilization'].map((label) => <th key={label} className="px-4 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{rows.map((row) => { const budget = amount(row.allocated); const deptSpent = amount(row.spent); const deptRemaining = amount(row.remaining); const percent = budget ? Math.round(deptSpent / budget * 100) : 0; return <tr key={`${row.id}-${row.name}`} className="border-t border-line"><th scope="row" className="px-4 py-3 font-semibold">{row.name}</th><td className="px-4 py-3">{numberFormat.format(budget)}</td><td className="px-4 py-3">{numberFormat.format(deptSpent)}</td><td className="px-4 py-3">{numberFormat.format(deptRemaining)}</td><td className="min-w-32 px-4 py-3"><span className="mb-1 block font-semibold">{percent}%</span><span className="block h-1.5 overflow-hidden rounded-full bg-slate-100"><i className="block h-full rounded-full bg-sky-600" style={{ width: `${Math.max(0, Math.min(percent, 100))}%` }}/></span></td></tr>; })}{!rows.length && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">{loading ? 'Loading department budgets…' : 'No department budget data is available.'}</td></tr>}</tbody></table></div>
      </article>
    </section>

    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-label="Financial year and periods"><div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><h2 className="m-0 text-sm font-semibold">Financial year &amp; periods</h2><p className="mb-0 mt-1 text-[10px] text-muted">{selectedYear ? `${selectedYear.name} · ${dateLabel(selectedYear.startDate)} to ${dateLabel(selectedYear.endDate)}` : 'Manage reporting periods'}</p></div><button type="button" className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface" onClick={() => setShowPeriodInfo(true)}><LuSettings2 className="mr-1 inline" size={13} aria-hidden="true"/>Configure financial year &amp; budget periods</button></div><div className="overflow-x-auto"><table className="w-full min-w-[460px] text-left text-xs"><thead className="bg-table text-[10px] text-muted"><tr><th className="px-4 py-2 font-medium">Period</th><th className="px-4 py-2 font-medium">Dates</th><th className="px-4 py-2 font-medium">Status</th></tr></thead><tbody>{yearPeriods.map((item) => <tr key={item.id} className="border-t border-line"><th scope="row" className="px-4 py-2.5 font-medium">{item.name}</th><td className="px-4 py-2.5">{dateLabel(item.startDate)} – {dateLabel(item.endDate)}</td><td className="px-4 py-2.5"><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${item.status === 'active' ? 'bg-emerald-50 text-emerald-800' : item.status === 'closed' ? 'bg-slate-100 text-slate-600' : 'bg-sky-50 text-sky-700'}`}>{item.status === 'active' ? 'Open · current' : item.status === 'closed' ? 'Closed' : 'Upcoming'}</span></td></tr>)}{!yearPeriods.length && <tr><td colSpan={3} className="px-4 py-6 text-center text-muted">{loading ? 'Loading financial periods…' : 'No periods are configured for this financial year.'}</td></tr>}</tbody></table></div></section>

    {showPeriodInfo && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowPeriodInfo(false); }}><section role="dialog" aria-modal="true" aria-labelledby="cfo-period-dialog-title" className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 shadow-xl"><div className="flex items-start justify-between gap-4"><div><h2 id="cfo-period-dialog-title" className="m-0 text-lg font-semibold">Financial year &amp; budget periods</h2><p className="mb-0 mt-2 text-sm text-muted">Configuration is managed by the System Administrator. CFO access is read-only here.</p></div><button type="button" aria-label="Close" className="rounded-md p-1 text-muted hover:bg-surface" onClick={() => setShowPeriodInfo(false)}><LuX size={18}/></button></div><dl className="mt-4 grid gap-3 text-sm"><div><dt className="text-xs text-muted">Selected financial year</dt><dd className="m-0 mt-1 font-semibold">{selectedYear?.name ?? 'All financial years'}</dd></div><div><dt className="text-xs text-muted">Selected period</dt><dd className="m-0 mt-1 font-semibold">{selectedPeriod?.name ?? 'No current period selected'}</dd></div></dl><div className="mt-5 flex justify-end"><button type="button" className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white" onClick={() => setShowPeriodInfo(false)}>Done</button></div></section></div>}
  </DashboardPageLayout>;
}
