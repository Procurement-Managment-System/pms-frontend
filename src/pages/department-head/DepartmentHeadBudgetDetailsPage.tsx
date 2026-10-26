import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetPageHeader, BudgetSummaryCards, BudgetCommitmentsTable, OverBudgetWarning } from '../../components/department-head/budgets/BudgetComponents.tsx';
import { commitmentTotal, availableBalance, utilizationPercent } from '../../utils/budgets/budgetCalculations.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import { departmentHeadBudgetSample } from '../../data/departmentHeadBudgetSample.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

const metricCopy: Record<BudgetMetric, { title: string; description: string }> = {
  allocation: { title: 'Total budget', description: 'The approved allocation for this department and budget period.' },
  available: { title: 'Available balance', description: 'The approved allocation remaining after reserved commitments.' },
  commitments: { title: 'Commitments', description: 'Amounts reserved by approved and pending department requests.' },
  utilization: { title: 'Budget utilization', description: 'Reserved commitments as a percentage of the approved allocation.' },
};

export function DepartmentHeadBudgetDetailsPage({ metric, dark, toggleTheme, onBack, onOpenRequest, onOpenRequests, onOpenDashboard, onOpenReports, onOpenPurchaseOrders, onOpenApprovals, onOpenHelp, onOpenProfile }: { metric: BudgetMetric; dark: boolean; toggleTheme: () => void; onBack: () => void; onOpenRequest: (id: number) => void; onOpenRequests: () => void; onOpenDashboard: () => void; onOpenReports: () => void; onOpenPurchaseOrders: () => void; onOpenApprovals: () => void; onOpenHelp: () => void; onOpenProfile: () => void }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');
  const copy = metricCopy[metric];
  const budget = departmentHeadBudgetSample;
  const allocation = budget.allocation;
  const commitments = commitmentTotal(budget.commitments);
  const available = availableBalance(allocation, commitments);
  const utilization = utilizationPercent(allocation, commitments);

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'requests') onOpenRequests();
    if (page === 'budgets') onBack();
    if (page === 'overview') onOpenDashboard();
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
      <PurchaseRequestsHeader onOpenMenu={() => setMobileNavOpen
        ((open) => !open)} onNotice={() => undefined} 
        onOpenProfile={onOpenProfile} />
      <main className="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5">
        <BudgetPageHeader 
        title={copy.title} 
        departmentName={budget.department.name} 
        onBack={onBack} backLabel="Budgets" 
        />
        <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">Showing sample budget data. The live budget connection will be restored later.</p>
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        <section className="grid gap-2 rounded-xl border border-line bg-panel p-4 text-content shadow-sm"><h2 className="m-0 text-[11px] font-medium text-muted">{copy.title}</h2><p className="m-0 max-w-[650px] text-[11px] leading-relaxed text-muted">{copy.description}</p><strong className="text-[24px] font-semibold">{metric === 'commitments' ? formatBudgetAmount(commitments) : metric === 'available' ? formatBudgetAmount(available) : metric === 'utilization' ? utilization === null ? 'Unavailable' : `${utilization.toFixed(1)}%` : formatBudgetAmount(allocation)}</strong></section>
        <BudgetSummaryCards allocation={allocation} available={available} commitments={commitments} utilization={utilization} onOpen={() => undefined} interactive={false} />
        {available !== null && available < 0 && <OverBudgetWarning exceeds amount={formatBudgetAmount(Math.abs(available))} />}
        <BudgetCommitmentsTable items={budget.commitments} onViewRequest={onOpenRequest} />
      </main>
    </div>
  </div>;
}
