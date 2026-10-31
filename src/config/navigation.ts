import {
  LuBuilding2,
  LuLifeBuoy,
  LuCircleCheck,
  LuChartColumn,
  LuDownload,
  LuSettings,
  LuSettings2,
  LuWallet,
  LuSlidersHorizontal,
  LuWorkflow,
  LuLayoutDashboard,
  LuListFilter,
  LuClipboardList,
  LuFileText,
  LuSearch,
  LuTriangleAlert,
} from 'react-icons/lu';
import type { IconType } from 'react-icons';

export interface NavigationItem {
  label: string;
  icon: IconType;
}

export const navigation: NavigationItem[] = [
  { label: 'Organisations', icon: LuBuilding2 },
  { label: 'Procurement configuration', icon: LuSlidersHorizontal },
  { label: 'Workflow configuration', icon: LuWorkflow },
  { label: 'System settings', icon: LuSettings },
  { label: 'Support & activity', icon: LuLifeBuoy },
  { label: 'Reports', icon: LuChartColumn },
];

export const executiveNavigation: NavigationItem[] = [
  { label: 'Executive Dashboard', icon: LuLayoutDashboard },
  { label: 'Spend trends', icon: LuChartColumn },
  { label: 'Approval queue', icon: LuCircleCheck },
  { label: 'Budget utilization', icon: LuWallet },
  { label: 'Supplier performance', icon: LuBuilding2 },
  { label: 'Procurement pipeline', icon: LuClipboardList },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Alerts', icon: LuTriangleAlert },
  { label: 'Export report', icon: LuDownload },
  { label: 'Audit trail', icon: LuSettings2 },
];

export const financeNavigation: NavigationItem[] = [
  { label: 'Finance Dashboard', icon: LuLayoutDashboard },
  { label: 'Budget availability', icon: LuWallet },
  { label: 'Approval queue', icon: LuCircleCheck },
  { label: 'Request review', icon: LuClipboardList },
  { label: 'Budget exceptions', icon: LuTriangleAlert },
  { label: 'Financial coding', icon: LuSettings2 },
  { label: 'Budget periods', icon: LuChartColumn },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Payments', icon: LuWallet },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Audit trail', icon: LuSettings2 },
];

export const budgetHolderNavigation: NavigationItem[] = [
  { label: 'Approval queue', icon: LuCircleCheck },
  { label: 'Review request', icon: LuSearch },
  { label: 'Approve request', icon: LuClipboardList },
  { label: 'Return request', icon: LuFileText },
  { label: 'Reject request', icon: LuTriangleAlert },
  { label: 'Delegation', icon: LuWorkflow },
  { label: 'Budget availability', icon: LuWallet },
  { label: 'Reports', icon: LuChartColumn },
];

export const financeRequestNavigation: NavigationItem[] = [
  { label: 'Approval queue', icon: LuCircleCheck },
  { label: 'Request review', icon: LuClipboardList },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Payments', icon: LuWallet },
];

export const requestNavigation: NavigationItem[] = [
  { label: 'Item Categorization', icon: LuListFilter },
  { label: 'Requests', icon: LuClipboardList },
  { label: 'Drafts', icon: LuFileText },
];

export type NavigationGroup =
  | 'administration'
  | 'requests'
  | 'finance-dashboard'
  | 'finance-budget';

export function toggleNavigationGroup(
  openGroup: NavigationGroup | null,
  targetGroup: NavigationGroup,
): NavigationGroup | null {
  return openGroup === targetGroup ? null : targetGroup;
}

// Account access is supplied by the authenticated user, not by duplicating sidebars.
export function navigationForAccess(allowedPages?: readonly string[]): NavigationItem[] {
  if (allowedPages === undefined) return navigation;
  const source = allowedPages.includes('Executive Dashboard')
    ? executiveNavigation
    : allowedPages.includes('Finance Dashboard')
      ? financeNavigation
    : allowedPages.includes('Approval queue')
      ? budgetHolderNavigation
      : allowedPages.includes('Budget availability')
        ? financeNavigation
        : navigation;
  const requestLabels = new Set(
    (allowedPages.includes('Finance Dashboard') ? financeRequestNavigation : [])
      .map((item) => item.label),
  );
  return source.filter(
    (item) =>
      allowedPages.includes(item.label) &&
      !requestLabels.has(item.label) &&
      !(allowedPages.includes('Approval queue') && item.label === 'Budget availability'),
  );
}

export function requestNavigationForAccess(allowedPages?: readonly string[]): NavigationItem[] {
  if (allowedPages?.includes('Finance Dashboard')) {
    const financeItems = financeRequestNavigation.filter((item) => allowedPages.includes(item.label));
    return allowedPages.includes('My Drafts')
      ? [...financeItems, { label: 'Drafts', icon: LuFileText }]
      : financeItems;
  }
  return requestNavigation.filter((item) =>
    allowedPages?.includes(item.label === 'Drafts' ? 'My Drafts' : item.label),
  );
}
