import { useState } from 'react';
import type { DepartmentHeadNavPage } from '../../../components/department-head/DepartmentHeadSidebar.tsx';

export function useBudgetNavigation({
  onBack,
  onOpenDashboard,
  onOpenReports,
  backOnBudgets = false,
}: {
  onBack: () => void;
  onOpenDashboard: () => void;
  onOpenReports: () => void;
  backOnBudgets?: boolean;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'requests' || (page === 'budgets' && backOnBudgets)) onBack();
    if (page === 'overview') onOpenDashboard();
    if (page === 'reports') onOpenReports();
    if (!['budgets', 'requests', 'overview', 'reports'].includes(page)) {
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

  return { mobileNavOpen, setMobileNavOpen, navigationNotice, navigate };
}
