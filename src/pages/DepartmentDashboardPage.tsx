import { useState } from 'react';
import { DepartmentHeadHeader } from '../components/department-head/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar } from '../components/layout/DepartmentHeadSidebar.tsx';
import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';
import '../styles/department-head/createPurchaseRequest.css';

export function DepartmentDashboardPage({ dark, toggleTheme, onOpenRequests, onOpenApprovals, onOpenBudgets, onOpenReports, onOpenPurchaseOrders, onOpenHelp, onOpenProfile }: {
  dark: boolean; toggleTheme: () => void; onOpenRequests: () => void; onOpenApprovals: () => void;
  onOpenBudgets?: () => void; onOpenReports: () => void; onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void; onOpenProfile?: () => void; onOpenRequest: (id: string) => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  return <div className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="overview" dark={dark} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} approvalCount={3}
      onNavigate={(page) => {
        if (page === 'approvals') onOpenApprovals(); else if (page === 'budgets') onOpenBudgets?.(); else if (page === 'reports') onOpenReports();
        else if (page === 'requests') onOpenRequests(); else if (page === 'purchase-orders') onOpenPurchaseOrders?.(); else if (page === 'profile') onOpenProfile?.(); else if (page === 'help') onOpenHelp?.();
      }} />
    <div className="purchase-content"><DepartmentHeadHeader showCreateRequest={false} showSearchIcon onOpenMenu={() => setMobileNavOpen((open) => !open)} onOpenProfile={onOpenProfile} />
      <main className="purchase-main department-head-requests department-overview">
        <ProcurementDashboardDesign audience="department" onNewRequest={onOpenRequests} onApprovals={onOpenApprovals} onPurchaseOrders={onOpenPurchaseOrders} />
      </main>
    </div>
  </div>;
}
