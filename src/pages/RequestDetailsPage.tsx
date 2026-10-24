import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { LuArrowLeft } from 'react-icons/lu';
import { deliveriesApi, type DeliveryRecord } from '../api/requests/deliveries.ts';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import {
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import ProgressTracker from '../components/Requests/ProgressTracker.tsx';
import type { WorkflowStage } from '../types/requests.ts';
import '../styles/requests/requests.css';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
  headerAddon?: ReactNode;
}

const statusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Under review',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
  REJECTED: 'Rejected',
  DELIVERED: 'Delivered',
  RECEIVED: 'Received by procurement',
  VERIFIED: 'Delivered',
  DISPUTED: 'Delivery issue reported',
};

const statusColors: Record<string, string> = {
  DRAFT: 'bg-slate-500/15 text-slate-300',
  SUBMITTED: 'bg-amber-500/15 text-amber-300',
  APPROVED: 'bg-emerald-500/15 text-emerald-300',
  RETURNED: 'bg-orange-500/15 text-orange-300',
  REJECTED: 'bg-rose-500/15 text-rose-300',
  DELIVERED: 'bg-sky-500/15 text-sky-300',
  RECEIVED: 'bg-cyan-500/15 text-cyan-300',
  VERIFIED: 'bg-sky-500/15 text-sky-300',
  DISPUTED: 'bg-rose-500/15 text-rose-300',
};

const actionLabels: Record<RequisitionReviewEvent['action'], string> = {
  SUBMITTED: 'Submitted for review',
  RESUBMITTED: 'Resubmitted for review',
  APPROVED: 'Approved',
  RETURNED: 'Returned for changes',
  REJECTED: 'Rejected',
};

function formatStageDate(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
        date,
      );
}

