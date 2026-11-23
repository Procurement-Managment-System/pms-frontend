import { csvCell } from '../api/reports/spreadsheetCells.ts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuChartColumn, LuClock3, LuWallet } from 'react-icons/lu';
import { BudgetMetricCard } from '../components/budget-holder/BudgetMetricCard.tsx';
import { newestFinancialYearsFirst } from '../components/budget-holder/financialYearOptions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import type { BudgetToolbarActions } from '../components/budget-holder/BudgetToolbarActions.ts';
import { useBudgetHolderBudgets } from '../hooks/budget-holder/useBudgetHolderBudgets.ts';
import { systemSettingsApi, type FinancialPeriodRecord } from '../api/settings/systemSettings.ts';
import '../styles/budget-holder/allocated-budget.css';
import '../styles/budget-holder/committed-budget.css';
import { formatMoney } from '../lib/format/index.ts';
import { DataTable } from '../components/data/index.ts';
import { SearchInput, SearchableSelect } from '../design-system/ui/index.ts';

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
    ].map((line) => line.map(csvCell).join(',')).join('\r\n');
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
    <label>Financial Year<SearchableSelect value={yearId ?? ''} onChange={(event) => { setYearId(event.target.value ? Number(event.target.value) : undefined); setPeriodInitializedFor(undefined); }}><option value="">Current financial year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</SearchableSelect></label>
    <label>Budget Period<SearchableSelect value={periodId} onChange={(event) => setPeriodId(event.target.value)} disabled={periodsLoading}><option value="">All periods</option>{yearPeriods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}</SearchableSelect></label>
    <label>Department<SearchableSelect value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); }}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</SearchableSelect></label>
  </div>}>
    {(error || periodError) && <p role="alert" className="bha-empty">{error || periodError}</p>}
    <section className="bha-summary bhc-summary" aria-label="Committed budget summary">
      <BudgetMetricCard label="Committed budget" value={loading ? 'Loading…' : formatMoney(committed)} detail="Confirmed purchase orders only" icon={LuWallet} tone="green" />
      <BudgetMetricCard label="Pending approval" value={loading ? 'Loading…' : formatMoney(pendingApproval)} detail="Requests not yet committed" icon={LuClock3} tone="amber" />
      <BudgetMetricCard label="Utilisation" value={loading ? 'Loading…' : utilization == null ? '—' : `${utilization.toFixed(0)}%`} detail="Committed plus spent against allocated" icon={LuChartColumn} tone="violet" />
    </section>
    <DataTable
      label="Committed budget by cost centre"
      minWidthClass="min-w-220"
      loading={loading}
      toolbar={<div className="max-w-sm"><SearchInput value={search} onValueChange={setSearch} placeholder="Search cost centre or budget line…" aria-label="Search cost centre or budget line" /></div>}
      rows={rows}
      rowKey={(row) => row.id}
      empty={{ title: error || 'No cost centre commitments are available.' }}
      summary={`Showing ${rows.length} cost centre${rows.length === 1 ? '' : 's'}`}
      footerNote={`${budgets[0]?.financialYear?.name ?? 'Current financial year'}${periodId ? ` · ${yearPeriods.find((period) => period.id === periodId)?.name ?? ''}` : ''}${displayedDepartment ? ` · ${displayedDepartment}` : ''}`}
      columns={[
        { key: 'cost-centre', header: 'Cost Centre', cell: (row) => <><strong className="block text-content">{row.costCentreCode}</strong><small className="text-muted">{row.costCentreName}</small></> },
        { key: 'department', header: 'Department', cell: (row) => row.department },
        { key: 'budget-line', header: 'Budget Line', cell: (row) => row.budgetLine },
        { key: 'allocated', header: 'Allocated', align: 'end', cell: (row) => formatMoney(row.allocated) },
        { key: 'pending', header: 'Pending Approval', align: 'end', cell: (row) => row.pending == null ? '—' : formatMoney(row.pending) },
        { key: 'committed', header: 'Committed', align: 'end', className: 'font-semibold', cell: (row) => row.committed == null ? '—' : formatMoney(row.committed) },
        { key: 'spent', header: 'Spent', align: 'end', cell: (row) => row.spent == null ? '—' : formatMoney(row.spent) },
        { key: 'purchase-orders', header: 'Purchase Orders', align: 'end', cell: (row) => row.purchaseOrders == null ? '—' : row.purchaseOrders },
      ]}
    />
    <p className="bhc-data-note">Approved requisitions do not count as commitments. Confirmed PO records are not yet exposed by the connected budget service, so committed totals remain zero until Procurement PO tracking is connected.</p>
  </DashboardPageLayout>;
}
