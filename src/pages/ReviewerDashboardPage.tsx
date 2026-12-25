import { useEffect, useState } from 'react';
import { LuBell, LuClipboardList, LuCircleCheck, LuRotateCcw, LuCircleX } from 'react-icons/lu';
import { Button, DashboardMetricCard, DashboardPanel, DashboardTable, InlineAlert, PageHeader } from '../design-system/index.ts';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { RequestDrawer } from '../components/approvals/CatalogueDecisionQueue.tsx';
import { CATALOGUE_DECISION_HISTORY_PATH, type CatalogueDecisionHistoryEntry } from '../components/approvals/CatalogueDecisionHistory.tsx';
import { CATALOGUE_QUEUE_PATH, type CatalogueQueueEntry } from '../api/requisitions/catalogueWorkflow.ts';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';
import { notificationsApi } from '../api/activity/notifications.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useReviewerTopBar } from '../components/layout/reviewerNavigation.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { useRequestResult } from '../hooks/useRequestResult.ts';
import { formatDate, formatGreeting } from '../lib/format/index.ts';
import { catalogueWorkItems } from '../utils/catalogueDecisions.ts';
import { getReviewableApprovals } from '../utils/reviewerApprovals.ts';
import { buildDecisionHistoryRows } from '../utils/approvalHistory.ts';

type ReviewRow = {
  id: number; title: string; requester: string; date: string | null; catalogue: boolean;
};

async function loadReviewerWork(signal: AbortSignal) {
  const [catalogue, legacy, decisions, history, alerts] = await Promise.allSettled([
    listRecords<CatalogueQueueEntry>(CATALOGUE_QUEUE_PATH, signal),
    requisitionsApi.listReview('', 100, signal),
    listRecords<CatalogueDecisionHistoryEntry>(CATALOGUE_DECISION_HISTORY_PATH, signal),
    requisitionsApi.listReviewHistory(signal),
    notificationsApi.list(signal),
  ]);
  const catalogueRows = catalogue.status === 'fulfilled' ? catalogue.value : [];
  const catalogueIds = new Set(catalogueRows.map(row => row.id));
  const pending: ReviewRow[] = [
    ...catalogueRows.filter(row => catalogueWorkItems(row).some(work => work.kind === 'review'))
      .map(row => ({id: row.id, title: row.title, requester: row.requester_name || '—', date: row.submitted_at ?? null, catalogue: true})),
    ...getReviewableApprovals(legacy.status === 'fulfilled' ? legacy.value : [])
      .filter(row => !catalogueIds.has(row.id))
      .map(row => ({id: row.id, title: row.title, requester: row.requester_name || '—', date: row.submitted_at || row.created_at, catalogue: false})),
  ].sort((a,b) => String(a.date ?? '').localeCompare(String(b.date ?? '')));
  // Count the reviewer's latest recorded decision per requisition; actionable requests take precedence.
  const pendingIds = new Set(pending.map(row => row.id));
  const latest = new Map<number, { decision: string; date: string }>();
  const add = (id: number, decision: string, date: string) => {
    if (pendingIds.has(id)) return;
    if (!latest.has(id) || date >= latest.get(id)!.date) latest.set(id,{decision,date});
  };
  if (history.status === 'fulfilled') {
    for (const row of buildDecisionHistoryRows(history.value)) add(row.record.id,row.decision.toLowerCase(),row.date);
  }
  if (decisions.status === 'fulfilled') {
    for (const row of decisions.value.filter(row => row.stage === 'review')) add(row.requisition,row.decision,row.decided_at);
  }
  const counts = { approved: 0, returned: 0, rejected: 0 };
  for (const {decision} of latest.values()) if (decision === 'approved' || decision === 'returned' || decision === 'rejected') counts[decision]++;
  return {
    pending, counts,
    queueComplete: catalogue.status === 'fulfilled' && legacy.status === 'fulfilled',
    historyComplete: decisions.status === 'fulfilled' && history.status === 'fulfilled',
    unread: alerts.status === 'fulfilled' ? alerts.value.filter(item => !item.is_read).length : null,
  };
}

