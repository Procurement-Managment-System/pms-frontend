import { useState } from 'react';
import { LuBell, LuClipboardList, LuCircleCheck, LuRotateCcw, LuCircleX } from 'react-icons/lu';
import { Button, DashboardMetricCard, DashboardPanel, DashboardTable, InlineAlert, PageHeader } from '../design-system/index.ts';
import { ReviewerFrame } from '../components/layout/ReviewerFrame.tsx';
import { RequestDrawer } from '../components/approvals/CatalogueDecisionQueue.tsx';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useReviewerTopBar } from '../components/layout/reviewerNavigation.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { formatDate, formatGreeting } from '../lib/format/index.ts';
import { useReviewerWork } from '../hooks/reviewer/useReviewerWork.ts';

export function ReviewerDashboardPage({ dark, toggleTheme, onOpenRequests, onReviewRequest }: {
  dark: boolean;
  toggleTheme: () => void;
  onOpenRequests?: () => void;
  onOpenRequest?: (id: string) => void;
  onReviewRequest?: (id: number) => void;
}) {
  const [openCatalogue, setOpenCatalogue] = useState<number | null>(null);
  const {data, loading, error, refresh} = useReviewerWork();
  const topBar = useReviewerTopBar();
  const sessionUser = useCurrentSessionUser();
  const greeting = formatGreeting(useCurrentTime());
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
