import { useMemo, useState } from 'react';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { DepartmentHeadFrame } from '../../components/layout/DepartmentHeadFrame.tsx';
import { BudgetEmptyState, BudgetPageHeader, BudgetSummaryCards, BudgetUtilizationProgress } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { DepartmentBudgetSnapshot } from '../../api/budgets/budgetTypes.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { SearchInput } from '../../design-system/ui/index.ts';
import { Pagination } from '../../design-system/data/Pagination.tsx';

const PAGE_SIZE = 5;
type BudgetTab = 'cost-centres' | 'commitments';
type CommitmentFilter = 'All' | 'Approved' | 'Submitted';

function BudgetCommitmentsTable({ items, total, page, pageCount, onPageChange }: {
  items: DepartmentBudgetSnapshot['commitments']; total: number; page: number; pageCount: number; onPageChange: (page: number) => void;
}) {
  const firstRecord = (page - 1) * PAGE_SIZE + 1;
  const lastRecord = Math.min(page * PAGE_SIZE, total);
  return <section className="dh-budget-table-panel min-w-0 overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm">
    <div className="w-full overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-[10px]">
      <thead><tr className="bg-table text-[9px] font-semibold tracking-wide text-muted">{['Request', 'Cost centre', 'Requester', 'Status', 'Reserved (UGX)', 'Updated'].map((heading) => <th className="whitespace-nowrap px-3 py-2" key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr className="border-t border-line align-middle text-muted" key={item.id}>
        <td className="whitespace-normal px-3 py-2"><strong className="block text-content">{item.reference}</strong><small className="mt-0.5 block text-subtle">{item.title}</small></td>
        <td className="px-3 py-2">{item.costCentre}</td><td className="px-3 py-2">{item.requester}</td>
        <td className="px-3 py-2"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${item.status.toLowerCase() === 'approved' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'}`}>{item.status}</span></td>
        <td className="px-3 py-2">{formatMoney(item.amount)}</td><td className="whitespace-nowrap px-3 py-2">{formatDate(item.date)}</td>
      </tr>)}</tbody>
    </table></div>
    <footer className="flex flex-col gap-2 border-t border-line px-3 py-2 text-[10px] text-muted sm:flex-row sm:items-center sm:justify-between">
      <span aria-live="polite">Showing {firstRecord}–{lastRecord} of {total} commitments</span>
      <Pagination page={page} pageCount={pageCount} onPageChange={onPageChange} label="Commitment pages" showLabels />
    </footer>
  </section>;
}

function CostCentresTable({ budget, search, page, onPageChange }: { budget: DepartmentBudgetSnapshot; search: string; page: number; onPageChange: (page: number) => void }) {
  const centers = budget.costCenters ?? [];
  const needle = search.trim().toLowerCase();
  const rows = centers.filter((center) => `${center.code} ${center.name}`.toLowerCase().includes(needle));
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstRecord = rows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const lastRecord = Math.min(currentPage * PAGE_SIZE, rows.length);
  return <section className="dh-budget-table-panel min-w-0 overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm">
    {rows.length ? <><div className="w-full overflow-x-auto"><table className="w-full min-w-[680px] border-collapse text-left text-[10px]">
      <thead><tr className="bg-table text-[9px] font-semibold tracking-wide text-muted">{['Cost centres', 'Allocated (UGX)', 'Spent (UGX)', 'Reserved (UGX)', 'Available (UGX)', 'Budget used'].map((heading) => <th className="whitespace-nowrap px-3 py-2" key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{pageRows.map((center) => {
        const reserved = budget.commitments.filter((item) => item.costCentre.trim().toLowerCase() === center.name.trim().toLowerCase() && item.status.toLowerCase() !== 'rejected').reduce((sum, item) => sum + (item.amount ?? 0), 0);
        const available = center.allocated - reserved;
        const utilization = center.allocated > 0 ? (reserved / center.allocated) * 100 : null;
        return <tr className="border-t border-line align-middle text-muted" key={center.id}>
          <td className="px-3 py-2"><strong className="block text-content">{center.name}</strong><small className="text-subtle">{center.code}</small></td>
          <td className="px-3 py-2">{formatMoney(center.allocated)}</td><td className="px-3 py-2">—</td><td className="px-3 py-2">{formatMoney(reserved)}</td><td className="px-3 py-2 font-semibold text-content">{formatMoney(available)}</td>
          <td className="min-w-[120px] px-3 py-2"><BudgetUtilizationProgress value={utilization} /></td>
        </tr>;
      })}</tbody>
    </table></div><footer className="flex flex-col gap-2 border-t border-line px-3 py-2 text-[10px] text-muted sm:flex-row sm:items-center sm:justify-between"><span aria-live="polite">Showing {firstRecord}–{lastRecord} of {rows.length} cost centres</span><Pagination page={currentPage} pageCount={pageCount} onPageChange={onPageChange} label="Cost centre pages" showLabels /></footer></> : <BudgetEmptyState title={needle ? 'No matching cost centres' : 'No cost centres'} detail={needle ? 'Try another cost centre search.' : 'Cost centre allocations for this department will appear here.'} />}
  </section>;
}

export function DepartmentHeadBudgetsPage({ dark, toggleTheme, onBack }: { dark: boolean; toggleTheme: () => void; onBack: () => void }) {
  const [tab, setTab] = useState<BudgetTab>('cost-centres');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CommitmentFilter>('All');
  const [page, setPage] = useState(1);
  const { data: budget } = useDepartmentBudget();
  const commitmentTotal = budget ? budget.committed + (budget.pending ?? 0) : null;
  const filteredCommitments = useMemo(() => (budget?.commitments ?? []).filter((item) => {
    const matchesSearch = `${item.reference} ${item.title} ${item.requester} ${item.costCentre}`.toLowerCase().includes(search.trim().toLowerCase());
    const status = item.status.toLowerCase();
    return matchesSearch && (filter === 'All' || (filter === 'Approved' ? status === 'approved' : status === 'submitted'));
  }), [budget?.commitments, filter, search]);
  const pageCount = Math.max(1, Math.ceil(filteredCommitments.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageCommitments = filteredCommitments.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return <DepartmentHeadFrame dark={dark} toggleTheme={toggleTheme} activePage="budgets" className="dh-budget-page" mainClassName="purchase-main department-head-requests dh-budget-preview flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3">
    <BudgetPageHeader title="Department budgets" departmentName={budget ? `${budget.department.name} · ${budget.financialYear?.name ?? 'Current financial year'}` : undefined} onBack={onBack} backLabel="Back" />
    <BudgetSummaryCards allocation={budget?.allocation ?? null} available={budget?.available ?? null} commitments={commitmentTotal} utilization={budget?.utilizationPercent ?? null} />

    <section className="dh-budget-workspace overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm">
      <div className="dh-budget-tabs" role="tablist" aria-label="Department budget views">
        <button type="button" role="tab" aria-selected={tab === 'cost-centres'} className={tab === 'cost-centres' ? 'is-active' : ''} onClick={() => { setTab('cost-centres'); setSearch(''); setPage(1); }}>Cost centres <span className="dh-budget-count">{budget?.costCentreCount ?? 0}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'commitments'} className={tab === 'commitments' ? 'is-active' : ''} onClick={() => { setTab('commitments'); setSearch(''); setPage(1); }}>Commitments <span className="dh-budget-count">{budget?.commitments.length ?? 0}</span></button>
      </div>
      <div className="dh-budget-tab-content" role="tabpanel">
        <SearchInput value={search} onValueChange={(value) => { setSearch(value); setPage(1); }} placeholder={tab === 'cost-centres' ? 'Search cost centres' : 'Search request, requester or cost centre'} aria-label={tab === 'cost-centres' ? 'Search cost centres' : 'Search commitments'} />
        {tab === 'cost-centres' ? budget ? <CostCentresTable budget={budget} search={search} page={page} onPageChange={setPage} /> : <BudgetEmptyState title="Budget details unavailable" detail="Department cost centre details are unavailable." /> : <>
          <div className="dh-budget-filters" aria-label="Filter commitments">{(['All', 'Approved', 'Submitted'] as const).map((value) => <button type="button" key={value} className={filter === value ? 'is-active' : ''} aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>{value}{value !== 'All' && <span>{budget?.commitments.filter((item) => item.status.toLowerCase() === value.toLowerCase()).length ?? 0}</span>}</button>)}</div>
          {filteredCommitments.length ? <BudgetCommitmentsTable items={pageCommitments} total={filteredCommitments.length} page={currentPage} pageCount={pageCount} onPageChange={setPage} /> : <BudgetEmptyState title="No matching commitments" detail="Try another search or status filter." />}
        </>}
      </div>
    </section>
  </DepartmentHeadFrame>;
}