export function ReviewerDashboardPage({ dark, toggleTheme, onOpenRequests, onReviewRequest }: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests?: () => void;
  onOpenRequest?: (id: string) => void;
  onReviewRequest?: (id: number) => void;
}) {
  const [revision, setRevision] = useState(0);
  const [openCatalogue, setOpenCatalogue] = useState<number | null>(null);
  const refresh = () => setRevision(value => value + 1);
  const {data, loading, error} = useRequestResult(loadReviewerWork, 'Unable to load your review queue.', true, revision);
  const topBar = useReviewerTopBar();
  const sessionUser = useCurrentSessionUser();
  const greeting = formatGreeting(useCurrentTime());
  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (path.startsWith('/api/requisitions/') || path.startsWith('/api/notifications/')) setRevision(value => value + 1);
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);
  const pending = data?.pending ?? [];
  const count = (value: number | undefined, complete: boolean | undefined) => loading && !data ? '…' : complete ? value ?? 0 : '—';
  return (
    <ReviewerFrame dark={dark} toggleTheme={toggleTheme} activePage="overview" approvalCount={data?.queueComplete ? pending.length : undefined} mainClassName="purchase-main department-head-requests">
      <div className="reviewer-focused-dashboard mx-auto grid w-full gap-5">
        <PageHeader title={`${greeting}, ${sessionUser?.name.trim() || 'Reviewer'}`} />
        <section aria-label="Review summary" className="requester-metrics">
          <DashboardMetricCard label="Pending review" value={count(pending.length,data?.queueComplete)} icon={LuClipboardList} tone="brand" />
          <DashboardMetricCard label="Reviewed" value={count(data?.counts.approved,data?.historyComplete)} icon={LuCircleCheck} tone="success" />
          <DashboardMetricCard label="Returned" value={count(data?.counts.returned,data?.historyComplete)} icon={LuRotateCcw} tone="warning" />
          <DashboardMetricCard label="Rejected" value={count(data?.counts.rejected,data?.historyComplete)} icon={LuCircleX} tone="danger" />
        </section>
        {(error || (data && (!data.queueComplete || !data.historyComplete || data.unread === null))) && <InlineAlert tone="error">{error || 'Some review information could not be loaded.'} <button type="button" onClick={refresh} className="underline">Retry</button></InlineAlert>}
        <div className="requester-primary-grid">
          <DashboardPanel title="Awaiting your review" action={onOpenRequests && <Button size="sm" variant="ghost" onClick={onOpenRequests}>View all</Button>}>
            {loading && !data ? <p role="status" className="p-4 text-muted">Loading review queue…</p> : pending.length ? <DashboardTable headers={['Request', 'Requested by', 'Submitted', 'Action']} className="reviewer-queue-table">
              {pending.slice(0,6).map(row => <tr key={row.id}>
                <td><strong>{row.title || 'Untitled request'}</strong><small className="block text-muted">REQ-{String(row.id).padStart(4,'0')}</small></td>
                <td>{row.requester}</td><td>{formatDate(row.date)}</td>
                <td><Button size="sm" variant="outline" onClick={() => row.catalogue ? setOpenCatalogue(row.id) : onReviewRequest?.(row.id)}>Review</Button></td>
              </tr>)}
            </DashboardTable> : <p className="p-4 text-muted">{data?.queueComplete ? 'Nothing is waiting for your review.' : 'Review queue unavailable.'}</p>}
          </DashboardPanel>
          <DashboardPanel title="Notifications" action={<Button variant="ghost" size="sm" onClick={() => topBar?.openPage('Notifications')}>View all</Button>}>
            <div className="flex items-center gap-3 py-3"><LuBell size={22} aria-hidden="true"/><span>{data?.unread == null ? loading ? 'Loading alerts…' : 'Alerts unavailable' : `${data.unread} unread ${data.unread === 1 ? 'alert' : 'alerts'}`}</span></div>
          </DashboardPanel>
        </div>
      </div>
      {openCatalogue !== null && <RequestDrawer id={openCatalogue} onClose={() => setOpenCatalogue(null)} onChanged={refresh} />}
    </ReviewerFrame>
  );
}
