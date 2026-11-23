import { LuFilePlus, LuLayoutDashboard, LuUsers } from 'react-icons/lu';
import type { NavigationItem } from '../../../config/navigation.ts';
import type { SidebarGroup } from './types.ts';

export const CREATE_REQUISITION = 'Create Requisition';

/** The page a sidebar item opens. "Drafts" opens the "My Drafts" page. */
export function destinationFor(label: string): string {
  return label === 'Drafts' ? 'My Drafts' : label;
}

/** Whether the sidebar item for `label` is the current page. */
export function isCurrentItem(page: string, label: string): boolean {
  if (page === destinationFor(label)) return true;
  // Every contract page except the overview belongs to the register.
  return (
    label === 'Contract Register' && page.startsWith('Contract ') && page !== 'Contract Overview'
  );
}

/** Whether `page` is one of the request pages, so the Requests group starts open. */
export function isRequestPage(page: string, requestItems: NavigationItem[]): boolean {
  return (
    page === 'My Drafts' ||
    page === CREATE_REQUISITION ||
    requestItems.some((item) => item.label === page)
  );
}

const myRequests = (item: NavigationItem): NavigationItem =>
  item.label === 'Requests' ? { ...item, displayLabel: 'My Requests' } : item;
const pick = (items: NavigationItem[], labels: string[]) =>
  items.filter(({ label }) => labels.includes(label));
const createRequisitionItem: NavigationItem = { label: CREATE_REQUISITION, icon: LuFilePlus };

/** Admin reference sidebar: category membership is separate from presentation. */
export function adminGroups({
  items,
  requestItems,
  showCreateRequisition,
  showUserDirectory,
}: {
  items: NavigationItem[];
  requestItems: NavigationItem[];
  showCreateRequisition: boolean;
  showUserDirectory: boolean;
}): SidebarGroup[] {
  const directory: NavigationItem[] =
    showUserDirectory && !items.some(({ label }) => label === 'Users & Permissions')
      ? [{ label: 'Users & Permissions', displayLabel: 'Users & permissions', icon: LuUsers }]
      : [];
  const organisation = pick(items, ['Organisations', 'Users & Permissions']);
  const procurement = pick(items, ['Procurement configuration']);
  const reports = pick(items, ['Reports', 'Support & activity']);
  const categorized = new Set(
    [...organisation, ...procurement, ...reports].map(({ label }) => label),
  );
  return [
    { title: 'Organisation & users', items: [...organisation, ...directory] },
    { title: 'Procurement', items: procurement },
    { title: 'System', items: items.filter(({ label }) => !categorized.has(label)) },
    { title: 'Reports & support', items: reports },
    {
      title: 'My requests',
      items: [
        ...(showCreateRequisition
          ? [{ ...createRequisitionItem, displayLabel: 'New request' }]
          : []),
        ...requestItems.map((item) => ({
          ...item,
          displayLabel:
            item.label === 'Requests'
              ? 'My requests'
              : item.label === 'Drafts'
                ? 'My drafts'
                : item.displayLabel || item.label,
        })),
      ],
    },
  ].filter((group) => group.items.length > 0);
}

/** Workspace look, Supplier: two fixed headings. */
export function supplierGroups(items: NavigationItem[], showDashboard: boolean): SidebarGroup[] {
  return [
    {
      title: 'MAIN',
      items: [
        ...(showDashboard ? [{ label: 'Dashboard', icon: LuLayoutDashboard }] : []),
        ...pick(items, ['Opportunities / RFQs', 'My Quotations', 'Messages', 'Notifications']),
      ],
    },
    {
      title: 'MANAGE',
      items: pick(items, [
        'Company Profile',
        'Supporting Documents',
        'Contracts / Awards',
        'Purchase Orders',
        'Deliveries',
        'Invoices & Payments',
      ]),
    },
  ];
}

/** Workspace look, System Admin and General User: the title of the first fold-out group. */
export function workspaceGroupTitle(role: string | undefined): string {
  return role === 'general-user' ? 'MY WORKSPACE' : 'ADMINISTRATION';
}

/** Operations look: the groups and their items, per role. */
export function operationsGroups({
  role,
  items: roleItems,
  requestItems: roleRequestItems,
  showDashboard,
  showCreateRequisition,
}: {
  role?: string;
  items: NavigationItem[];
  requestItems: NavigationItem[];
  showDashboard: boolean;
  showCreateRequisition: boolean;
}): SidebarGroup[] {
  const create = showCreateRequisition ? [createRequisitionItem] : [];
  const storeManager = role === 'store-manager';
  const items = storeManager
    ? [...roleItems]
    : roleItems.map((item) =>
        /dashboard$/i.test(item.label) ? { ...item, displayLabel: 'Overview' } : item,
      );
  if (showDashboard && !items.some((item) => /dashboard|overview/i.test(item.label))) {
    items.unshift({ label: 'Dashboard', displayLabel: 'Overview', icon: LuLayoutDashboard });
  }
  if (storeManager) {
    return [
      {
        title: 'MAIN',
        items: pick(items, ['Dashboard', 'Inventory & Stock']),
      },
      {
        title: 'GOODS RECEIVING',
        items: pick(items, [
          'Delivery Tracking',
          'Receive Goods',
          'Goods Received Notes',
          'Goods Return Notes',
        ]),
      },
      {
        title: 'MANAGE',
        items: pick(items, ['Purchase Orders', 'Reports & Analytics', 'Notifications']),
      },
    ];
  }
  const auditTrail =
    role === 'cfo' ? 'Audit trail' : role === 'budget-holder' ? 'Audit Trail' : null;
  const finance = items.filter(
    (item) => /budget|report|financial/i.test(item.label) || item.label === auditTrail,
  );
  const vendors = items.filter((item) => /supplier|vendor|comparison/i.test(item.label));
  const main = items.filter((item) => !finance.includes(item) && !vendors.includes(item));
  return [
    { title: 'MAIN', items: main },
    { title: 'VENDORS', items: vendors },
    { title: 'FINANCE', items: finance },
    { title: 'REQUESTS', items: [...create, ...roleRequestItems.map(myRequests)] },
  ];
}
