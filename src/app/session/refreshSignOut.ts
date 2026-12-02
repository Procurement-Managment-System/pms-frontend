import { clearSessionCsrfToken, request } from '../../api/client.ts';

/** Shown on the sign-in page after a refresh ended the session. */
export const REFRESH_SIGN_OUT_MESSAGE = 'For your security, please sign in again after refreshing the page.';

/** True when the browser says this page load was a refresh (F5, Ctrl+R or the reload button). */
export function pageWasRefreshed(): boolean {
  try {
    const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    return entry?.type === 'reload';
  } catch {
    return false;
  }
}

/**
 * Ends the server session. Unlike Logout, it keeps drafts and the page address, so the user
 * returns to the same page after signing in again. A failed request still asks for sign-in.
 */
export async function endSessionAfterRefresh(): Promise<true> {
  try {
    await request('/auth/logout/', { method: 'POST' });
  } catch {
    // The sign-in page is shown either way; signing in again replaces the session.
  }
  clearSessionCsrfToken();
  return true;
}

let pending: Promise<boolean> | undefined;

/** Once per page load: resolves true when the page was refreshed and the user must sign in again. */
export function signOutIfRefreshed(refreshed = pageWasRefreshed()): Promise<boolean> {
  pending ??= refreshed ? endSessionAfterRefresh() : Promise.resolve(false);
  return pending;
}
