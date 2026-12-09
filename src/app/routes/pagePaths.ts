/**
 * Web addresses for the main app's pages (Phase 3b).
 *
 * Every page name used in src/access/roleProfiles.ts has one address. Addresses are written out
 * here, not generated from the names, so renaming a sidebar label never breaks a bookmark.
 * Names that differ only in capitalisation ("Audit trail" / "Audit Trail") share an address:
 * a role only ever has one of them, and lookups go through the role's own page list.
 *
 * Addresses that existed before Phase 3 keep their meaning and are not listed here because
 * App.tsx resolves them first: /requisitions/:id/edit, ?requestId=, ?deliveryRequisitionId=,
 * /external-approval/:token, /committee-evaluation/:token, ?supplierInvitation=,
 * ?supplierOnboarding=<token>, and the Department Head workspace's /department-head/... and /budgets/...
 */
export const PAGE_PATHS: Record<string, string> = {
  'Approval queue': '/approval-queue',
  Approval: '/approval',
  'Approve request': '/approve-request',
  'Archive & retention': '/archive-and-retention',
  'Audit activity': '/audit-activity',
  'Audit exceptions': '/audit-exceptions',
  'Audit findings': '/audit-findings',
  'Audit issues': '/audit-issues',
  'Audit overview': '/audit-overview',
  'Audit reports': '/audit-reports',
  'Audit requests': '/audit-requests',
  'Audit trail': '/audit-trail',
  'Audit Trail': '/audit-trail',
  'Bid Evaluation': '/bid-evaluation',
  'Board approvals': '/board-approvals',
  'Board exceptions': '/board-exceptional-approvals',
  'Budget availability': '/budget-availability',
  'Allocated Budget': '/allocated-budget',
  'Available Budget': '/available-budget',
  'Committed Budget': '/committed-budget',
  'Exceptional Budget': '/exceptional-budget',
  'Budget controls': '/budget-controls',
  'Budget utilization': '/budget-utilization',
  'Catalogue approvals': '/catalogue-approvals',
  'Company Profile': '/company-profile',
  'Configuration approvals': '/configuration-approvals',
  'Contract Alerts': '/contract-alerts',
  'Contract Documents': '/contract-documents',
  'Contract Lifecycle': '/contract-lifecycle',
  'Contract Overview': '/contract-overview',
  'Contract Register': '/contract-register',
  'Contract Reviews': '/contract-reviews',
  'Contract Sign-off': '/contract-sign-off',
  Contracts: '/contracts',
  'Contracts / Awards': '/contracts-awards',
  'Create Contract': '/create-contract',
  'Create Purchase Order': '/create-purchase-order',
  'Create Purchase Request': '/create-purchase-request',
  'Create Requisition': '/requisitions/new',
  Dashboard: '/dashboard',
  Departments: '/departments',
  Deliveries: '/deliveries',
  'Department approvals': '/department-approvals',
  'Delivery & Inspection': '/delivery-and-inspection',
  'Delivery Tracking': '/delivery-tracking',
  'Executive Dashboard': '/executive-dashboard',
  'Finance Dashboard': '/finance-dashboard',
  'Financial coding': '/financial-coding',
  'Financial years': '/financial-years',
  'Budget lines': '/budget-lines',
  'Cost centres': '/cost-centres',
  'Financial records': '/financial-records',
  'Goods Receipts': '/goods-receipts',
  'Receive Goods': '/receive-goods',
  'Goods Received Notes': '/goods-received-notes',
  'Goods Return Notes': '/goods-return-notes',
  'Incoming requests': '/incoming-requests',
  'Invoices & Payments': '/invoices-and-payments',
  'Inventory & Stock': '/inventory-and-stock',
  'Item Categorization': '/item-categorization',
  Messages: '/messages',
  'My Drafts': '/drafts',
  'My Quotations': '/my-quotations',
  Notifications: '/notifications',
  'Opportunities / RFQs': '/opportunities-rfqs',
  Organisations: '/organisations',
  Payments: '/payments',
  'Personal settings': '/personal-settings',
  'Procurement configuration': '/procurement-configuration',
  'Procurement records': '/procurement-records',
  'Purchase Order Tracking': '/purchase-order-tracking',
  'Purchase orders': '/purchase-orders',
  'Purchase Orders': '/purchase-orders',
  'Purchase Requests': '/purchase-requests',
  'Reject request': '/reject-request',
  Reports: '/reports',
  'Reports & Analytics': '/reports-and-analytics',
  'Request review': '/request-review',
  Requests: '/requests',
  Requisitions: '/requisitions',
  'Return request': '/return-request',
  'Returns & Damages': '/returns-and-damages',
  'Review request': '/review-request',
  'School approvals': '/school-approvals',
  'Sourcing & RFQs': '/sourcing-and-rfqs',
  'Supplier Evaluation': '/supplier-evaluation',
  'Supplier awards': '/supplier-awards',
  'Supplier Requisition Details': '/supplier-requisition-details',
  'Supplier Management': '/supplier-management',
  'Supplier Performance': '/supplier-performance',
  'Supplier Quotations': '/supplier-quotations',
  'Support & activity': '/support-and-activity',
  'Supporting Documents': '/supporting-documents',
  'System settings': '/system-settings',
  'Technical specifications': '/technical-specifications',
  'Users & Permissions': '/users-and-permissions',
  'Verification reviews': '/verification-reviews',
  'Supplier invoices': '/supplier-invoices',
  // Reached from "Create requisition" when the request is not from the catalogue.
  'Other request': '/other-request',
};

/** Paths the web server or other parts of the app own. No page may use one of these. */
export const RESERVED_PATH_PREFIXES = [
  '/backend',
  '/api',
  '/auth',
  '/admin',
  '/static',
  '/external-approval',
  '/committee-evaluation',
  '/board-invitation',
  '/department-head',
  '/budgets',
];

/** The landing page lives at the site root as well as at its own address. */
export const ROOT_PATH = '/';

function normalise(pathname: string) {
  const trimmed = pathname.replace(/\/+$/, '');
  return (trimmed || '/').toLowerCase();
}

/** The address of a page, or null if the page has none (callers then keep the current address). */
export function pathForPage(page: string): string | null {
  return PAGE_PATHS[page] ?? null;
}

/**
 * The page an address shows for a role, or null if it shows none of the role's pages.
 * `/` is the role's landing page. Matching ignores letter case and a trailing slash.
 */
export function pageForPath(
  pathname: string,
  allowedPages: readonly string[],
  landingPage: string,
): string | null {
  const path = normalise(pathname);
  if (path === ROOT_PATH) return landingPage;
  if (path === '/departments' && allowedPages.includes('Organisations')) return 'Organisations';
  for (const page of allowedPages) {
    const candidate = PAGE_PATHS[page];
    if (candidate && candidate.toLowerCase() === path) return page;
  }
  return null;
}
