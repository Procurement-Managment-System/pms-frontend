import {
  LuBuilding2,
  LuLifeBuoy,
  LuCircleCheck,
  LuChartColumn,
  LuDownload,
  LuSettings,
  LuSettings2,
  LuWallet,
  LuReceipt,
  LuUsers,
  LuSlidersHorizontal,
  LuWorkflow,
  LuLayoutDashboard,
  LuListFilter,
  LuClipboardList,
  LuFileText,
  LuSearch,
  LuTriangleAlert,
  LuArchive,
  LuMessagesSquare,
  LuFolderOpen,
  LuShieldCheck,
  LuPackage,
  LuTruck,
  LuUserRound,
  LuActivity,
  LuGavel,
  LuShieldAlert,
  LuScrollText,
  LuFiles,
  LuHistory,
  LuFlag,
  LuAward,
} from 'react-icons/lu';
import type { IconType } from 'react-icons';

export interface NavigationItem {
  label: string;
  displayLabel?: string;
  icon: IconType;
}

export const navigation: NavigationItem[] = [
  { label: 'Organisations', displayLabel: 'Campuses & schools', icon: LuBuilding2 },
  { label: 'Departments', icon: LuUsers },
  { label: 'Services', icon: LuSettings },
  { label: 'Budget lines', icon: LuReceipt },
  { label: 'Cost centres', icon: LuWallet },
  { label: 'Financial years', icon: LuWallet },
  { label: 'Budget controls', icon: LuSlidersHorizontal },
  { label: 'Procurement configuration', icon: LuSlidersHorizontal },
  { label: 'System settings', icon: LuSettings },
  { label: 'Archive & retention', icon: LuArchive },
  { label: 'Support & activity', icon: LuLifeBuoy },
  { label: 'Reports', icon: LuChartColumn },
];

export const executiveNavigation: NavigationItem[] = [
  { label: 'Executive Dashboard', displayLabel: 'Overview', icon: LuLayoutDashboard },
  { label: 'Approval', icon: LuCircleCheck },
  { label: 'Verification reviews', icon: LuCircleCheck },
  { label: 'Budget utilization', displayLabel: 'Budget oversight', icon: LuWallet },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Contracts', icon: LuFileText },
  { label: 'Supplier awards', icon: LuAward },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Audit trail', icon: LuSettings2 },
  { label: 'Audit issues', icon: LuFlag },
];

export const boardNavigation: NavigationItem[] = [
  { label: 'Board approvals', displayLabel: 'Approvals', icon: LuGavel },
  { label: 'Board exceptions', displayLabel: 'Exceptional approvals', icon: LuShieldAlert },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Audit trail', icon: LuScrollText },
  { label: 'Audit issues', icon: LuFlag },
];

/** Internal Auditor: who did what (Activity), each request's full history, and the auditor's issues. */
export const auditorNavigation: NavigationItem[] = [
  { label: 'Audit activity', displayLabel: 'Activity', icon: LuHistory },
  { label: 'Audit requests', displayLabel: 'Requests', icon: LuFiles },
  { label: 'Audit issues', displayLabel: 'Issues', icon: LuFlag },
];

export const financeNavigation: NavigationItem[] = [
  { label: 'Finance Dashboard', icon: LuLayoutDashboard },
  { label: 'Budget availability', icon: LuWallet },
  { label: 'Approval queue', displayLabel: 'Approvals', icon: LuCircleCheck },
  { label: 'Catalogue approvals', icon: LuClipboardList },
  { label: 'Request review', icon: LuClipboardList },
  { label: 'Financial coding', icon: LuSettings2 },
  { label: 'Payments', icon: LuWallet },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Audit trail', icon: LuSettings2 },
];

export const budgetHolderNavigation: NavigationItem[] = [
  { label: 'Review Requests', icon: LuClipboardList },
  { label: 'Approval queue', icon: LuCircleCheck },
  { label: 'Department approvals', icon: LuBuilding2 },
  { label: 'Incoming requests', icon: LuClipboardList },
  { label: 'Review request', icon: LuSearch },
  { label: 'Approve request', icon: LuClipboardList },
  { label: 'Return request', icon: LuFileText },
  { label: 'Reject request', icon: LuTriangleAlert },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Contracts', icon: LuFileText },
  { label: 'Budget availability', icon: LuWallet },
  { label: 'Reports', icon: LuChartColumn },
];

// Review decisions remain accessible within the workspace, rather than becoming
// separate sidebar destinations. Keep the full registry above for role access.
export const budgetHolderSidebarNavigation: NavigationItem[] = [
  { label: 'Review Requests', displayLabel: 'Request Review', icon: LuClipboardList },
  { label: 'Approval queue', displayLabel: 'Approval', icon: LuCircleCheck },
  { label: 'Budget availability', displayLabel: 'Budget', icon: LuWallet },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Purchase orders', icon: LuClipboardList },
  { label: 'Contracts', icon: LuFileText },
];

