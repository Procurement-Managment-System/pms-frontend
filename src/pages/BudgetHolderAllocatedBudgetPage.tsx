import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuChartColumn, LuSearch, LuWallet } from 'react-icons/lu';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { ItemBudgetsTable } from '../components/budget-holder/ItemBudgetsTable.tsx';
import { newestFinancialYearsFirst } from '../components/budget-holder/financialYearOptions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import '../styles/budget-holder/allocated-budget.css';

type AllocationRow = {
  id: string;
  costCentreId: number;
  costCentreCode: string;
  costCentreName: string;
  departmentId: number;
  department: string;
  departmentAllocation: number;
  budgetLineCode: string;
  budgetLineName: string;
  description: string;
  allocated: number;
};

const money = (value: number) => `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value)}`;

export function BudgetHolderAllocatedBudgetPage({ onToolbarActionsChange }: {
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
  const visibleBudgets = budgets.filter((budget) => !departmentId || String(budget.department.id) === departmentId);

  useEffect(() => {
    const controller = new AbortController();
    setPeriodsLoading(true);
    setPeriodError('');
    async function loadPeriods() {
      const loaded: FinancialPeriodRecord[] = [];
      for (let page = 1; ; page += 1) {
        const response = await systemSettingsApi.listFinancialPeriods({ page, kind: 'budget_period', signal: controller.signal });
        loaded.push(...response.results);
        if (!response.next) return loaded;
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

  const allRows = useMemo<AllocationRow[]>(() => visibleBudgets.flatMap((budget) =>
    (budget.costCenters ?? []).flatMap((center) => {
      const base = {
        costCentreId: center.id,
        costCentreCode: center.code,
        costCentreName: center.name,
        departmentId: budget.department.id,
        department: budget.department.name,
        departmentAllocation: budget.allocation ?? 0,
      };
      if (center.lines.length) {
        return center.lines.map((line) => ({
          ...base,
          id: `${budget.department.id}-${center.id}-${line.id}`,
          budgetLineCode: line.code,
          budgetLineName: line.name,
          description: center.description || line.gl_code || '—',
          allocated: line.amount,
        }));
      }
      return [{
        ...base,
        id: `${budget.department.id}-${center.id}`,
        budgetLineCode: '',
        budgetLineName: '',
        description: center.description || '—',
        allocated: center.allocated,
      }];
    }),
  ), [visibleBudgets]);

  const rows = useMemo(() => allRows.filter((row) =>
    `${row.costCentreCode} ${row.costCentreName} ${row.department} ${row.budgetLineCode} ${row.budgetLineName} ${row.description}`.toLowerCase().includes(search.trim().toLowerCase())), [allRows, search]);

  const allocated = allRows.reduce((sum, row) => sum + row.allocated, 0);
  const departmentAllocationTotal = visibleBudgets.reduce((sum, budget) => sum + (budget.allocation ?? 0), 0);
  const share = departmentAllocationTotal ? (allocated / departmentAllocationTotal) * 100 : 0;
  const subtotals = [...rows.reduce((groups, row) => {
    const group = groups.get(row.departmentId) ?? { department: row.department, amount: 0, allocation: row.departmentAllocation };
    group.amount += row.allocated;
    groups.set(row.departmentId, group);
    return groups;
  }, new Map<number, { department: string; amount: number; allocation: number }>())].map(([id, group]) => ({ id, ...group }));

  const exportCsv = useCallback(() => {
    const content = [
      ['Cost Centre Code', 'Cost Centre', 'Department', 'Budget Line Code', 'Budget Line', 'Description', 'Allocated (UGX)', '% of Department Allocation'],
      ...rows.map((row) => [row.costCentreCode, row.costCentreName, row.department, row.budgetLineCode, row.budgetLineName, row.description, row.allocated, row.departmentAllocation ? `${((row.allocated / row.departmentAllocation) * 100).toFixed(1)}%` : '']),
    ].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-holder-allocated-budget.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [rows]);

  useEffect(() => {
    onToolbarActionsChange?.({ refresh: retry, exportCsv, refreshing: loading, exportDisabled: false });
    return () => onToolbarActionsChange?.(null);
  }, [exportCsv, loading, onToolbarActionsChange, retry, rows.length]);

  return <DashboardPageLayout eyebrow="Budget / Allocated Budget" title="Allocated Budget" description="View approved allocations for your assigned departments." controls={<div className="bha-controls">
      <label>Financial Year<select value={yearId ?? ''} onChange={(event) => { setYearId(event.target.value ? Number(event.target.value) : undefined); setPeriodInitializedFor(undefined); }}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label>
      <label>Budget Period<select value={periodId} onChange={(event) => setPeriodId(event.target.value)} disabled={periodsLoading}><option value="">All periods</option>{yearPeriods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}</select></label>
      <label>Department<select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); }}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
    </div>}>
    {(error || periodError) && <p role="alert" className="bha-empty">{error || periodError}</p>}
    <section className="bha-summary" aria-label="Allocation summary">
      <BudgetMetricCard label="Allocated budget" value={loading ? 'Loading…' : money(allocated)} detail="Across selected departments" icon={LuWallet} tone="blue" />
      <BudgetMetricCard label="Share of allocation" value={departmentAllocationTotal ? `${share.toFixed(1)}%` : '—'} detail="Used by selected cost centres" icon={LuChartColumn} tone="violet" />
    </section>
    <section className="bha-table-panel" aria-label="Cost centre allocations">
      <div className="bha-filters">
        <label className="bha-search"><LuSearch size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cost centre or budget line…" aria-label="Search cost centre or budget line"/></label>
      </div>
      <div className="overflow-x-auto"><table className="bha-table"><thead><tr><th>Cost Centre</th><th>Department</th><th>Budget Line</th><th>Description</th><th>Allocated</th><th>% of Department Allocation</th></tr></thead><tbody>
        {rows.map((row) => {
          const percent = row.departmentAllocation ? (row.allocated / row.departmentAllocation) * 100 : 0;
          return <tr key={row.id}><td><strong className="bha-code">{row.costCentreCode}</strong><small className="bha-secondary">{row.costCentreName}</small></td><td>{row.department}</td><td>{row.budgetLineCode ? <><strong>{row.budgetLineCode}</strong><small className="bha-secondary">{row.budgetLineName}</small></> : '—'}</td><td>{row.description}</td><td>{money(row.allocated)}</td><td><div className="bha-progress"><span><i style={{ width: `${Math.min(100, percent)}%` }}/></span><b>{percent.toFixed(1)}%</b></div></td></tr>;
        })}
        {subtotals.map((group) => {
          const percent = group.allocation ? (group.amount / group.allocation) * 100 : 0;
          return <tr key={`total-${group.id}`} className="bha-total-row"><td colSpan={4}>Total, {group.department}</td><td>{money(group.amount)}</td><td>{percent.toFixed(1)}%</td></tr>;
        })}
        {!loading && !rows.length && <tr><td colSpan={6} className="bha-empty">{error || 'No cost centre allocations are available.'}</td></tr>}
      </tbody></table></div>
      <footer>Showing {rows.length} allocation line{rows.length === 1 ? '' : 's'} <span>{budgets[0]?.financialYear?.name ?? 'Current financial year'}{periodId ? ` · ${yearPeriods.find((period) => period.id === periodId)?.name ?? ''}` : ''}</span></footer>
    </section>
    <ItemBudgetsTable financialYear={activeYearId} department={departmentId} budgetPeriod={periodId} />
  </DashboardPageLayout>;
}
