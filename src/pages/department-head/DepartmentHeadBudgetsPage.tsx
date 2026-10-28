import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetCommitmentsTable, BudgetEmptyState, BudgetErrorState, BudgetLoadingState, BudgetPageHeader, BudgetSummaryCards, BudgetUtilizationCard } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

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
   onOpenRequest,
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
  const [navigationNotice, setNavigationNotice] = useState('');
  const [search, setSearch] = useState('');
  const { data: budget, loading, error, reload } = useDepartmentBudget();
  const commitmentTotal = (budget?.committed ?? 0) + (budget?.pending ?? 0);
  const available = budget?.available ?? (budget?.allocation == null ? null : budget.allocation - commitmentTotal - (budget?.pending ?? 0));
  const utilization = budget?.utilizationPercent ?? (budget?.allocation ? (commitmentTotal + (budget?.pending ?? 0)) / budget.allocation * 100 : null);
  const filteredCommitments = (budget?.commitments ?? []).filter((item) => `${item.reference} ${item.title} ${item.requester} ${item.costCentre}`.toLowerCase().includes(search.trim().toLowerCase()));

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    setNavigationNotice('');
    if (page === 'requests') (onOpenRequests ?? onBack)();
    else if (page === 'overview') onOpenDashboard();
    else if (page === 'approvals') onOpenApprovals ? onOpenApprovals() : setNavigationNotice('Approvals are not available here.');
    else if (page === 'reports') onOpenReports();
    else if (page === 'purchase-orders') onOpenPurchaseOrders ? onOpenPurchaseOrders() : setNavigationNotice('Purchase Orders are not available here.');
    else if (page === 'help') onOpenHelp ? onOpenHelp() : setNavigationNotice('Help & Support is not available here.');
    else if (page === 'profile') onOpenProfile ? onOpenProfile() : setNavigationNotice('Profile is not available here.');
  }

  return <div className={`purchase-screen department-head-screen dh-budget-page ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="budgets" dark={dark} approvalCount={0} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => 
        setMobileNavOpen((open) => !open)} 
        onNotice={() => undefined} 
        onOpenProfile={onOpenProfile} 
        searchValue={search} 
        onSearch={setSearch} />
      <main className="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5">
        <BudgetPageHeader title="Budgets" onBack={onBack} />
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        {loading && !budget ? <BudgetLoadingState /> : error ? <BudgetErrorState status={error.status} message={error.message} onRetry={reload} /> : budget && <>
          <p className="m-0 text-[11px] text-muted">{budget.department.name} department · {budget.costCentreCount} active cost centres{budget.financialYear ? ` · ${budget.financialYear.name}` : ''}</p>
          <BudgetSummaryCards allocation={budget.allocation} available={available} commitments={commitmentTotal} utilization={utilization} onOpen={onOpenDetails} />
          <BudgetUtilizationCard value={utilization} onClick={() => onOpenDetails('utilization')} />
          {budget.allocationUnavailableReason && <p className="m-0 text-[10px] text-muted" role="status">{budget.allocationUnavailableReason}</p>}
          <label className="block"><span className="sr-only">Search commitments</span><input className="h-9 w-full rounded-md border border-line bg-panel px-3 text-[10px] text-content" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search request, requester or cost centre..." /></label>
          {filteredCommitments.length ? <BudgetCommitmentsTable items={filteredCommitments} onViewRequest={onOpenRequest} /> : <BudgetEmptyState title={budget.commitmentsUnavailable ? 'Commitment details are unavailable' : 'No commitments'} detail={budget.commitmentsUnavailable ? 'The budget totals loaded successfully, but request details could not be retrieved. Retry to refresh the data.' : 'Submitted and approved requisitions for your department will appear here.'} />}
        </>}
      </main>
    </div>
  </div>;
}
