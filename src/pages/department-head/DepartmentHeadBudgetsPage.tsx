import { useMemo, useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetPageHeader, BudgetSummaryCards, BudgetUtilizationCard, BudgetCommitmentsTable, BudgetPeriodSelector, OverBudgetWarning } from '../../components/department-head/budgets/BudgetComponents.tsx';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import { availablePeriods, periodKey } from '../../utils/budgets/budgetPeriods.ts';
import { availableBalance, commitmentTotal, utilizationPercent } from '../../utils/budgets/budgetCalculations.ts';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import { departmentHeadBudgetSample } from '../../data/departmentHeadBudgetSample.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

export function DepartmentHeadBudgetsPage({
   dark, 
   toggleTheme, 
   onBack, 
   onOpenRequests,
   onOpenRequest, 
   onOpenDetails,
   onOpenDashboard,
   onOpenBudgets,
   onOpenReports,
   onOpenPurchaseOrders,
   onOpenApprovals,
   onOpenHelp,
   onOpenProfile }: {
  dark: boolean; toggleTheme: () => void; onBack: () => void; onOpenRequests: () => void; onOpenRequest: (id: number) => void; onOpenDetails: (metric: BudgetMetric) => void; onOpenDashboard: () => void; onOpenBudgets: () => void; onOpenReports: () => void; onOpenPurchaseOrders: () => void; onOpenApprovals: () => void; onOpenHelp: () => void; onOpenProfile: () => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');
  const [period, setPeriod] = useState('all');
  const [search, setSearch] = useState('');
  const budget = departmentHeadBudgetSample;
  const periods = useMemo(() => availablePeriods(budget.commitments), [budget.commitments]);
  const commitments = useMemo(() => budget.commitments.filter((item) => {
    const matchesPeriod = period === 'all' || periodKey(item.date) === period;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [item.reference, item.title, item.requester, item.costCentre].some((value) => value.toLowerCase().includes(query));
    return matchesPeriod && matchesSearch;
  }), [budget.commitments, period, search]);
  const commitmentAmount = commitmentTotal(commitments);
  const allocation = budget.allocation;
  const available = availableBalance(allocation, commitmentAmount);
  const utilization = utilizationPercent(allocation, commitmentAmount);

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'requests') onOpenRequests();
    if (page === 'overview') onOpenDashboard();
    if (page === 'budgets') { onOpenBudgets(); return; }
    if (page === 'reports') onOpenReports();
    if (page === 'purchase-orders') onOpenPurchaseOrders();
    if (page === 'approvals') onOpenApprovals();
    if (page === 'help') onOpenHelp();
    if (page === 'profile') { onOpenProfile(); return; }
    if (!['budgets', 'requests', 'overview', 'reports', 'purchase-orders', 'approvals', 'help'].includes(page)) {
      const labels: Record<DepartmentHeadNavPage, string> = {
        overview: 'Overview',
        approvals: 'Approvals',
        requests: 'Purchase Requests',
        'purchase-orders': 'Purchase Orders',
        budgets: 'Budgets',
        reports: 'Reports',
        profile: 'Profile',
        help: 'Help & Support',
      };
      setNavigationNotice(`${labels[page]} is shown in the navigation, but its screen is not available here.`);
    }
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
        <div className="flex min-w-0 flex-col items-start justify-between gap-3.5 sm:flex-row sm:items-end"><BudgetPageHeader title="Budgets" departmentName={budget.department.name} onBack={onBack} /><BudgetPeriodSelector value={period} periods={periods} onChange={setPeriod} /></div>
        <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">Showing sample budget data. The live budget connection will be restored later.</p>
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        <BudgetSummaryCards allocation={allocation} available={available} commitments={commitmentAmount} utilization={utilization} onOpen={onOpenDetails} />
        <BudgetUtilizationCard value={utilization} onClick={() => onOpenDetails('utilization')} />
        {available !== null && available < 0 && <OverBudgetWarning exceeds amount={formatBudgetAmount(Math.abs(available))} />}
        <BudgetCommitmentsTable items={commitments} onViewRequest={onOpenRequest} />
      </main>
    </div>
  </div>;
}
