import { useState } from 'react';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { LuSearch } from 'react-icons/lu';
import { DepartmentHeadSidebar } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetEmptyState, BudgetPageHeader, BudgetSummaryCards } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { BudgetMetric, DepartmentBudgetSnapshot } from '../../api/budgets/budgetTypes.ts';
import { formatBudgetAmount, formatBudgetDate } from '../../utils/budgets/budgetFormatters.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

function BudgetCommitmentsTable({ items }: { items: DepartmentBudgetSnapshot['commitments'] }) {
  return <section className="overflow-hidden rounded-xl border border-line bg-panel text-content shadow-sm">
    <div className="border-b border-line px-4 py-3"><h2 className="m-0 text-[13px] font-bold">Commitments</h2><p className="mb-0 mt-1 text-[10px] text-muted">Approved and pending requests reserving department funds</p></div>
    <div className="w-full overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-[10px]">
      <thead><tr className="bg-table text-[9px] font-semibold uppercase tracking-wide text-muted">{['Request', 'Cost centre', 'Requester', 'Status', 'Reserved', 'Updated'].map((heading) => <th className="whitespace-nowrap px-3 py-2.5" key={heading}>{heading}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr className="border-t border-line align-middle text-muted" key={item.id}>
        <td className="whitespace-normal px-3 py-2.5"><strong className="block text-content">{item.reference}</strong><small className="mt-0.5 block text-subtle">{item.title}</small></td>
        <td className="px-3 py-2.5">{item.costCentre}</td><td className="px-3 py-2.5">{item.requester}</td>
        <td className="px-3 py-2.5"><span className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-semibold ${item.status === 'Approved' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'}`}>{item.status}</span></td>
        <td className="px-3 py-2.5">{formatBudgetAmount(item.amount)}</td><td className="whitespace-nowrap px-3 py-2.5">{formatBudgetDate(item.date)}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}

export function DepartmentHeadBudgetsPage({
   dark, 
   toggleTheme, 
   onBack, 
   onOpenRequests,
   onOpenDashboard,
   onOpenApprovals,
   onOpenReports,
   onOpenPurchaseOrders,
   onOpenHelp,
   onOpenProfile,
   onOpenDetails }: {
  dark: boolean;
  toggleTheme: () => void;
  onBack: () => void;
  onOpenRequest: (id: number) => void;
  onOpenDetails: (metric: BudgetMetric) => void;
  onOpenDashboard: () => void;
  onOpenRequests?: () => void;
  onOpenBudgets?: () => void;
  onOpenApprovals?: () => void;
  onOpenReports: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onOpenProfile?: () => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const { data: budget, loading, error, reload } = useDepartmentBudget();
  const navigationNotice = '';
  const navigate = (page: string) => {
    if (page === 'overview') onOpenDashboard();
    else if (page === 'approvals') onOpenApprovals?.();
    else if (page === 'requests') onOpenRequests?.();
    else if (page === 'reports') onOpenReports();
    else if (page === 'purchase-orders') onOpenPurchaseOrders?.();
    else if (page === 'help') onOpenHelp?.();
    else if (page === 'profile') onOpenProfile?.();
  };
  const commitmentTotal = (budget?.committed ?? 0) + (budget?.pending ?? 0);
  const available = budget?.available ?? (budget?.allocation == null || budget.spent == null ? null : budget.allocation - (budget.committed ?? 0) - budget.spent);
  const utilization = budget?.utilizationPercent ?? (budget?.allocation && budget.spent != null ? ((budget.committed ?? 0) + budget.spent) / budget.allocation * 100 : null);
  const filteredCommitments = (budget?.commitments ?? []).filter((item) => `${item.reference} ${item.title} ${item.requester} ${item.costCentre}`.toLowerCase().includes(search.trim().toLowerCase()));

  return <div className={`purchase-screen department-head-screen dh-budget-page ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="budgets" dark={dark} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => 
        setMobileNavOpen((open) => !open)} 
        onNotice={() => undefined} 
        onOpenProfile={onOpenProfile}
        searchValue={search} 
        onSearch={setSearch} />
      <main className="purchase-main department-head-requests dh-budget-preview flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-4">
        <BudgetPageHeader title="Department budgets" departmentName={budget ? `${budget.department.name} · ${budget.financialYear?.name ?? 'Current financial year'}` : undefined} onBack={onBack} backLabel="Overview" />
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        <section className="dh-budget-preview-note" role={error ? "alert" : "status"}><span>{loading ? "Loading department budget..." : error ? error.message : budget?.allocationUnavailableReason || "Live approved department budget"}</span><button type="button" onClick={reload} disabled={loading}>Refresh</button></section>
        <BudgetSummaryCards allocation={budget?.allocation ?? null} available={available} commitments={commitmentTotal} utilization={utilization} onOpen={onOpenDetails} interactive={Boolean(budget)} />
        <div className="dh-budget-commitments-toolbar"><div><h2>Commitment activity</h2><p>{budget?.commitments.length ?? 0} budget reservations and requests</p></div><label><LuSearch aria-hidden="true"/><span className="sr-only">Search commitments</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search request, requester or cost centre" /></label></div>
        {filteredCommitments.length ? <BudgetCommitmentsTable items={filteredCommitments} /> : <BudgetEmptyState title="No matching commitments" detail="Try a different request, requester or cost centre search." />}
      </main>
    </div>
  </div>;
}
