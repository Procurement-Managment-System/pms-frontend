import { clearSessionCsrfToken, request } from '../api/client.ts';
import { clearAccountDrafts } from './accountDraftStorage.ts';

import { clearSupplierRfqSelection } from './supplierRfqSelection.ts';

let pendingLogout: Promise<void> | undefined;

/** End the real session before clearing local identity or leaving the workspace. */
export function logout(): Promise<void> {
  if (pendingLogout) return pendingLogout;
  pendingLogout = (async () => {
    // Another tab or a login can rotate the CSRF token cached by this tab.
    const session = await request<{ user?: { id: string | number } | null }>(
      '/auth/session/',
      { cache: 'no-store' },
    );
    const result = await request<{ redirectTo?: string; ssoEnabled?: boolean }>('/auth/logout/', { method: 'POST' });
    clearSessionCsrfToken();
    clearAccountDrafts(session.user?.id);
    try {
      clearSupplierRfqSelection(session.user?.id);
      window.sessionStorage.removeItem('greenhill-dev-preview-user');
      window.sessionStorage.removeItem('greenhill-dev-role-preview');
      window.sessionStorage.removeItem('greenhill.department-head.pending-approvals');
      window.sessionStorage.removeItem('greenhill.department-head.approvals-completed');
      window.sessionStorage.removeItem('greenhill.budget-holder.approvals-completed');
      if (session.user?.id != null) {
        window.sessionStorage.removeItem(`greenhill.budget-holder.approvals-completed.${session.user.id}`);
      }
      window.sessionStorage.removeItem('greenhill-store-demo-grns');
      window.sessionStorage.removeItem('greenhill-store-demo-last-grn');
      window.sessionStorage.removeItem('greenhill-store-demo-returns');
      window.localStorage.removeItem('gh-profile');
      window.localStorage.removeItem('gh-drafts');
      window.localStorage.removeItem('gh-requisition-drafts');
      window.localStorage.removeItem('greenhill.technical-specification-delegations');
    } catch {
      // Restricted browser storage must not prevent leaving an ended session.
    }
    window.location.replace(result.redirectTo ?? (result.ssoEnabled ? '/supplier/sign-in' : '/'));
  })().finally(() => {
    pendingLogout = undefined;
  });
  return pendingLogout;
}