export const financeRequestNavigation: NavigationItem[] = [
  { label: 'Approval queue', displayLabel: 'Approvals', icon: LuCircleCheck },
  { label: 'Request review', icon: LuClipboardList },
  { label: 'Payments', icon: LuWallet },
];

export const procurementOfficerNavigation: NavigationItem[] = [
  { label: 'Dashboard', icon: LuLayoutDashboard },
  { label: 'Requisitions', icon: LuClipboardList },
  { label: 'Supplier Management', icon: LuBuilding2 },
  { label: 'Sourcing & RFQs', icon: LuSearch },
  { label: 'Bid Evaluation', icon: LuCircleCheck },
  { label: 'Reports', icon: LuChartColumn },
  { label: 'Purchase Orders', icon: LuFileText },
  { label: 'Deliveries', icon: LuDownload },
  { label: 'Contracts', icon: LuFileText },
];

export const storeManagerNavigation: NavigationItem[] = [
  { label: 'Dashboard', icon: LuLayoutDashboard },
  { label: 'Inventory & Stock', icon: LuPackage },
  { label: 'Purchase Orders', icon: LuClipboardList },
  { label: 'Goods Received Notes', icon: LuFileText },
  { label: 'Goods Return Notes', icon: LuTriangleAlert },
  { label: 'Reports & Analytics', icon: LuActivity },
];

export const contractOfficerNavigation: NavigationItem[] = [
  { label: 'Contract Overview', displayLabel: 'Overview', icon: LuLayoutDashboard },
  { label: 'Contract Register', displayLabel: 'Contracts', icon: LuFolderOpen },
];

export const contractOfficerWorkspaceSections: NavigationItem[] = [
  ...contractOfficerNavigation,
  { label: 'Contract Reviews', displayLabel: 'Reviews & approvals', icon: LuCircleCheck },
  { label: 'Contract Lifecycle', displayLabel: 'Lifecycle & obligations', icon: LuWorkflow },
  { label: 'Contract Documents', displayLabel: 'Documents', icon: LuFileText },
  { label: 'Contract Sign-off', displayLabel: 'Service delivery sign-off', icon: LuShieldCheck },
  { label: 'Contract Alerts', displayLabel: 'Alerts & history', icon: LuTriangleAlert },
];

export const supplierNavigation: NavigationItem[] = [
  { label: 'Dashboard', icon: LuLayoutDashboard },
  { label: 'Opportunities / RFQs', displayLabel: 'Requisitions / RFQs', icon: LuSearch },
  { label: 'My Quotations', icon: LuFileText },
  { label: 'Messages', icon: LuMessagesSquare },
  { label: 'Company Profile', icon: LuUserRound },
  { label: 'Supporting Documents', icon: LuFolderOpen },
  { label: 'Contracts / Awards', icon: LuShieldCheck },
  { label: 'Purchase Orders', icon: LuPackage },
  { label: 'Deliveries', icon: LuTruck },
  { label: 'Invoices & Payments', icon: LuReceipt },
];

export const requestNavigation: NavigationItem[] = [
  { label: 'Item Categorization', icon: LuListFilter },
  { label: 'Requests', icon: LuClipboardList },
  { label: 'Drafts', icon: LuFileText },
];

/** The fold-out groups of the workspace sidebar. */
export type NavigationGroup = 'administration' | 'requests';

export function toggleNavigationGroup(
  openGroup: NavigationGroup | null,
  targetGroup: NavigationGroup,
): NavigationGroup | null {
  return openGroup === targetGroup ? null : targetGroup;
}

// Account access is supplied by the authenticated user, not by duplicating sidebars.
export function navigationForAccess(allowedPages?: readonly string[]): NavigationItem[] {
  if (allowedPages === undefined) return navigation;
  const source = allowedPages.includes('Audit activity')
    ? auditorNavigation
    : allowedPages.includes('Board approvals')
    ? boardNavigation
    : allowedPages.includes('Contract Overview')
    ? contractOfficerNavigation
    : allowedPages.includes('Opportunities / RFQs')
      ? supplierNavigation
      : allowedPages.includes('Executive Dashboard')
        ? executiveNavigation
        : allowedPages.includes('Supplier Management')
          ? procurementOfficerNavigation
          : allowedPages.includes('Finance Dashboard')
            ? financeNavigation
            : allowedPages.includes('Approval queue')
              ? budgetHolderSidebarNavigation
              : allowedPages.includes('Budget availability')
                ? financeNavigation
                : allowedPages.includes('Inventory & Stock')
                  ? storeManagerNavigation
                : navigation;
  return source.filter((item) =>
    (allowedPages.includes(item.label) ||
      (item.label === 'Drafts' && allowedPages.includes('My Drafts'))) &&
    !(allowedPages.includes('Finance Dashboard') && item.label === 'Catalogue approvals'),
  );
}

export function requestNavigationForAccess(allowedPages?: readonly string[]): NavigationItem[] {
  return requestNavigation.filter((item) =>
    allowedPages?.includes(item.label === 'Drafts' ? 'My Drafts' : item.label),
  );
}
