import { useEffect, useState } from 'react';
import { DepartmentHeadFrame } from '../components/layout/DepartmentHeadFrame.tsx';
import { ProcurementDashboardDesign } from '../components/layout/ProcurementDashboardDesign.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { useAccess } from '../access/useAccess.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import '../styles/department-head/createPurchaseRequest.css';

export function DepartmentDashboardPage({ dark, toggleTheme, onOpenRequests, onNewRequest, onOpenApprovals, onOpenRequest, onReviewRequest }: {
  dark: boolean; toggleTheme: () => void; onOpenRequests: () => void; onOpenApprovals: () => void;
  onNewRequest: () => void; onOpenRequest: (id: string) => void; onReviewRequest?: (id: number) => void;
}) {
  const { profile } = useAccess();
  const sessionUser = useCurrentSessionUser();
  const now = useCurrentTime();
  const reviewer = profile.label === 'Reviewer';
  const firstName = (sessionUser?.name.trim() || 'Reviewer').split(/\s+/)[0];
  const hour = Number(
    new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Kampala',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date(now)),
  );
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const [approvalCount, setApprovalCount] = useState(0);
  const [reviewQueue, setReviewQueue] = useState<RequisitionRecord[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');
  useEffect(() => {
    if (!reviewer) return;
    const controller = new AbortController();
    setQueueLoading(true);
    setQueueError('');
    void requisitionsApi.listReview('', 100, controller.signal)
      .then(setReviewQueue)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setQueueError(error instanceof Error ? error.message : 'Reviewer requests could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setQueueLoading(false); });
    return () => controller.abort();
  }, [reviewer]);
  if (reviewer) {
    return (
      <DepartmentHeadFrame dark={dark} toggleTheme={toggleTheme} activePage="overview" approvalCount={reviewQueue.length}>
        <div className="mx-auto grid w-full max-w-6xl gap-5 px-5 py-7">
          <header>
            <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">MY WORKSPACE</p>
            <h1 className="mb-1 mt-2 text-4xl font-bold text-content">{greeting}, {firstName}</h1>
            <p className="m-0 text-sm text-muted">Review requests for your assigned school, section, department, or request type.</p>
          </header>
          <section className="rounded-xl border border-line bg-panel p-5" aria-labelledby="reviewer-queue-title">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="reviewer-queue-title" className="m-0 text-base font-semibold">Pending review</h2>
              <span className="rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">{queueLoading ? '…' : reviewQueue.length}</span>
            </div>
            {queueLoading ? <p role="status" className="m-0 py-5 text-sm text-muted">Loading assigned requests…</p> : null}
            {queueError ? <p role="alert" className="m-0 py-5 text-sm text-rose-600">{queueError}</p> : null}
            {!queueLoading && !queueError && reviewQueue.length === 0 ? <p className="m-0 py-5 text-sm text-muted">No requests are waiting for your review.</p> : null}
            <ul className="m-0 grid list-none gap-3 p-0">
              {reviewQueue.map((request) => (
                <li key={request.id}>
                  <button type="button" onClick={() => onReviewRequest?.(request.id)} className="flex w-full items-center justify-between gap-4 rounded-lg border border-line p-4 text-left hover:bg-table focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
                    <span className="min-w-0">
                      <strong className="block truncate text-sm text-content">{request.title || 'Purchase request'}</strong>
                      <small className="mt-1 block text-xs text-muted">REQ-{String(request.id).padStart(4, '0')} · {request.department_name || 'Department'} · {request.request_type_display || 'Request'}</small>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-accent">Review</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </DepartmentHeadFrame>
    );
  }
  return (
    <DepartmentHeadFrame
      dark={dark}
      toggleTheme={toggleTheme}
      activePage="overview"
      approvalCount={approvalCount}
      mainClassName="purchase-main department-head-requests department-overview"
    >
      <ProcurementDashboardDesign audience="department" onNewRequest={onNewRequest} onApprovals={onOpenApprovals} onRequests={onOpenRequests} onOpenRequest={onOpenRequest} onReviewRequest={onReviewRequest} onPendingApprovalsCount={setApprovalCount} />
    </DepartmentHeadFrame>
  );
}
