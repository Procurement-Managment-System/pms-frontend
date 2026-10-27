import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetPageHeader } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

export function DepartmentHeadBudgetsPage({
   dark, 
   toggleTheme, 
   onBack, 
   onOpenRequests,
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
  const [search, setSearch] = useState('');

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
        <BudgetPageHeader title="Budgets" onBack={onBack} />
        <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">Department budget records are not available from the backend.</p>
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        <section className="rounded-xl border border-line bg-panel p-5 text-[11px] text-muted" role="status">No budget totals or commitments are shown until an approved budget data source is available.</section>
      </main>
    </div>
  </div>;
}
