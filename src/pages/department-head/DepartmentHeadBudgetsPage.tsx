import { useMemo, useState } from 'react';
import { PurchaseRequestsSidebar } from '../../components/department-head/PurchaseRequestsSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetPageHeader, BudgetSummaryCards, BudgetUtilizationCard, BudgetCommitmentsTable, BudgetPeriodSelector, BudgetLoadingState, BudgetErrorState, OverBudgetWarning } from '../../components/department-head/budgets/BudgetComponents.tsx';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { availablePeriods, periodKey } from '../../utils/budgets/budgetPeriods.ts';
import { availableBalance, commitmentTotal, utilizationPercent } from '../../utils/budgets/budgetCalculations.ts';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import '../../styles/department-head/budgets/budgets.css';

export function DepartmentHeadBudgetsPage({
   dark, 
   toggleTheme, 
   onBack, 
   onOpenRequest, 
   onOpenDetails,
   onOpenDashboard,
   onOpenDelegations,
   onOpenReports }: {
  dark: boolean; toggleTheme: () => void; onBack: () => void; onOpenRequest: (id: number) => void; onOpenDetails: (metric: BudgetMetric) => void; onOpenDashboard: () => void; onOpenDelegations: () => void; onOpenReports: () => void;
}) {
  const budget = useDepartmentBudget();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');
  const [period, setPeriod] = useState('all');
  const [search, setSearch] = useState('');
  const periods = useMemo(() => availablePeriods(budget.data?.commitments || []), [budget.data]);
  const commitments = useMemo(() => (budget.data?.commitments || []).filter((item) => {
    const matchesPeriod = period === 'all' || periodKey(item.date) === period;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [item.reference, item.title, item.requester, item.costCentre].some((value) => value.toLowerCase().includes(query));
    return matchesPeriod && matchesSearch;
  }), [budget.data, period, search]);
  const commitmentAmount = commitmentTotal(commitments);
  const allocation = budget.data?.allocation ?? null;
  const available = availableBalance(allocation, commitmentAmount);
  const utilization = utilizationPercent(allocation, commitmentAmount);

  function navigate(label: string) {
    setMobileNavOpen(false);
    if (label === 'Purchase Requests') onBack();
    if (label === 'Overview') onOpenDashboard();
    if (label === 'Technical specifications') onOpenDelegations();
    if (label === 'Reports') onOpenReports();
    if (!['Budgets', 'Purchase Requests', 'Overview', 'Technical specifications', 'Reports'].includes(label)) {
      setNavigationNotice(`${label} is shown in the navigation, but its screen is not available here.`);
    }
  }

  return <div className={`purchase-screen department-head-screen dh-purchase-requests dh-budget-page ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <PurchaseRequestsSidebar dark={dark} approvalCount={0} currentPage="Budgets" mobileOpen={mobileNavOpen} onToggleTheme={toggleTheme} onNavigate={navigate} onCloseMobile={() => setMobileNavOpen(false)} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => 
        setMobileNavOpen((open) => !open)} 
        onNotice={() => undefined} 
        onOpenProfile={() => undefined} 
        searchValue={search} 
        onSearch={setSearch} />
      <main className="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5">
        <div className="flex min-w-0 flex-col items-start justify-between gap-3.5 sm:flex-row sm:items-end"><BudgetPageHeader title="Budgets" departmentName={budget.data?.department.name} onBack={onBack} /><BudgetPeriodSelector value={period} periods={periods} onChange={setPeriod} /></div>
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        {budget.loading ? 
        <BudgetLoadingState /> : budget.error ? 
        <BudgetErrorState status={budget.error.status} 
        message={budget.error.message} onRetry={budget.reload} /> 
        : budget.data && <>
          <BudgetSummaryCards allocation={allocation} 
          available={available} commitments={commitmentAmount} 
          utilization={utilization} onOpen={onOpenDetails} />
          {budget.data.allocation === null && 
          <div className="rounded-lg border border-[#c9daf2] bg-[#eef5ff] px-3 py-2.5 text-[10px] leading-relaxed text-[#385577] dark:border-[#344a6a] dark:bg-[#1d2a40] dark:text-[#c3d4ef]" role="status">{budget.data.allocationUnavailableReason} Commitments below are calculated from live requisition data.</div>}
          <BudgetUtilizationCard value={utilization} 
          onClick={() => onOpenDetails('utilization')} />
          {available !== null && available < 0 && 
          <OverBudgetWarning exceeds amount=
          {formatBudgetAmount(Math.abs(available))} />}
          <BudgetCommitmentsTable items={commitments} onViewRequest={onOpenRequest} />
        </>}
      </main>
    </div>
  </div>;
}
