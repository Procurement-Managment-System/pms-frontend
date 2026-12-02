import { useEffect, useState } from 'react';
import type { IssueStatus } from '../../api/audit/workspace.ts';
import { IssuePage } from './IssuePage.tsx';
import { IssuesPage } from './IssuesPage.tsx';
import { SHELL_NAVIGATE_EVENT } from './auditorPages.ts';
import '../../styles/auditor/auditor-workspace.css';
import { OPEN_AUDIT_ISSUE_EVENT, writeIssue } from '../../lib/audit/oversightIssueLinks.ts';

// Moved to lib/ so the shared Header can use them; re-exported for existing imports.
export {
  OPEN_AUDIT_ISSUE_EVENT,
  OVERSIGHT_ISSUES_PAGE,
  notificationAuditIssueId,
  openOversightIssue,
} from '../../lib/audit/oversightIssueLinks.ts';

const OVERSIGHT_TABS: { value: IssueStatus; label: string }[] = [
  { value: 'awaiting_reply', label: 'Awaiting reply' },
  { value: 'to_review', label: 'Replied' },
  { value: 'closed', label: 'Closed' },
];

function issueFromAddress(): number | null {
  const value = Number(new URLSearchParams(window.location.search).get('issue'));
  return Number.isInteger(value) && value > 0 ? value : null;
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
