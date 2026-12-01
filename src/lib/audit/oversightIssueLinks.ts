/**
 * Links to the CFO's and board's "Audit issues" page. Kept below components/ and pages/, so the
 * shared Header can open an escalated issue without importing a page.
 */

/** The CFO's and board's page for issues the internal auditor escalated (Critical). */
export const OVERSIGHT_ISSUES_PAGE = 'Audit issues';

/** Sent when a notification asks to open one escalated issue. */
export const OPEN_AUDIT_ISSUE_EVENT = 'greenhill:open-audit-issue';

/** An escalated issue's notification: `related_type` is the audit finding model. */
export function notificationAuditIssueId(notification: {
  related_type: string;
  related_id: string | number;
}): number | null {
  const id = Number(notification.related_id);
  return notification.related_type.trim().toLowerCase() === 'audit.auditfinding' &&
    Number.isSafeInteger(id) &&
    id > 0
    ? id
    : null;
}

/** Opens the issue page from anywhere in the shell (the notification bell). */
export function openOversightIssue(navigate: (page: string) => void, id: number) {
  navigate(OVERSIGHT_ISSUES_PAGE);
  writeIssue(id, 'replace');
  window.dispatchEvent(new CustomEvent(OPEN_AUDIT_ISSUE_EVENT, { detail: id }));
}

/** Keeps the open issue in the address (?issue=5). */
export function writeIssue(id: number | null, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('issue', String(id));
  else url.searchParams.delete('issue');
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`)
    return;
  window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', next);
}
