import { useEffect, useState, type ReactNode } from 'react';
import type { IssueTarget } from '../../api/audit/workspace.ts';
import { ActivityPage } from './ActivityPage.tsx';
import { AuditRequestPage } from './AuditRequestPage.tsx';
import { IssuePage } from './IssuePage.tsx';
import { IssuesPage } from './IssuesPage.tsx';
import { RaiseIssueDialog } from './RaiseIssueDialog.tsx';
import { RequestsPage } from './RequestsPage.tsx';
import { SHELL_NAVIGATE_EVENT } from './auditorPages.ts';
import '../../styles/auditor/auditor-workspace.css';

/** What is open on top of a list: a request on Requests, an issue on Issues. */
interface Opened {
  request: number | null;
  issue: number | null;
}

const NOTHING_OPEN: Opened = { request: null, issue: null };

const idParam = (params: URLSearchParams, name: string) => {
  const value = Number(params.get(name));
  return Number.isInteger(value) && value > 0 ? value : null;
};

function openedFromAddress(): Opened {
  const params = new URLSearchParams(window.location.search);
  return { request: idParam(params, 'request'), issue: idParam(params, 'issue') };
}

function writeAddress(opened: Opened, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  url.searchParams.delete('record');
  url.searchParams.delete('tab');
  for (const name of ['request', 'issue'] as const) {
    const value = opened[name];
    if (value) url.searchParams.set(name, String(value));
    else url.searchParams.delete(name);
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next === `${window.location.pathname}${window.location.search}${window.location.hash}`)
    return;
  window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', next);
}

const isRequisition = (type: string) => /requisition/i.test(type);

/**
 * Internal Auditor workspace: Activity, Requests and Issues. Procurement records are read-only;
 * the only thing an auditor creates is an issue.
 *
 * An open request or issue lives in the address (`?request=26`, `?issue=5`), so Back, refresh
 * and shared links return to it.
 */
export function AuditorWorkspace({
  page,
  navigate,
  notify,
}: {
  page: string;
  navigate: (page: string) => void;
  notify: (message: string) => void;
}) {
  const [opened, setOpened] = useState<Opened>(openedFromAddress);
  const [raising, setRaising] = useState<{ target: IssueTarget; key: number } | null>(null);
  const [revision, setRevision] = useState(0);
  /** Set just before moving to another page, so that page opens the right request or issue. */
  const [pending, setPending] = useState<Opened | null>(null);

  useEffect(() => {
    const sync = () => setOpened(openedFromAddress());
    const backToList = () => {
      writeAddress(NOTHING_OPEN, 'replace');
      setOpened(NOTHING_OPEN);
    };
    window.addEventListener('popstate', sync);
    window.addEventListener(SHELL_NAVIGATE_EVENT, backToList);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(SHELL_NAVIGATE_EVENT, backToList);
    };
  }, []);

  // A different page opens what was asked for, or what the address says.
  const [shownPage, setShownPage] = useState(page);
  if (shownPage !== page) {
    setShownPage(page);
    setOpened(pending ?? openedFromAddress());
    setPending(null);
  }

  // Keep the address in step after a page change (the shell may have rewritten it).
  useEffect(() => {
    writeAddress(opened, 'replace');
  }, [opened, page]);

  const open = (next: Opened) => {
    writeAddress(next, 'push');
    setOpened(next);
    window.scrollTo?.({ top: 0 });
  };

  const openOn = (target: string, next: Opened) => {
    if (target === page) {
      open(next);
      return;
    }
    setPending(next);
    navigate(target);
  };

  const openRequest = (id: number) => openOn('Audit requests', { request: id, issue: null });
  const openIssue = (id: number) => openOn('Audit issues', { request: null, issue: id });
  const raiseIssue = (target: IssueTarget) => setRaising({ target, key: Date.now() });

  let content: ReactNode;
  if (page === 'Audit requests') {
    content = opened.request ? (
      <AuditRequestPage
        key={`${opened.request}-${revision}`}
        id={opened.request}
        onBack={() => open(NOTHING_OPEN)}
        onRaiseIssue={raiseIssue}
        onOpenIssue={openIssue}
      />
    ) : (
      <RequestsPage onOpenRequest={(id) => open({ request: id, issue: null })} />
    );
  } else if (page === 'Audit issues') {
    content = opened.issue ? (
      <IssuePage
        key={opened.issue}
        id={opened.issue}
        onBack={() => open(NOTHING_OPEN)}
        onChanged={() => setRevision((value) => value + 1)}
        onOpenRecord={(issue) => {
          if (isRequisition(issue.record_type) && Number(issue.record_id) > 0)
            openRequest(Number(issue.record_id));
        }}
      />
    ) : (
      <IssuesPage revision={revision} onOpenIssue={(id) => open({ request: null, issue: id })} />
    );
  } else {
    content = <ActivityPage onRaiseIssue={raiseIssue} />;
  }

  return (
    <>
      {content}
      <RaiseIssueDialog
        key={raising?.key ?? 'closed'}
        target={raising?.target ?? null}
        onClose={() => setRaising(null)}
        onRaised={(reference) => {
          setRaising(null);
          setRevision((value) => value + 1);
          notify(`${reference} raised`);
        }}
      />
    </>
  );
}
