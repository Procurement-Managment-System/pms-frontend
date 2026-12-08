import { request } from '../../api/client.ts';
import type { IssueSeverity, IssueStatus } from '../../api/audit/workspace.ts';
import type { BadgeTone } from '../../design-system/index.ts';

export const severityTone = (severity: IssueSeverity | string): BadgeTone =>
  severity === 'critical' || severity === 'high'
    ? 'danger'
    : severity === 'medium'
      ? 'warning'
      : 'neutral';

export const severityText = (severity: IssueSeverity | string) =>
  severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : '—';

export const STATUS_TEXT: Record<IssueStatus, string> = {
  to_review: 'To review',
  awaiting_reply: 'Awaiting reply',
  closed: 'Closed',
};

/** "DM" for David Mugisha. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

/** Downloads a protected file through the API client, so the auth header is sent. */
export async function downloadFile(url: string, name: string) {
  const blob = await request<Blob>(url, {}, false, 'blob');
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = name;
  link.click();
  URL.revokeObjectURL(objectUrl);
}
