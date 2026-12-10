import { can, type AccessProfile } from '../../access/roleProfiles.ts';
import { pageForPath } from './pagePaths.ts';

export const unavailableWorkspaceMessage = 'This page is not available for your role.';

const departmentHeadAddresses = new Set([
  '/department-head', '/department-head/approvals', '/department-head/purchase-requests',
  '/department-head/contracts',
  '/department-head/technical-specifications', '/department-head/reports',
  '/department-head/help-support', '/department-head/profile', '/department-head/notifications',
  '/department-head/item-categorization', '/department-head/drafts', '/department-head/my-requests',
  '/department-head/create-request', '/department-head/new-request',
]);
const reviewerAddresses = new Set([
  '/department-head',
  '/department-head/approvals',
  '/department-head/purchase-requests',
  '/department-head/help-support',
  '/department-head/profile',
  '/department-head/notifications',
]);

export function canOpenWorkspaceAddress(access: AccessProfile, pathname: string): boolean {
  if (pathname === '/') return true;
  if (access.id === 'reviewer') {
    const path = pathname.toLowerCase();
    if (path === '/budgets' || path.startsWith('/budgets/') || path.startsWith('/budget-')) {
      return false;
    }
    if (access.label === 'Reviewer') return reviewerAddresses.has(pathname);
    return departmentHeadAddresses.has(pathname) ||
      /^\/department-head\/requests\/\d+$/.test(pathname);
  }
  if (access.id === 'system-admin' || access.id === 'general-user' || access.id === 'contract-officer') {
    return true;
  }
  if (/^\/requisitions\/(?:new|\d+\/edit)$/.test(pathname) || pathname === '/other-request') {
    return can(access, 'createRequisition');
  }
  return pageForPath(pathname, access.pages, access.landingPage) !== null;
}
