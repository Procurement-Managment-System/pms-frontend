import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuChartColumn, LuClock3, LuSearch, LuWallet } from 'react-icons/lu';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { newestFinancialYearsFirst } from '../components/budget-holder/financialYearOptions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import '../styles/budget-holder/allocated-budget.css';
import '../styles/budget-holder/committed-budget.css';

type CommitmentRow = {
  id: string;
  departmentId: number;
  department: string;
  costCentreId: number;
  costCentreCode: string;
  costCentreName: string;
  budgetLine: string;
  allocated: number;
  pending: number | null;
  committed: number | null;
  spent: number | null;
  purchaseOrders: number | null;
};

const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;
const pendingStatus = (value: string) => /pending|submitted|awaiting|in review/i.test(value);
const amountTotal = (items: { amount: number | null }[]) => items.some((item) => item.amount == null)
  ? null
  : items.reduce((sum, item) => sum + (item.amount ?? 0), 0);

export function BudgetHolderCommittedBudgetPage({ onToolbarActionsChange }: {
  onToolbarActionsChange?: (actions: BudgetToolbarActions | null) => void;
}) {
  const [yearId, setYearId] = useState<number>();
  const [periodId, setPeriodId] = useState('');
  const [periodInitializedFor, setPeriodInitializedFor] = useState<number>();
  const [departmentId, setDepartmentId] = useState('');
  const [search, setSearch] = useState('');
  const [periods, setPeriods] = useState<FinancialPeriodRecord[]>([]);
  const [periodsLoading, setPeriodsLoading] = useState(true);
  const [periodError, setPeriodError] = useState('');
  const { budgets, loading, error, retry } = useBudgetHolderBudgets(yearId, periodId || undefined);

  const years = newestFinancialYearsFirst([...new Map(budgets.flatMap((budget) => budget.availableYears ?? []).map((year) => [year.id, year])).values()]);
  const departments = [...new Map(budgets.map((budget) => [budget.department.id, budget.department])).values()]
    .sort((left, right) => left.name.localeCompare(right.name));
  const activeYearId = yearId ?? budgets.find((budget) => budget.financialYear)?.financialYear?.id;
  const yearPeriods = periods.filter((period) => period.kind === 'budget_period' && (activeYearId == null || period.parentId === String(activeYearId)))
    .sort((left, right) => right.startDate.localeCompare(left.startDate));
  const scopedBudgets = useMemo(() => budgets.filter((budget) => !departmentId || String(budget.department.id) === departmentId), [budgets, departmentId]);

  useEffect(() => {
    const controller = new AbortController();
    setPeriodsLoading(true);
    setPeriodError('');
    async function loadPeriods() {
      const loaded: FinancialPeriodRecord[] = [];
      for (let page = 1; ; page += 1) {
        const result = await systemSettingsApi.listFinancialPeriods({ page, kind: 'budget_period', signal: controller.signal });
        loaded.push(...result.results);
        if (!result.next) return loaded;
      }
    }
    void loadPeriods()
      .then((loaded) => { if (!controller.signal.aborted) setPeriods(loaded); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setPeriodError(reason instanceof Error ? reason.message : 'Budget periods could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setPeriodsLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (activeYearId == null || periodsLoading || periodInitializedFor === activeYearId) return;
    const available = periods.filter((period) => period.parentId === String(activeYearId))
      .sort((left, right) => right.startDate.localeCompare(left.startDate));
    const current = available.find((period) => period.status === 'active') ?? available[0];
    setPeriodId(current?.id ?? '');
    setPeriodInitializedFor(activeYearId);
  }, [activeYearId, periodInitializedFor, periods, periodsLoading]);

  const allRows = useMemo<CommitmentRow[]>(() => scopedBudgets.flatMap((budget) =>
    (budget.costCenters ?? []).map((center) => {
      const centerCommitments = budget.commitments.filter((item) =>
        item.costCentre.trim().toLowerCase() === center.name.trim().toLowerCase() ||
        item.costCentre.trim().toLowerCase() === center.code.trim().toLowerCase());
      const pendingItems = centerCommitments.filter((item) => pendingStatus(item.status));
      const committedItems = centerCommitments.filter((item) => !pendingStatus(item.status));
      const lineNames = [...new Set(center.lines.map((line) => [line.code, line.name].filter(Boolean).join(' · ')))];
      const singleCostCentre = (budget.costCenters ?? []).length === 1;
      return {
        id: `${budget.department.id}-${center.id}`,
        departmentId: budget.department.id,
        department: budget.department.name,
        costCentreId: center.id,
        costCentreCode: center.code,
        costCentreName: center.name,
        budgetLine: lineNames.join(', ') || '—',
        allocated: center.allocated,
        pending: pendingItems.length ? amountTotal(pendingItems) : budget.pending ? null : 0,
        committed: committedItems.length ? amountTotal(committedItems) : budget.committed ? null : 0,
        spent: singleCostCentre ? budget.spent ?? null : null,
        purchaseOrders: null,
      };
    }),
  ), [scopedBudgets]);

  const rows = useMemo(() => allRows.filter((row) =>
    `${row.costCentreCode} ${row.costCentreName} ${row.department} ${row.budgetLine}`.toLowerCase().includes(search.trim().toLowerCase())), [allRows, search]);

  const committed = scopedBudgets.reduce((sum, budget) => sum + budget.committed, 0);
  const pendingApproval = scopedBudgets.reduce((sum, budget) => sum + (budget.pending ?? 0), 0);
  const allocated = scopedBudgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const utilization = allocated && scopedBudgets.length && scopedBudgets.every((budget) => budget.utilizationPercent != null)
    ? scopedBudgets.reduce((sum, budget) => sum + (budget.utilizationPercent ?? 0) * (budget.allocation ?? 0), 0) / allocated
    : null;

  const exportCsv = useCallback(() => {
    const content = [
      ['Cost Centre', 'Department', 'Budget Line', 'Allocated (UGX)', 'Pending Approval (UGX)', 'Committed (UGX)', 'Spent (UGX)', 'Purchase Orders'],
      ...rows.map((row) => [row.costCentreCode, row.department, row.budgetLine, row.allocated, row.pending ?? '', row.committed ?? '', row.spent ?? '', row.purchaseOrders ?? '']),
    ].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-holder-committed-budget.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [rows]);

  useEffect(() => {
    onToolbarActionsChange?.({ refresh: retry, exportCsv, refreshing: loading, exportDisabled: false });
    return () => onToolbarActionsChange?.(null);
  }, [exportCsv, loading, onToolbarActionsChange, retry, rows.length]);

  const displayedDepartment = departments.find((item) => String(item.id) === departmentId)?.name;

  return <DashboardPageLayout eyebrow="Budget / Committed Budget" title="Committed Budget" description="Only confirmed purchase orders count as committed; approved requisitions remain uncommitted." controls={<div className="bha-controls">
    <label>Financial Year<select value={yearId ?? ''} onChange={(event) => { setYearId(event.target.value ? Number(event.target.value) : undefined); setPeriodInitializedFor(undefined); }}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label>
    <label>Budget Period<select value={periodId} onChange={(event) => setPeriodId(event.target.value)} disabled={periodsLoading}><option value="">All periods</option>{yearPeriods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}</select></label>
    <label>Department<select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); }}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
  </div>}>
    {(error || periodError) && <p role="alert" className="bha-empty">{error || periodError}</p>}
    <section className="bha-summary bhc-summary" aria-label="Committed budget summary">
      <BudgetMetricCard label="Committed budget" value={loading ? 'Loading…' : money(committed)} detail="Confirmed purchase orders only" icon={LuWallet} tone="green" />
      <BudgetMetricCard label="Pending approval" value={loading ? 'Loading…' : money(pendingApproval)} detail="Requests not yet committed" icon={LuClock3} tone="amber" />
      <BudgetMetricCard label="Utilisation" value={loading ? 'Loading…' : utilization == null ? '—' : `${utilization.toFixed(0)}%`} detail="Committed plus spent against allocated" icon={LuChartColumn} tone="violet" />
    </section>
    <section className="bha-table-panel" aria-label="Committed budget by cost centre">
      <div className="bha-filters">
        <label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost centre or budget line…" aria-label="Search cost centre or budget line"/></label>
      </div>
      <div className="overflow-x-auto"><table className="bha-table bhc-table"><thead><tr><th>Cost Centre</th><th>Department</th><th>Budget Line</th><th>Allocated</th><th>Pending Approval</th><th>Committed</th><th>Spent</th><th>Purchase Orders</th></tr></thead><tbody>
        {rows.map((row) => <tr key={row.id}>
          <td><strong className="bha-code">{row.costCentreCode}</strong><small className="bha-secondary">{row.costCentreName}</small></td>
          <td>{row.department}</td><td>{row.budgetLine}</td><td>{money(row.allocated)}</td>
          <td>{row.pending == null ? '—' : money(row.pending)}</td><td>{row.committed == null ? '—' : money(row.committed)}</td>
          <td>{row.spent == null ? '—' : money(row.spent)}</td><td>{row.purchaseOrders == null ? '—' : row.purchaseOrders}</td>
        </tr>)}
        {!loading && !rows.length && <tr><td colSpan={8} className="bha-empty">{error || 'No cost centre commitments are available.'}</td></tr>}
      </tbody></table></div>
      <footer><span>Showing {rows.length} cost centre{rows.length === 1 ? '' : 's'}</span><span>{budgets[0]?.financialYear?.name ?? 'Current financial year'}{periodId ? ` · ${yearPeriods.find((period) => period.id === periodId)?.name ?? ''}` : ''}{displayedDepartment ? ` · ${displayedDepartment}` : ''}</span></footer>
    </section>
    <p className="bhc-data-note">Approved requisitions do not count as commitments. Confirmed PO records are not yet exposed by the connected budget service, so committed totals remain zero until Procurement PO tracking is connected.</p>
  </DashboardPageLayout>;
}
