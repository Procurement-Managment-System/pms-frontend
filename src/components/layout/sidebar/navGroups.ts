import {
  LuChartColumn,
  LuFilePlus,
  LuLayoutDashboard,
  LuListFilter,
  LuSlidersHorizontal,
  LuUsers,
  LuWorkflow,
} from 'react-icons/lu';
import type { NavigationItem } from '../../../config/navigation.ts';
import { budgetHolderBudgetSections } from '../../../config/navigation.ts';
import type { SidebarGroup } from './types.ts';

export const CREATE_REQUISITION = 'Create Requisition';

export const PROCUREMENT_CONFIGURATION_PAGE = 'Procurement configuration';

export const procurementConfigurationItems: NavigationItem[] = [
  { label: 'Purchase rules', icon: LuSlidersHorizontal },
  { label: 'Catalogue & categories', displayLabel: 'Catalogue & categories', icon: LuListFilter },
  { label: 'Approval matrix', icon: LuWorkflow },
  { label: 'Performance', displayLabel: 'Supplier performance', icon: LuChartColumn },
];

export function procurementConfigurationTab(label: string): string | undefined {
  return procurementConfigurationItems.some((item) => item.label === label) ? label : undefined;
}

/** The page a sidebar item opens. "Drafts" opens the "My Drafts" page. */
export function destinationFor(label: string): string {
  return label === 'Drafts' ? 'My Drafts' : label;
}

