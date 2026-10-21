import { useState } from 'react';
import { PurchaseRequestsSidebar } from '../../components/department-head/PurchaseRequestsSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetPageHeader, BudgetSummaryCards, BudgetCommitmentsTable, BudgetLoadingState, BudgetErrorState, OverBudgetWarning } from '../../components/department-head/budgets/BudgetComponents.tsx';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import { commitmentTotal, availableBalance, utilizationPercent } from '../../utils/budgets/budgetCalculations.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import '../../styles/department-head/budgets/budgets.css';

const metricCopy: Record<BudgetMetric, { title: string; description: string }> = {
  allocation: { title: 'Total budget', description: 'The approved allocation for this department and budget period.' },
  available: { title: 'Available balance', description: 'The approved allocation remaining after reserved commitments.' },
  commitments: { title: 'Commitments', description: 'Amounts reserved by approved and pending department requests.' },
  utilization: { title: 'Budget utilization', description: 'Reserved commitments as a percentage of the approved allocation.' },
};

export function DepartmentHeadBudgetDetailsPage({ metric, dark, toggleTheme, onBack, onOpenRequest, onOpenDashboard, onOpenDelegations, onOpenReports }: { metric: BudgetMetric; dark: boolean; toggleTheme: () => void; onBack: () => void; onOpenRequest: (id: number) => void; onOpenDashboard: () => void; onOpenDelegations: () => void; onOpenReports: () => void }) {
  const budget = useDepartmentBudget();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');
  const copy = metricCopy[metric];
  const allocation = budget.data?.allocation ?? null;
  const commitments = budget.data ? commitmentTotal(budget.data.commitments) : 0;
  const available = availableBalance(allocation, commitments);
  const utilization = utilizationPercent(allocation, commitments);

  function navigate(label: string) {
    setMobileNavOpen(false);
    if (label === 'Purchase Requests' || label === 'Budgets') onBack();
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
      <PurchaseRequestsHeader onOpenMenu={() => setMobileNavOpen
        ((open) => !open)} onNotice={() => undefined} 
        onOpenProfile={
          () => undefined} />
      <main className="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5">
        <BudgetPageHeader 
        title={copy.title} 
        departmentName={budget.data?.department.name} 
        onBack={onBack} backLabel="Budgets" 
        />
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        {budget.loading ? <BudgetLoadingState 
        /> 
        : budget.error ? <BudgetErrorState status=
        {budget.error.status} message={budget.error.message} 
        onRetry={budget.reload} /> : budget.data && <>
          <section className="grid gap-2 rounded-xl border border-line bg-panel p-4 text-content shadow-sm"><h2 className="m-0 text-[11px] font-medium text-muted">{copy.title}</h2><p className="m-0 max-w-[650px] text-[11px] leading-relaxed text-muted">{copy.description}</p><strong className="text-[24px] font-semibold">{metric === 'commitments' ? formatBudgetAmount(commitments) : metric === 'available' ? formatBudgetAmount(available) : metric === 'utilization' ? utilization === null ? 'Unavailable' : `${utilization.toFixed(1)}%` : formatBudgetAmount(allocation)}</strong>{allocation === null && <small className="text-[10px] text-[#946400]">{budget.data.allocationUnavailableReason}</small>}</section>
          <BudgetSummaryCards allocation={allocation}
           available={available} commitments={commitments}
            utilization={utilization} onOpen={() => undefined} 
            interactive={false} />
          {available !== null && available < 0 && 
          <OverBudgetWarning exceeds amount={formatBudgetAmount(Math.abs(available))} />}
          <BudgetCommitmentsTable items={budget.data.commitments} 
          onViewRequest={onOpenRequest} />
        </>}
      </main>
    </div>
  </div>;
}
