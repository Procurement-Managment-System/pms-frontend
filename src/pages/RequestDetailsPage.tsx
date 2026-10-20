import { useEffect, useState } from 'react';
import { LuArrowLeft, LuRefreshCw } from 'react-icons/lu';
import { deliveriesApi, type DeliveryRecord } from '../api/requests/deliveries.ts';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import {
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import '../styles/requests/requests.css';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
}

const statusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Under review',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
  REJECTED: 'Rejected',
  DELIVERED: 'Delivered',
  VERIFIED: 'Delivered',
};

const statusColors: Record<string, string> = {
  DRAFT: 'bg-slate-500/15 text-slate-300',
  SUBMITTED: 'bg-amber-500/15 text-amber-300',
  APPROVED: 'bg-emerald-500/15 text-emerald-300',
  RETURNED: 'bg-orange-500/15 text-orange-300',
  REJECTED: 'bg-rose-500/15 text-rose-300',
  DELIVERED: 'bg-sky-500/15 text-sky-300',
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

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function RequestDetailsPage({ requestId, onBack, onEditReturned }: Props) {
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
    Promise.all([
      requisitionsApi.get(id, controller.signal),
      requisitionsApi.history(id, controller.signal),
    ])
      .then(([record, events]) => {
        if (!controller.signal.aborted) {
          setRequest(record);
          setHistory(events);
        }
      })
      .catch((reason: unknown) => {
        loadError = reason instanceof Error ? reason.message : 'Request details could not be loaded.';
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
            error: reason instanceof Error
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

  const decide = async (decision: 'APPROVED' | 'RETURNED' | 'REJECTED') => {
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
          : decision === 'REJECTED'
            ? 'Requisition rejected.'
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
      <p role="status" className="rounded-lg bg-panel p-5 text-muted">
        Loading request details…
      </p>
    );
  }
  if (error && !request) {
    return (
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
    );
  }
  if (!request) return null;

  const requestStatus = statusLabels[request.status] ?? request.status_display;
  const isDeliveryRecorded = ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(request.status);
  const activeDelivery =
    delivery?.requisitionId === request.id && delivery.record?.requisition === request.id
      ? delivery.record
      : null;
  const deliveryError = delivery?.requisitionId === request.id ? delivery.error : '';
  const routeError = routeLoadResult?.routeId === request.workflow_route ? routeLoadResult.error : '';
  const activeRoute =
    routeLoadResult?.routeId === request.workflow_route ? routeLoadResult.route : null;
  const activeStageIndex =
    activeRoute?.stages.findIndex(
      (stage) =>
        stage.approval_level_name === request.current_level_name ||
        stage.name === request.current_level_name,
    ) ?? -1;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
          >
            <LuArrowLeft size={16} aria-hidden /> Back to Requests
          </button>
          <h1 className="mt-2 text-2xl font-semibold text-content">Request details</h1>
          <p className="text-sm text-muted">
            REQ-{String(request.id).padStart(4, '0')} · {request.title || 'Untitled requisition'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRevision((value) => value + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-content hover:bg-table disabled:opacity-50"
        >
          <LuRefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden />
          Refresh
        </button>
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

      <section className="rounded-xl border border-line bg-panel p-5 text-content">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{request.title || 'Untitled requisition'}</h2>
            <p className="mt-1 text-sm text-muted">
              {request.requester_name} · {request.department_name || 'Department not selected'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusColors[request.status] ?? 'bg-slate-500/15 text-slate-300'}`}
            >
              {requestStatus}
            </span>
            {request.is_emergency && (
              <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
                Emergency
              </span>
            )}
            {request.can_edit && request.status === 'RETURNED' && (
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
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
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

      <section className="rounded-xl border border-line bg-panel p-5 text-content">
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
              const current =
                !complete && request.status !== 'DRAFT' && index === activeStageIndex;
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

      <section className="rounded-xl border border-line bg-panel p-5 text-content">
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
            <button
              type="button"
              disabled={reviewing || !comment.trim()}
              onClick={() => void decide('REJECTED')}
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Reject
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
