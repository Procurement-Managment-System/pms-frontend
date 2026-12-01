import { useState } from 'react';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { BudgetEmptyState, BudgetPageHeader, BudgetSummaryCards } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { DepartmentBudgetSnapshot } from '../../api/budgets/budgetTypes.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { SearchInput } from '../../design-system/ui/index.ts';
import { Pagination } from '../../design-system/data/Pagination.tsx';

const COMMITMENTS_PAGE_SIZE = 5;

function BudgetCommitmentsTable({
  items,
  total,
  page,
  pageCount,
  onPageChange,
}: {
  items: DepartmentBudgetSnapshot['commitments'];
  total: number;
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  const firstRecord = (page - 1) * COMMITMENTS_PAGE_SIZE + 1;
  const lastRecord = Math.min(page * COMMITMENTS_PAGE_SIZE, total);
  return <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm">
    <div className="border-b border-line px-4 py-3"><h2 className="m-0 text-[13px] font-bold">Commitments</h2><p className="mb-0 mt-1 text-[10px] text-muted">Approved and pending requests reserving department funds</p></div>
    <div className="w-full overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-[10px]">
      <thead><tr className="bg-table text-[9px] font-semibold uppercase tracking-wide text-muted">{['Request', 'Cost centre', 'Requester', 'Status', 'Reserved', 'Updated'].map((heading) => <th className="whitespace-nowrap px-3 py-2.5" key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr className="border-t border-line align-middle text-muted" key={item.id}>
        <td className="whitespace-normal px-3 py-2.5"><strong className="block text-content">{item.reference}</strong><small className="mt-0.5 block text-subtle">{item.title}</small></td>
        <td className="px-3 py-2.5">{item.costCentre}</td><td className="px-3 py-2.5">{item.requester}</td>
        <td className="px-3 py-2.5"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${item.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'}`}>{item.status}</span></td>
        <td className="px-3 py-2.5">{formatMoney(item.amount)}</td><td className="whitespace-nowrap px-3 py-2.5">{formatDate(item.date)}</td>
      </tr>)}</tbody>
    </table></div>
    <footer className="flex flex-col gap-2 border-t border-line px-3 py-2 text-[10px] text-muted sm:flex-row sm:items-center sm:justify-between">
      <span aria-live="polite">Showing {firstRecord}–{lastRecord} of {total} commitments</span>
      <Pagination page={page} pageCount={pageCount} onPageChange={onPageChange} label="Commitment pages" showLabels />
    </footer>
  </section>;
}

export function DepartmentHeadBudgetsPage({
  dark,
  toggleTheme,
  onBack,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onBack: () => void;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data: budget, loading, error, reload } = useDepartmentBudget();
  const commitmentTotal = budget ? budget.committed + (budget.pending ?? 0) : null;
  const available = budget?.available ?? null;
  const utilization = budget?.utilizationPercent ?? null;
  const filteredCommitments = (budget?.commitments ?? []).filter((item) => `${item.reference} ${item.title} ${item.requester} ${item.costCentre}`.toLowerCase().includes(search.trim().toLowerCase()));
  const pageCount = Math.max(1, Math.ceil(filteredCommitments.length / COMMITMENTS_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageCommitments = filteredCommitments.slice(
    (currentPage - 1) * COMMITMENTS_PAGE_SIZE,
    currentPage * COMMITMENTS_PAGE_SIZE,
  );

  return <DepartmentHeadFrame
    dark={dark}
    toggleTheme={toggleTheme}
    activePage="budgets"
    className="dh-budget-page"
    mainClassName="purchase-main department-head-requests dh-budget-preview flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-4"
  >
        <BudgetPageHeader title="Department budgets" departmentName={budget ? `${budget.department.name} · ${budget.financialYear?.name ?? 'Current financial year'}` : undefined} onBack={onBack} backLabel="Back" />
        <section className="dh-budget-preview-note" role={error ? "alert" : "status"}><span>{loading ? "Loading department budget..." : error ? error.message : budget?.allocationUnavailableReason || "Live approved department budget"}</span><button type="button" onClick={reload} disabled={loading}>Refresh</button></section>
        <BudgetSummaryCards allocation={budget?.allocation ?? null} available={available} commitments={commitmentTotal} utilization={utilization} />
        <div className="dh-budget-commitments-toolbar"><div><h2>Commitment activity</h2><p>{budget ? `${budget.commitments.length} budget reservations and requests` : 'Budget activity unavailable'}</p></div><SearchInput value={search} onValueChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search request, requester or cost centre" aria-label="Search commitments" /></div>
        {filteredCommitments.length ? <BudgetCommitmentsTable items={pageCommitments} total={filteredCommitments.length} page={currentPage} pageCount={pageCount} onPageChange={setPage} /> : <BudgetEmptyState title="No matching commitments" detail="Try a different request, requester or cost centre search." />}
  </DepartmentHeadFrame>;
}
