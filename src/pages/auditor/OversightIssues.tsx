import { useEffect, useState } from 'react';
import type { IssueStatus } from '../../api/audit/workspace.ts';
import { IssuePage } from './IssuePage.tsx';
import { IssuesPage } from './IssuesPage.tsx';
import { SHELL_NAVIGATE_EVENT } from './auditorPages.ts';
import '../../styles/auditor/auditor-workspace.css';

/** The CFO's and board's page for issues the internal auditor escalated (Critical). */
export const OVERSIGHT_ISSUES_PAGE = 'Audit issues';

/** Sent when a notification asks to open one escalated issue. */
export const OPEN_AUDIT_ISSUE_EVENT = 'greenhill:open-audit-issue';

const OVERSIGHT_TABS: { value: IssueStatus; label: string }[] = [
  { value: 'awaiting_reply', label: 'Awaiting reply' },
  { value: 'to_review', label: 'Replied' },
  { value: 'closed', label: 'Closed' },
];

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

function issueFromAddress(): number | null {
  const value = Number(new URLSearchParams(window.location.search).get('issue'));
  return Number.isInteger(value) && value > 0 ? value : null;
}

function writeIssue(id: number | null, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('issue', String(id));
  else url.searchParams.delete('issue');
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`)
    return;
  window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', next);
}

const isRequisition = (type: string) => /requisition/i.test(type);

/**
 * Read-only: the CFO and board see the finding, the owner's reply and what the auditor did, but
 * cannot reply, follow up or close (the server sends no permissions for those).
 */
export function OversightIssues({ onOpenRequest }: { onOpenRequest: (id: number) => void }) {
  const [opened, setOpened] = useState<number | null>(issueFromAddress);

  useEffect(() => {
    const sync = () => setOpened(issueFromAddress());
    const open = (event: Event) => setOpened(Number((event as CustomEvent<number>).detail) || null);
    const backToList = () => {
      writeIssue(null, 'replace');
      setOpened(null);
    };
    window.addEventListener('popstate', sync);
    window.addEventListener(OPEN_AUDIT_ISSUE_EVENT, open);
    window.addEventListener(SHELL_NAVIGATE_EVENT, backToList);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(OPEN_AUDIT_ISSUE_EVENT, open);
      window.removeEventListener(SHELL_NAVIGATE_EVENT, backToList);
    };
  }, []);

  const show = (id: number | null) => {
    writeIssue(id, 'push');
    setOpened(id);
    window.scrollTo?.({ top: 0 });
  };

  if (opened)
    return (
      <IssuePage
        key={opened}
        id={opened}
        backLabel="Audit issues"
        onBack={() => show(null)}
        onChanged={() => undefined}
        onOpenRecord={(issue) => {
          if (isRequisition(issue.record_type) && Number(issue.record_id) > 0)
            onOpenRequest(Number(issue.record_id));
        }}
      />
    );

  return (
    <IssuesPage
      revision={0}
      title="Audit issues"
      description="Critical issues escalated by the internal auditor. Read-only."
      eyebrow="Internal audit"
      tabs={OVERSIGHT_TABS}
      onOpenIssue={(id) => show(id)}
    />
  );
}
