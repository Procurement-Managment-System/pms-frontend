import { useState } from 'react';
import type { DepartmentHeadNavPage } from '../../../components/layout/DepartmentHeadSidebar.tsx';

export function useBudgetNavigation({
  onBack,
  onOpenDashboard,
  onOpenReports,
  onOpenRequests,
  onOpenApprovals,
  onOpenPurchaseOrders,
  onOpenHelp,
  onOpenProfile,
  backOnBudgets = false,
}: {
  onBack: () => void;
  onOpenDashboard: () => void;
  onOpenReports: () => void;
  onOpenRequests?: () => void;
  onOpenApprovals?: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onOpenProfile?: () => void;
  backOnBudgets?: boolean;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    setNavigationNotice('');
    if (page === 'budgets' && backOnBudgets) onBack();
    else if (page === 'requests') (onOpenRequests ?? onBack)();
    else if (page === 'overview') onOpenDashboard();
    else if (page === 'approvals') {
      if (onOpenApprovals) onOpenApprovals();
      else setNavigationNotice('Approvals are not available here.');
    }
    else if (page === 'reports') onOpenReports();
    else if (page === 'purchase-orders') {
      if (onOpenPurchaseOrders) onOpenPurchaseOrders();
      else setNavigationNotice('Purchase Orders are not available here.');
    }
    else if (page === 'help') {
      if (onOpenHelp) onOpenHelp();
      else setNavigationNotice('Help & Support is not available here.');
    }
    else if (page === 'profile') {
      if (onOpenProfile) onOpenProfile();
      else setNavigationNotice('Profile is not available here.');
    }
  }

  return { mobileNavOpen, setMobileNavOpen, navigationNotice, navigate };
}
