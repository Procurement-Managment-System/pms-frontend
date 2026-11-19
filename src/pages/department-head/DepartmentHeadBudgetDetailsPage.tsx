import { useState } from 'react';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { BudgetEmptyState, BudgetErrorState, BudgetLoadingState, BudgetPageHeader } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { ItemBudgetsTable } from '../../components/budget-holder/ItemBudgetsTable.tsx';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';
import { SearchInput } from '../../design-system/ui/index.ts';

const metricCopy: Record<BudgetMetric, { title: string; description: string }> = {
  allocation: { title: 'Total budget', description: 'The approved allocation for this department and budget period.' },
  available: { title: 'Available balance', description: 'The approved allocation remaining after reserved commitments.' },
  commitments: { title: 'Commitments', description: 'Amounts reserved by approved and pending department requests.' },
  utilization: { title: 'Budget utilization', description: 'Reserved commitments as a percentage of the approved allocation.' },
};

export function DepartmentHeadBudgetDetailsPage({
  metric,
  dark,
  toggleTheme,
  onBack,
}: {
  metric: BudgetMetric;
  dark: boolean;
  toggleTheme: () => void;
  onBack: () => void;
}) {
  const [search, setSearch] = useState('');
  const { data: budget, loading, error, reload } = useDepartmentBudget();
  const copy = metricCopy[metric];
  const commitments = (budget?.committed ?? 0) + (budget?.pending ?? 0);
  const available = budget?.available ?? (budget?.allocation == null || budget.spent == null ? null : budget.allocation - (budget.committed ?? 0) - budget.spent);
  const values: Record<BudgetMetric, string> = {
    allocation: formatBudgetAmount(budget?.allocation ?? null),
    available: formatBudgetAmount(available),
    commitments: formatBudgetAmount(commitments),
    utilization: budget?.utilizationPercent == null ? '—' : `${Math.round(budget.utilizationPercent)}%`,
  };
  const commitmentsList = (budget?.commitments ?? []).filter((item) =>
    `${item.reference} ${item.requester} ${item.costCentre} ${item.status}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return <DepartmentHeadFrame
    dark={dark}
    toggleTheme={toggleTheme}
    activePage="budgets"
    onReselect={onBack}
    className="dh-budget-page dh-budget-detail-page"
    mainClassName="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5"
  >
        <BudgetPageHeader title={copy.title} onBack={onBack} backLabel="Budgets" />
        {loading && !budget ? <BudgetLoadingState /> : error ? <BudgetErrorState status={error.status} message={error.message} onRetry={reload} /> : budget && <>
          <section className="grid gap-2 rounded-xl border border-line bg-panel p-4 text-content shadow-sm" role="status"><h2 className="m-0 text-[11px] font-medium text-muted">{copy.title}</h2><p className="m-0 max-w-[650px] text-[11px] leading-relaxed text-muted">{copy.description}</p><strong className="text-[22px]">{values[metric]}</strong><p className="m-0 text-[10px] text-muted">{budget.department.name} department · Live requisition data</p>{budget.allocationUnavailableReason && <p className="m-0 text-[10px] text-muted">{budget.allocationUnavailableReason}</p>}</section>
          <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><h2 className="text-[13px]">Related commitments</h2><SearchInput className="max-w-[320px]" aria-label="Search commitments" placeholder="Search request, requester or cost centre" value={search} onValueChange={setSearch} /></div>{commitmentsList.length ? <div className="overflow-x-auto"><table className="w-full text-left text-[10px]"><thead className="bg-table text-muted"><tr>{['Request', 'Requester', 'Cost centre', 'Status', 'Amount', 'Updated'].map((heading) => <th className="px-3 py-2" key={heading}>{heading}</th>)}</tr></thead><tbody>{commitmentsList.map((item) => <tr className="border-t border-line" key={item.id}>{[item.reference, item.requester, item.costCentre, item.status, formatBudgetAmount(item.amount), item.date].map((value, index) => <td className="px-3 py-2" key={index}>{value}</td>)}</tr>)}</tbody></table></div> : <BudgetEmptyState title="No commitments" detail="Submitted and approved requisitions for your department will appear here." />}</div>
          <ItemBudgetsTable financialYear={budget.financialYear?.id} department={String(budget.department.id)} />
        </>}
  </DepartmentHeadFrame>;
}