function buildStageProgress(
  route: WorkflowRoute | null,
  request: RequisitionRecord,
  history: RequisitionReviewEvent[],
  delivery: DeliveryRecord | null,
): WorkflowStage[] {
  if (!route) return [];
  const latestReturn = [...history].reverse().find((event) => event.action === 'RETURNED');
  const lastSubmitIndex = history.reduce(
    (last, event, index) =>
      event.action === 'SUBMITTED' || event.action === 'RESUBMITTED' ? index : last,
    -1,
  );
  const currentCycle = history.slice(lastSubmitIndex + 1);
  const approvalEvents = currentCycle.filter((event) => event.action === 'APPROVED');
  const approvalStages = route.stages.filter((stage) => stage.approval_level !== null);
  const matchedApprovalIndex = approvalStages.findIndex(
    (stage) =>
      stage.approval_level === request.current_level ||
      stage.approval_level_name === request.current_level_name ||
      stage.name === request.current_level_name,
  );
  const activeApprovalIndex =
    matchedApprovalIndex >= 0
      ? matchedApprovalIndex
      : request.status === 'SUBMITTED' && approvalEvents.length < approvalStages.length
        ? approvalEvents.length
        : -1;
  const isReturned = request.status === 'DRAFT' && latestReturn !== undefined;
  const isApproved = ['APPROVED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(
    request.status,
  );
  const procurementComplete = ['RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].includes(
    request.status,
  );
  const deliveryRecorded = ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status);
  const deliveryVerified = request.status === 'VERIFIED' || delivery?.verification === 'confirmed';
  const deliveryDisputed = request.status === 'DISPUTED' || delivery?.verification === 'disputed';
  let nextProcurementActive = false;
  let nextDeliveryActive = false;
  let approvalIndex = 0;

  return route.stages.map((stage): WorkflowStage => {
    const name = stage.name.toLowerCase();
    const isProcurementStage = stage.approval_level === null && /procurement/i.test(name);
    const isReceiptStage =
      stage.approval_level === null && /(receiv|goods.*accept|inspection)/i.test(name);
    const isDeliveryStage =
      stage.approval_level === null && /(deliver|service.*accept|verification|confirm)/i.test(name);
    let status: WorkflowStage['status'] = 'not_reached';
    let date = '';

    if (stage.approval_level !== null) {
      const index = approvalIndex++;
      const approvalEvent = approvalEvents[index];
      if (activeApprovalIndex >= 0 && index < activeApprovalIndex) {
        status = 'completed';
        date = formatStageDate(approvalEvent?.created_at);
      } else if (
        (activeApprovalIndex === index ||
          stage.approval_level === request.current_level ||
          stage.approval_level_name === request.current_level_name ||
          stage.name === request.current_level_name) &&
        request.status === 'SUBMITTED'
      ) {
        status = 'in_progress';
        date = formatStageDate(approvalEvents[index - 1]?.created_at ?? request.submitted_at);
      } else if (isReturned && index < approvalEvents.length) {
        status = 'completed';
        date = formatStageDate(approvalEvent?.created_at);
      } else if (isReturned && index === approvalEvents.length) {
        status = 'rejected';
        date = formatStageDate(latestReturn?.created_at);
      } else if (isApproved) {
        status = 'completed';
        date = formatStageDate(approvalEvent?.created_at);
      }
    } else if (isProcurementStage) {
      if (procurementComplete) status = 'completed';
      else if (request.status === 'APPROVED' && !nextProcurementActive) {
        status = 'in_progress';
        nextProcurementActive = true;
      }
    } else if (isReceiptStage) {
      if (procurementComplete) status = 'completed';
    } else if (isDeliveryStage) {
      if (deliveryDisputed) {
        status = 'rejected';
        date = formatStageDate(delivery?.verified_at);
      } else if (deliveryVerified) {
        status = 'completed';
        date = formatStageDate(delivery?.verified_at);
      } else if (deliveryRecorded && !nextDeliveryActive) {
        status = 'in_progress';
        nextDeliveryActive = true;
        date = formatStageDate(delivery?.delivered_at);
      } else if (request.status === 'RECEIVED' && !nextDeliveryActive) {
        status = 'in_progress';
        nextDeliveryActive = true;
      }
    } else if (request.status === 'VERIFIED') {
      status = 'completed';
    }

    return {
      name: stage.name,
      role: stage.approval_level_name || (isProcurementStage ? 'Procurement' : ''),
      status,
      date,
    };
  });
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function RequestDetailsPage({
  requestId,
  onBack,
  onEditReturned,
  headerAddon,
}: Props) {
  const [request, setRequest] = useState<RequisitionRecord | null>(null);
  const [history, setHistory] = useState<RequisitionReviewEvent[]>([]);
  const [routeLoadResult, setRouteLoadResult] = useState<{
    routeId: number;
    route: WorkflowRoute | null;
    error: string;
  } | null>(null);
  const [delivery, setDelivery] = useState<{
    requisitionId: number;
    record?: DeliveryRecord;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const requestLoadKey = `${requestId}:${revision}`;
  const [requestLoadResult, setRequestLoadResult] = useState<{
    key: string;
    error: string;
  } | null>(null);
  const loading = requestLoadResult?.key !== requestLoadKey;
  const error = requestLoadResult?.key === requestLoadKey ? requestLoadResult.error : '';
  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const key = requestLoadKey;
    let loadError = '';
    const id = Number(requestId);
    // History is secondary: if it fails, the page still loads with an empty history.
    const historyRequest = requisitionsApi
      .history(id, controller.signal)
      .catch((reason: unknown) => {
        if (controller.signal.aborted) throw reason;
        console.warn(`Could not load history for requisition ${id}`, reason);
        return [] as RequisitionReviewEvent[];
      });
    Promise.all([
      requisitionsApi.get(id, controller.signal),
      historyRequest,
    ])
      .then(([record, events]) => {
        if (!controller.signal.aborted) {
          setRequest(record);
          setHistory(events);
        }
      })
      .catch((reason: unknown) => {
        loadError =
          reason instanceof Error ? reason.message : 'Request details could not be loaded.';
      })
      .finally(() => {
        if (!controller.signal.aborted) setRequestLoadResult({ key, error: loadError });
      });
    return () => controller.abort();
  }, [requestId, requestLoadKey]);

  useEffect(() => {
    const routeId = request?.workflow_route;
    if (!routeId) return;

    const controller = new AbortController();
    requisitionsApi
      .getWorkflowRoute(routeId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setRouteLoadResult({ routeId, route: result, error: '' });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setRouteLoadResult({
            routeId,
            route: null,
            error:
              reason instanceof Error
                ? reason.message
                : 'Workflow stages could not be retrieved. Please try again.',
          });
      });
    return () => controller.abort();
  }, [request?.workflow_route]);

  useEffect(() => {
    if (!request || !['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status)) return;

    const controller = new AbortController();
    const requisitionId = request.id;
    deliveriesApi
      .getForRequisition(requisitionId, controller.signal)
      .then((record) => {
        if (!controller.signal.aborted) setDelivery({ requisitionId, record });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setDelivery({
            requisitionId,
            error:
              reason instanceof Error
                ? reason.message
                : 'Unable to load delivery verification details.',
          });
      });
    return () => controller.abort();
  }, [request]);

  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    window.addEventListener('greenhill:records-changed', refresh);
    return () => window.removeEventListener('greenhill:records-changed', refresh);
  }, []);

  const decide = async (decision: 'APPROVED' | 'RETURNED') => {
    setReviewing(true);
    setActionError('');
    setSuccess('');
    try {
      const result = await requisitionsApi.review(Number(requestId), decision, comment.trim());
      setRequest(result.requisition);
      setComment('');
      setSuccess(
        decision === 'RETURNED'
          ? 'Requisition returned to the requester.'
          : 'Requisition approved.',
      );
      setConfirmApproval(false);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      try {
        const events = await requisitionsApi.history(Number(requestId));
        setHistory(events);
      } catch (reason: unknown) {
        setActionError(
          `Decision saved, but status history could not be refreshed: ${
            reason instanceof Error ? reason.message : 'Please refresh the page.'
          }`,
        );
      }
    } catch (reason: unknown) {
      setActionError(
        reason instanceof Error ? reason.message : 'The review decision could not be saved.',
      );
    } finally {
      setReviewing(false);
    }
  };

  if (loading && !request) {
    return (
      <div className="request-details-page">
        {headerAddon && <header className="request-details-header">{headerAddon}</header>}
        <p role="status" className="rounded-lg bg-panel p-5 text-muted">
          Loading request details…
        </p>
      </div>
    );
  }
  if (error && !request) {
    return (
      <div className="request-details-page">
        {headerAddon && <header className="request-details-header">{headerAddon}</header>}
        <section className="space-y-4 rounded-xl border border-rose-500/30 bg-panel p-5">
          <p role="alert" className="text-rose-600 dark:text-rose-300">
            {error}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRevision((value) => value + 1)}
              className="secondary-button"
            >
              Try again
            </button>
            <button type="button" onClick={onBack} className="text-accent underline">
              Back to Requests
            </button>
          </div>
        </section>
      </div>
    );
  }
  if (!request) return null;

  const latestRejection = [...history]
    .reverse()
    .find((event) => event.action === 'RETURNED' || event.action === 'REJECTED');
  const latestReturn = [...history].reverse().find((event) => event.action === 'RETURNED');
  const isReturnedDraft = request.status === 'DRAFT' && latestReturn !== undefined;
  const isRejectedRequest = request.status === 'REJECTED';
  const showRejection = isReturnedDraft || isRejectedRequest;
  const requestStatus = isReturnedDraft
    ? 'Returned for changes'
    : (statusLabels[request.status] ?? request.status_display);
  const isDeliveryRecorded = ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status);
  const activeDelivery =
    delivery?.requisitionId === request.id && delivery.record?.requisition === request.id
      ? delivery.record
      : null;
  const deliveryError = delivery?.requisitionId === request.id ? delivery.error : '';
  const routeError =
    routeLoadResult?.routeId === request.workflow_route ? routeLoadResult.error : '';
  const activeRoute =
    routeLoadResult?.routeId === request.workflow_route ? routeLoadResult.route : null;
  const activeStageIndex =
    activeRoute?.stages.findIndex(
      (stage) => stage.approval_level_name === request.current_level_name,
    ) ?? -1;
  const routeLoading = Boolean(
    request.workflow_route && routeLoadResult?.routeId !== request.workflow_route,
  );
  const stageProgress = buildStageProgress(activeRoute, request, history, activeDelivery);
  const currentStage = stageProgress.find((stage) => stage.status === 'in_progress');
  const requestTotal = request.items.reduce(
    (total, item) => total + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0,
  );

  return (
    <div className="request-details-page">
      <header className="request-details-header">
        <div>
          <button type="button" onClick={onBack} className="request-back-link">
            <LuArrowLeft size={16} aria-hidden /> Back to Requests
          </button>
          <h1>Request Details</h1>
          <p className="request-reference">
            REQ-{String(request.id).padStart(4, '0')} · {request.title || 'Untitled requisition'}
          </p>
        </div>
        {headerAddon && <div className="flex items-center gap-3">{headerAddon}</div>}
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300"
        >
          {success}
        </p>
      )}

      <section className="request-overview-card">
        <div className="request-overview-top">
          <div>
            <h2 className="text-lg font-semibold">{request.title || 'Untitled requisition'}</h2>
            <p className="request-overview-byline">
              Submitted by {request.requester_name} ·{' '}
              {request.department_name || 'Department not selected'}
            </p>
            <small className="request-overview-byline">
              {request.submitted_at
                ? `Submitted ${formatDate(request.submitted_at)}`
                : `Created ${formatDate(request.created_at)}`}
              {request.required_date
                ? ` · Required by ${formatStageDate(request.required_date)}`
                : ''}
            </small>
          </div>
          <div className="request-overview-actions">
            <span
              className={`request-status-pill ${statusColors[isReturnedDraft ? 'RETURNED' : request.status] ?? 'bg-slate-500/15 text-slate-300'}`}
            >
              {requestStatus}
            </span>
            {request.is_emergency && (
              <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
                Emergency
              </span>
            )}
            <p className="request-overview-total">
              {request.request_type_display || 'Goods & services'} · UGX{' '}
              {requestTotal.toLocaleString('en-UG')}
            </p>
            {request.can_edit && (request.status === 'RETURNED' || isReturnedDraft) && (
              <button
                type="button"
                onClick={() => onEditReturned(request.id)}
                className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white"
              >
                Edit and resubmit
              </button>
            )}
          </div>
        </div>
        <dl className="request-legacy-metadata mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted">Campus</dt>
            <dd>{request.campus || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Request type</dt>
            <dd>{request.request_type_display || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Category</dt>
            <dd>{request.category || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Cost centre</dt>
            <dd>{request.cost_centre || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Required date</dt>
            <dd>{request.required_date || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted">Created</dt>
            <dd>{formatDate(request.created_at)}</dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-muted">Justification</dt>
            <dd className="whitespace-pre-wrap">{request.justification || '—'}</dd>
          </div>
          {request.is_emergency && (
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-muted">Emergency justification</dt>
              <dd className="whitespace-pre-wrap">{request.emergency_justification || '—'}</dd>
            </div>
          )}
          {request.comments && (
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-muted">Additional comments</dt>
              <dd className="whitespace-pre-wrap">{request.comments}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="request-progress-legacy rounded-xl border border-line bg-panel p-5 text-content">
        <h2 className="text-lg font-semibold">Request progress</h2>
        <p className="mt-1 text-sm text-muted">
          {request.status === 'DISPUTED'
            ? 'A delivery problem has been reported.'
            : request.status === 'VERIFIED'
              ? 'The delivery has been confirmed.'
              : isDeliveryRecorded
                ? 'The goods or services have been delivered.'
                : request.status === 'DRAFT'
                  ? 'This request is saved as a draft and has not entered the approval workflow.'
                  : request.current_level_name
                    ? `Currently awaiting ${request.current_level_name}.`
                    : 'Submitted for review.'}
        </p>
        <p className="mt-2 text-sm font-medium">
          {request.workflow_route_name || 'Approval workflow'}
        </p>
        {routeError && (
          <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-300">
            Workflow stages could not be loaded: {routeError}
          </p>
        )}
        {activeRoute && (
          <ol className="mt-4 space-y-3">
            {activeRoute.stages.map((stage, index) => {
              const complete =
                request.status !== 'DRAFT' &&
                (isDeliveryRecorded || (activeStageIndex > index && activeStageIndex !== -1));
              const current = !complete && request.status !== 'DRAFT' && index === activeStageIndex;
              return (
                <li key={stage.id} className="flex items-start gap-3 text-sm">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      complete
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : current
                          ? 'bg-accent text-white'
                          : 'bg-table text-muted'
                    }`}
                  >
                    {complete ? '✓' : index + 1}
                  </span>
                  <span>
                    <span className="font-medium">{stage.name}</span>
                    <span className="ml-2 text-muted">
                      {complete ? 'Complete' : current ? 'In progress' : 'Awaiting'}
                      {stage.is_parallel ? ' · Parallel stage' : ''}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {request.is_emergency && request.emergency_justification && (
          <p className="mt-4 rounded-lg bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
            <strong>Emergency justification:</strong> {request.emergency_justification}
          </p>
        )}
      </section>

      <ProgressTracker
        stages={stageProgress}
        emptyMessage={routeLoading ? 'Loading the configured procurement stages…' : undefined}
        currentLabel={
          currentStage?.role ||
          (request.status === 'DRAFT'
            ? isReturnedDraft
              ? 'Returned for changes'
              : 'Draft · not submitted'
            : request.status === 'APPROVED'
              ? 'Approved · awaiting procurement'
              : request.status === 'RECEIVED'
                ? 'Received · awaiting delivery'
                : request.status === 'DELIVERED'
                  ? 'Delivery recorded · awaiting confirmation'
                  : request.status === 'VERIFIED'
                    ? 'Delivery confirmed'
                    : request.status === 'DISPUTED'
                      ? 'Delivery problem reported'
                      : request.current_level_name || 'Submitted for review')
        }
      />
      {routeError && (
        <p role="alert" className="request-detail-error">
          Workflow stages could not be loaded: {routeError}
        </p>
      )}

      {showRejection && latestRejection && (
        <section className="request-rejection-card">
          <div>
            <h2>Reason for rejection</h2>
            <p>
              {latestRejection.actor_name || 'A reviewer'} · {formatDate(latestRejection.created_at)}
            </p>
            {latestRejection.comment && <blockquote>{latestRejection.comment}</blockquote>}
          </div>
          {isRejectedRequest ? (
            <button type="button" onClick={onBack} className="request-primary-action">
              Back to Requests
            </button>
          ) : request.can_edit ? (
            <button
              type="button"
              onClick={() => onEditReturned(request.id)}
              className="request-primary-action"
            >
              Edit and resubmit
            </button>
          ) : null}
        </section>
      )}

      <div className="request-detail-columns">
        <section className="request-detail-card">
          <h2>Request summary</h2>
          <dl className="request-summary-fields">
            <div>
              <dt>Purpose</dt>
              <dd>{request.justification || 'No purpose provided.'}</dd>
            </div>
            <div>
              <dt>Campus</dt>
              <dd>{request.campus || '—'}</dd>
            </div>
            <div>
              <dt>Request type</dt>
              <dd>
                {request.request_type_display || '—'} · {request.category || 'No category'}
              </dd>
            </div>
            <div>
              <dt>Cost centre</dt>
              <dd>{request.cost_centre || '—'}</dd>
            </div>
            <div>
              <dt>Required date</dt>
              <dd>{request.required_date ? formatStageDate(request.required_date) : '—'}</dd>
            </div>
          </dl>
          {request.is_emergency && request.emergency_justification && (
            <p className="request-emergency-note">
              <strong>Emergency justification:</strong> {request.emergency_justification}
            </p>
          )}
          <h3>Items</h3>
          {request.items.length ? (
            <ul className="request-summary-items">
              {request.items.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>
                      {item.custom_name || item.catalogue_item_name || 'Unspecified item'}
                    </strong>
                    {item.notes && <small>{item.notes}</small>}
                  </span>
                  <span>
                    {item.quantity} {item.unit} · UGX{' '}
                    {Number(item.unit_price).toLocaleString('en-UG')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="request-detail-muted">No items have been added.</p>
          )}
        </section>
        <section className="request-detail-card request-comments-card">
          <h2>Documents &amp; comments</h2>
          <h3>Supporting documents</h3>
          <p className="request-detail-muted">
            Supporting document details are not available for this request.
          </p>
          <h3>Request comments</h3>
          {request.comments ? (
            <p className="request-comment-entry">{request.comments}</p>
          ) : (
            <p className="request-detail-muted">No comments were added to this request.</p>
          )}
          {history
            .filter((event) => event.comment)
            .map((event) => (
              <article key={event.id} className="request-comment-entry">
                <small>
                  {event.actor_name || 'Reviewer'} · {formatDate(event.created_at)}
                </small>
                <p>{event.comment}</p>
              </article>
            ))}
        </section>
      </div>

      {isDeliveryRecorded && (
        <section className="rounded-xl border border-line bg-panel p-5 text-content">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Delivery status</h2>
              <p className="mt-1 text-sm text-muted">
                {activeDelivery?.verification === 'confirmed'
                  ? 'You confirmed that this delivery is correct.'
                  : activeDelivery?.verification === 'disputed'
                    ? 'You reported a problem with this delivery.'
                    : activeDelivery
                      ? 'Delivery was recorded; your verification is pending.'
                      : deliveryError
                        ? 'Delivery verification details could not be loaded.'
                        : 'Delivery was recorded.'}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[request.status] ?? 'bg-slate-500/15 text-slate-300'}`}
            >
              {requestStatus}
            </span>
          </div>
          {deliveryError && (
            <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">
              {deliveryError}
            </p>
          )}
          {activeDelivery?.delivered_at && (
            <p className="mt-3 text-sm text-muted">
              Recorded {formatDate(activeDelivery.delivered_at)}
            </p>
          )}
          {activeDelivery?.problem_report && (
            <p className="mt-3 whitespace-pre-wrap rounded-lg bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">
              <strong>Reported problem:</strong> {activeDelivery.problem_report}
            </p>
          )}
        </section>
      )}

      <section className="request-items-legacy rounded-xl border border-line bg-panel p-5 text-content">
        <h2 className="mb-3 text-lg font-semibold">Items</h2>
        {request.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2">Item</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Estimated unit price</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {request.items.map((item) => (
                  <tr key={item.id} className="border-t border-line">
                    <td className="py-3">
                      {item.custom_name || item.catalogue_item_name || 'Unspecified item'}
                    </td>
                    <td>{item.quantity}</td>
                    <td>{item.unit || '—'}</td>
                    <td>{item.unit_price ?? '—'}</td>
                    <td>{item.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No items have been added.</p>
        )}
      </section>

      <section className="rounded-xl border border-line bg-panel p-5 text-content">
        <h2 className="mb-4 text-lg font-semibold">Status history</h2>
        {history.length ? (
          <ol className="space-y-4">
            {history.map((event) => (
              <li key={event.id} className="flex gap-3">
                <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-accent" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium">{actionLabels[event.action]}</p>
                  <p className="text-xs text-muted">
                    {event.actor_name || 'System'} · {formatDate(event.created_at)}
                  </p>
                  {event.comment && (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-table p-3 text-sm">
                      {event.comment}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No status history has been recorded yet.</p>
        )}
      </section>

      {request.can_review && request.status === 'SUBMITTED' && (
        <section className="rounded-xl border border-line bg-panel p-5 text-content">
          <h2 className="text-lg font-semibold">Reviewer decision</h2>
          <label htmlFor="review-comment" className="mt-3 block text-sm text-muted">
            Comment or reason (required to return or reject)
          </label>
          {reviewing && (
            <p role="status" className="mt-2 text-sm text-muted">
              Saving review decision…
            </p>
          )}
          <textarea
            id="review-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            className="mt-1 w-full rounded-lg border border-line bg-surface p-3 text-content"
          />
          {actionError && (
            <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-300">
              {actionError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={reviewing}
              onClick={() => setConfirmApproval(true)}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={reviewing || !comment.trim()}
              onClick={() => void decide('RETURNED')}
              className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Return for changes
            </button>
          </div>
        </section>
      )}
      {confirmApproval && request.can_review && request.status === 'SUBMITTED' && (
        <ApprovalConfirmation
          busy={reviewing}
          error={actionError}
          onCancel={() => setConfirmApproval(false)}
          onConfirm={() => void decide('APPROVED')}
        />
      )}
    </div>
  );
}
