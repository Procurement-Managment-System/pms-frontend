import { can, type AccessProfile } from '../../access/roleProfiles.ts';
import { pageForPath } from './pagePaths.ts';

export const unavailableWorkspaceMessage = 'This page is not available for your role.';

const reviewerAddresses = new Set([
  '/reviewer', '/reviewer/approvals', '/reviewer/purchase-requests',
  '/reviewer/contracts',
  '/reviewer/technical-specifications', '/reviewer/reports',
  '/reviewer/help-support', '/reviewer/profile', '/reviewer/notifications',
  '/reviewer/item-categorization', '/reviewer/drafts', '/reviewer/my-requests',
  '/reviewer/create-request', '/reviewer/new-request',
]);
export function canOpenWorkspaceAddress(access: AccessProfile, pathname: string): boolean {
  if (pathname === '/') return true;
  if (access.id === 'reviewer') {
    const path = pathname.toLowerCase();
    if (path === '/budgets' || path.startsWith('/budgets/') || path.startsWith('/budget-')) {
      return false;
    }
    if (access.label === 'Reviewer') {
      return reviewerAddresses.has(path) || /^\/reviewer\/requests\/\d+$/.test(path);
    }
    return reviewerAddresses.has(pathname) ||
      /^\/reviewer\/requests\/\d+$/.test(pathname);
  }
  if (access.id === 'system-admin' || access.id === 'general-user' || access.id === 'contract-officer') {
    return true;
  }
  if (/^\/requisitions\/(?:new|\d+\/edit)$/.test(pathname) || pathname === '/other-request') {
    return can(access, 'createRequisition');
  }
  return pageForPath(pathname, access.pages, access.landingPage) !== null;
}