/** Whether the sidebar item for `label` is the current page. */
export function isCurrentItem(page: string, label: string, procurementTab?: string, budgetTab?: string): boolean {
  const tab = procurementConfigurationTab(label);
  if (tab && page === PROCUREMENT_CONFIGURATION_PAGE) return tab === procurementTab;
  if (page === 'Budget availability' && budgetHolderBudgetSections.some((item) => item.label === label))
    return label === budgetTab;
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

/** All role menus use the same grouped renderer; destinations remain caller supplied. */
export function referenceSidebarMenu({
  role,
  items,
  requestItems,
  showDashboard,
  showCreateRequisition,
  showUserDirectory,
}: {
  role?: string;
  items: NavigationItem[];
  requestItems: NavigationItem[];
  showDashboard: boolean;
  showCreateRequisition: boolean;
  showUserDirectory: boolean;
}): { overview?: NavigationItem; groups: SidebarGroup[] } {
  const unique = (rows: NavigationItem[]) => [
    ...new Map(rows.map((row) => [destinationFor(row.label), row])).values(),
  ];
  const overview =
    items.find(({ label }) => /dashboard$|overview$/i.test(label)) ||
    (showDashboard ? { label: 'Dashboard', icon: LuLayoutDashboard } : undefined);
  const pages = unique(items.filter(({ label }) => label !== overview?.label));
  const requests = unique([
    ...(showCreateRequisition ? [{ ...createRequisitionItem, displayLabel: 'New request' }] : []),
    ...requestItems.map((item) => ({
      ...item,
      displayLabel:
        item.label === 'Requests'
          ? 'My requests'
          : item.label === 'Drafts'
            ? 'My drafts'
            : item.displayLabel || item.label,
    })),
  ]).filter(
    ({ label }) => !pages.some((item) => destinationFor(item.label) === destinationFor(label)),
  );
  if (role === 'system-admin')
    return {
      overview,
      groups: adminGroups({ items: pages, requestItems, showCreateRequisition, showUserDirectory }),
    };
  if (role === 'supplier') {
    const groups = supplierGroups(pages, false).map((group) => ({
      ...group,
      title: group.title === 'MAIN' ? 'Opportunities & activity' : 'Company & orders',
    }));
    const used = new Set(groups.flatMap((group) => group.items.map(({ label }) => label)));
    return {
      overview,
      groups: [
        ...groups,
        { title: 'Other', items: pages.filter(({ label }) => !used.has(label)) },
        { title: 'My requests', items: requests },
      ].filter((group) => group.items.length),
    };
  }
  if (role === 'internal-auditor') {
    return {
      overview,
      groups: [
        { title: 'Audit', items: pick(pages, ['Audit activity', 'Audit requests', 'Audit issues']) },
      ].filter((group) => group.items.length),
    };
  }
  if (role === 'store-manager') {
    return {
      overview,
      groups: [
        { title: 'Inventory', items: pick(pages, ['Inventory & Stock']) },
        {
          title: 'Orders & receiving',
          items: pick(pages, ['Purchase Orders', 'Goods Received Notes', 'Goods Return Notes']),
        },
        {
          title: 'Reports & activity',
          items: pick(pages, ['Reports & Analytics']),
        },
        {
          title: 'My requests',
          items: requests.map((item) => ({
            ...item,
            displayLabel:
              item.label === CREATE_REQUISITION
                ? 'Create request'
                : item.label === 'Requests'
                  ? 'My requests'
                  : item.label === 'Drafts'
                    ? 'My drafts'
                    : item.displayLabel || item.label,
          })),
        },
      ].filter((group) => group.items.length),
    };
  }
  if (role === 'reviewer') {
    const reviewerPages = pages.filter(
      ({ label, displayLabel }) =>
        !/purchase orders?|deliver(?:y|ies)|receive goods|goods received|goods return/i.test(
          `${label} ${displayLabel || ''}`,
        ),
    );
    const reports = reviewerPages.filter(({ label }) =>
      /report|audit|notification|alert/i.test(label),
    );
    const work = reviewerPages.filter((item) => !reports.includes(item));
    return {
      overview,
      groups: [
        { title: 'Works', items: work },
        { title: 'Reports & activity', items: reports },
        { title: 'My requests', items: requests },
      ].filter((group) => group.items.length),
    };
  }
  const receiving = pages.filter(({ label }) =>
    ['Delivery Tracking', 'Receive Goods', 'Goods Received Notes', 'Goods Return Notes'].includes(
      label,
    ),
  );
  const finance = pages.filter(
    ({ label }) => /budget|financial|payment|invoice/i.test(label),
  );
  // Supplier awards lead to purchase orders, so they sit with Orders & delivery.
  const vendors = pages.filter(
    ({ label }) =>
      /supplier|vendor|comparison/i.test(label) &&
      !/supplier awards/i.test(label) &&
      !finance.some((item) => item.label === label),
  );
  const reports = pages.filter(
    ({ label }) =>
      /report|audit|notification|alert/i.test(label) &&
      !finance.some((item) => item.label === label) &&
      !vendors.some((item) => item.label === label),
  );
  const fulfilment = pages.filter(
    ({ label }) =>
      /purchase orders?|deliveries|contract|supplier awards/i.test(label) &&
      !(role !== 'contract-officer' && label === 'Contracts') &&
      ![...finance, ...vendors, ...reports].some((item) => item.label === label),
  );
  const used = new Set(
    [...receiving, ...finance, ...vendors, ...reports, ...fulfilment].map(({ label }) => label),
  );
  return {
    overview,
    groups: [
      {
        title: role === 'store-manager' ? 'Inventory' : 'Work',
        items: pages.filter(({ label }) => !used.has(label)),
      },
      { title: 'Goods receiving', items: receiving },
      { title: 'Suppliers', items: vendors },
      { title: role === 'contract-officer' ? 'Contracts repository' : 'Orders & delivery', items: fulfilment },
      { title: role === 'budget-holder' ? 'Budget' : 'Finance', items: finance },
      { title: 'Reports & activity', items: reports },
      { title: 'My requests', items: requests },
    ].filter((group) => group.items.length),
  };
}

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
  const organisation = pick(items, ['Organisations']);
  const finance = pick(items, ['Budget setup']);
  const users = pick(items, ['Users & Permissions']);
  const procurementPage = pick(items, [PROCUREMENT_CONFIGURATION_PAGE]);
  const procurement = procurementPage.length ? procurementConfigurationItems : [];
  const reports = pick(items, ['Reports', 'Support & activity']);
  const categorized = new Set(
    [...organisation, ...finance, ...users, ...procurementPage, ...reports].map(({ label }) => label),
  );
  return [
    { title: 'Organisation & users', items: [...organisation, ...users, ...directory] },
    { title: 'Finance', items: finance },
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
    const orderedRequestItems = ['Requests', 'Item Categorization', 'Drafts'].flatMap((label) =>
      roleRequestItems.filter((item) => item.label === label),
    );
    return [
      {
        title: 'MAIN',
        items: pick(items, ['Dashboard', 'Inventory & Stock']),
      },
      {
        title: 'ORDERS & RECEIVING',
        items: pick(items, ['Purchase Orders', 'Goods Received Notes', 'Goods Return Notes']),
      },
      {
        title: 'REPORTS & ACTIVITY',
        items: pick(items, ['Reports & Analytics']),
      },
      {
        title: 'MY REQUESTS',
        items: [
          ...create.map((item) => ({ ...item, displayLabel: 'Create request' })),
          ...orderedRequestItems.map((item) => ({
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
    ];
  }
  const auditTrail =
    role === 'cfo' || role === 'finance' ? 'Audit trail' : null;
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
