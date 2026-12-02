import { LuBell, LuCalendarClock, LuCheck, LuPaperclip, LuUpload, LuX } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import type { AuditIssue, IssueSeverity, IssueStatus } from '../../api/audit/workspace.ts';
import { Badge, type BadgeTone } from '../../design-system/index.ts';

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

/** The coloured dot before an issue title: red critical, orange high, yellow medium, grey low. */
export function SeverityDot({ severity }: { severity: IssueSeverity | string }) {
  return (
    <span
      className={`auditor-severity-dot auditor-severity-dot--${severity}`}
      title={severityText(severity)}
    />
  );
}

/** The one label an issue needs in a list: Replied, Escalated, Follow-up or Overdue. */
export function IssueFlag({ issue }: { issue: AuditIssue }) {
  if (issue.status === 'to_review')
    return (
      <Badge tone="success" icon={<LuCheck aria-hidden="true" />}>
        Replied
      </Badge>
    );
  if (issue.status !== 'awaiting_reply') return null;
  if (issue.overdue) return <Badge tone="danger">Overdue</Badge>;
  if (issue.escalated)
    return (
      <Badge tone="danger" icon={<LuBell aria-hidden="true" />}>
        Escalated
      </Badge>
    );
  if (issue.follow_up_count > 0)
    return (
      <Badge tone="info" icon={<LuCalendarClock aria-hidden="true" />}>
        Follow-up
      </Badge>
    );
  return null;
}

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

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** "Add files": chosen files as removable chips, up to 10 MB each. */
export function EvidenceFiles({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  return (
    <div className="auditor-chips">
      {files.map((file) => (
        <span key={`${file.name}-${file.size}`} className="auditor-chip">
          <LuPaperclip aria-hidden="true" />
          {file.name}
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            onClick={() => onChange(files.filter((item) => item !== file))}
          >
            <LuX aria-hidden="true" />
          </button>
        </span>
      ))}
      <label className="auditor-add-files">
        <LuUpload aria-hidden="true" /> Add files
        <input
          type="file"
          className="sr-only"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.docx"
          onChange={(event) => {
            const chosen = Array.from(event.target.files ?? []).filter(
              (file) => file.size <= MAX_FILE_BYTES,
            );
            onChange([...files, ...chosen]);
            event.target.value = '';
          }}
        />
      </label>
    </div>
  );
}
