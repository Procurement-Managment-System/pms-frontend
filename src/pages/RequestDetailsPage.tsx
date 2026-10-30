import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { LuArrowLeft } from 'react-icons/lu';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import {
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type RequisitionTracking,
  type RequisitionApprovalHistory,
  type WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import ProgressTracker from '../components/Requests/ProgressTracker.tsx';
import { buildTrackerStages } from '../utils/requestProgressTracker.ts';
import { sampleDepartmentHeadRequests } from '../utils/departmentHeadRequisition.ts';
import '../styles/requests/requests.css';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
  canReview?: boolean;
  canReturn?: boolean;
  headerAddon?: ReactNode;
  showApprovalHistory?: boolean;
  backLabel?: string;
  isDepartmentHead?: boolean;
  withoutAuth?: boolean;
  demoMode?: boolean;
}

const statusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'In Progress',
  APPROVED: 'Approved',
  RETURNED_FOR_REVISION: 'Returned for Revision',
  REJECTED: 'Rejected',
  RECEIVED: 'Received by procurement',
  DELIVERED: 'Delivered',
  VERIFIED: 'Delivered',
  DISPUTED: 'Delivery issue reported',
};

const statusColors: Record<string, string> = {
  DRAFT: 'bg-slate-500/15 text-slate-300',
  SUBMITTED: 'bg-amber-500/15 text-amber-300',
  APPROVED: 'bg-emerald-500/15 text-emerald-300',
  RETURNED_FOR_REVISION: 'bg-orange-500/15 text-orange-300',
  REJECTED: 'bg-rose-500/15 text-rose-300',
  RECEIVED: 'bg-cyan-500/15 text-cyan-300',
  DELIVERED: 'bg-sky-500/15 text-sky-300',
  VERIFIED: 'bg-sky-500/15 text-sky-300',
  DISPUTED: 'bg-rose-500/15 text-rose-300',
};

function formatDay(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(
        date,
      );
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function actionBadge(action: string): string {
  const normalized = (action || '').toUpperCase();
  if (normalized === 'APPROVED') return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (normalized === 'REJECTED') return 'bg-rose-100 text-rose-700 border-rose-200';
  if (normalized === 'RETURNED') return 'bg-amber-100 text-amber-700 border-amber-200';
  if (normalized === 'SUBMITTED') return 'bg-blue-100 text-blue-700 border-blue-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function reviewEvents(
  tracking: RequisitionTracking | null,
  record: RequisitionRecord,
): RequisitionReviewEvent[] {
  const events = (tracking?.reviews ?? []).map(
    (review): RequisitionReviewEvent => ({
      id: review.id,
      action: review.decision.toUpperCase() as 'APPROVED' | 'REJECTED',
      previous_status: 'SUBMITTED',
      status: tracking?.status ?? record.status,
      status_display: review.decision_display,
      comment: review.comment,
      actor: review.reviewer,
      actor_name: review.reviewer_name,
      created_at: review.created_at,
    }),
  );

  if (record.return_reason && record.status === 'RETURNED_FOR_REVISION') {
    events.push({
      id: -record.id,
      action: 'RETURNED',
      previous_status: 'SUBMITTED',
      status: record.status,
      status_display: 'Returned for revision',
      comment: record.return_reason,
      actor: null,
      actor_name: 'Department Head',
      created_at: record.returned_at || record.updated_at,
    });
  }
  return events;
}

export default function RequestDetailsPage({
  requestId,
  onBack,
  onEditReturned,
  canReview = false,
  canReturn = false,
  headerAddon,
  showApprovalHistory = false,
  backLabel,
  isDepartmentHead = false,
  withoutAuth = false,
  demoMode = false,
}: Props) {
  const [request, setRequest] = useState<RequisitionRecord | null>(null);
  const [tracking, setTracking] = useState<RequisitionTracking | null>(null);
  const [workflowRoute, setWorkflowRoute] = useState<WorkflowRoute | null>(null);
  const [history, setHistory] = useState<RequisitionReviewEvent[]>([]);
  const [approvalHistoryResult, setApprovalHistoryResult] = useState<{
    requestId: number;
    history?: RequisitionApprovalHistory;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const loadKey = `${requestId}:${revision}`;
  const [loadResult, setLoadResult] = useState<{ key: string; error: string } | null>(null);
  const loading = loadResult?.key !== loadKey;
  const error = loadResult?.key === loadKey ? loadResult.error : '';
  const currentApprovalHistory = approvalHistoryResult?.requestId === Number(requestId)
    ? approvalHistoryResult
    : null;
  const approvalHistory = currentApprovalHistory?.history ?? null;
  const displayApprovalHistory = showApprovalHistory && !demoMode;
  const approvalHistoryLoading = displayApprovalHistory && Boolean(request) && !currentApprovalHistory;
  const canReviewRequest = canReview && !demoMode;
  const canReturnRequest = canReturn && !demoMode;
  const approvalHistoryError = currentApprovalHistory?.error ?? '';

  const [comment, setComment] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const decisionInFlight = useRef(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');

  /* ---------- load the request + its review history ---------- */
  useEffect(() => {
    const controller = new AbortController();
    const key = loadKey;
    const id = Number(requestId);
    let loadError = '';

    if (demoMode) {
      const sample = sampleDepartmentHeadRequests.find((item) => item.id === id);
      if (sample) {
        setRequest(sample);
        setTracking(null);
        setHistory(reviewEvents(null, sample));
      } else {
        setRequest(null);
        loadError = 'This demo request is no longer available.';
      }
      setLoadResult({ key, error: loadError });
      return () => controller.abort();
    }

    // History is secondary: if it fails the page still loads without it.
    const trackingRequest = requisitionsApi.tracking(id, controller.signal, withoutAuth).catch((reason) => {
      if (controller.signal.aborted) throw reason;
      console.warn(`Could not load tracking for requisition ${id}`, reason);
      return null;
    });

    const requisitionRequest = isDepartmentHead
      ? requisitionsApi.getVisible(id, controller.signal, withoutAuth)
      : requisitionsApi.get(id, controller.signal, withoutAuth);
    Promise.all([requisitionRequest, trackingRequest])
      .then(([record, trackingResult]) => {
        if (controller.signal.aborted) return;
        setRequest(record);
        setTracking(trackingResult);
        setHistory(reviewEvents(trackingResult, record));
      })
      .catch((reason: unknown) => {
        loadError =
          reason instanceof Error && reason.message.trim()
            ? reason.message
            : 'Request details could not be loaded. Please try again.';
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadResult({ key, error: loadError });
      });

    return () => controller.abort();
  }, [requestId, loadKey, isDepartmentHead, withoutAuth, demoMode]);

  /* Load the exact configured route assigned to this requisition. */
  useEffect(() => {
    if (demoMode || !request?.workflow_route) {
      setWorkflowRoute(null);
      return;
    }
    const controller = new AbortController();
    requisitionsApi.getWorkflowRoute(request.workflow_route, controller.signal, withoutAuth)
      .then((route) => {
        if (!controller.signal.aborted) setWorkflowRoute(route);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          console.warn(`Could not load workflow route for requisition ${request.id}`, reason);
          setWorkflowRoute(null);
        }
      });
    return () => controller.abort();
  }, [request?.id, request?.workflow_route, demoMode, withoutAuth]);

  /* ---------- refresh when another screen changes requisitions ---------- */
  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    window.addEventListener('greenhill:records-changed', refresh);
    return () => window.removeEventListener('greenhill:records-changed', refresh);
  }, []);
  /* ---------- approval history (Department Head portals) ---------- */
  useEffect(() => {
    if (!displayApprovalHistory || !request) return;
    const controller = new AbortController();
    requisitionsApi
      .approvalHistory(Number(requestId), controller.signal, withoutAuth)
      .then((result) => {
        if (!controller.signal.aborted) {
          setApprovalHistoryResult({ requestId: Number(requestId), history: result });
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          if (reason instanceof Error) {
            const message = reason.message;
            const error = /401/i.test(message)
              ? 'You are not authorized to view this approval history. Please sign in again.'
              : /403/i.test(message)
                ? 'You do not have permission to view this request\'s approval history.'
                : /404/i.test(message)
                  ? 'This request or its approval history was not found.'
                  : `Approval history could not be loaded: ${message}`;
            setApprovalHistoryResult({ requestId: Number(requestId), error });
          } else {
            setApprovalHistoryResult({
              requestId: Number(requestId),
              error: 'Approval history could not be loaded.',
            });
          }
        }
      });
    return () => controller.abort();
  }, [displayApprovalHistory, requestId, request, withoutAuth]);


  /* ---------- request progress tracker stages ---------- */
  const { stages: trackerStages, currentLabel: trackerCurrentLabel, tone: trackerTone } = request
    ? buildTrackerStages({ request, tracking: tracking ?? null, route: workflowRoute })
    : { stages: [], currentLabel: '', tone: 'neutral' as const };

  /* ---------- reviewer decision ---------- */
  const decide = async (decision: 'APPROVED' | 'REJECTED' | 'RETURNED', reason = '') => {
    if (decisionInFlight.current) return;
    decisionInFlight.current = true;
    setReviewing(true);
    setActionError('');
    setSuccess('');
    try {
      const id = Number(requestId);
      const result =
        decision === 'APPROVED'
          ? await requisitionsApi.approve(id, withoutAuth)
          : decision === 'REJECTED'
            ? await requisitionsApi.reject(id, comment.trim(), withoutAuth)
            : await requisitionsApi.returnForRevision(id, reason.trim(), withoutAuth);
      setRequest(result);
      setComment('');
      setReturnReason('');
      setConfirmApproval(false);
      setReturnDialogOpen(false);
      if (decision === 'APPROVED') {
        try {
          const key = 'greenhill.department-head.approvals-completed';
          const stored: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? '[]');
          const completed = Array.isArray(stored) ? stored as number[] : [];
          if (!completed.includes(id)) window.sessionStorage.setItem(key, JSON.stringify([...completed, id]));
        } catch {
          // The approval succeeds even if browser-only session progress cannot be saved.
        }
      }
      setSuccess(
        decision === 'APPROVED'
          ? 'Requisition approved.'
          : decision === 'REJECTED'
            ? 'Requisition rejected and returned to the requester.'
            : 'Requisition returned for revision. The requester has been notified.',
      );
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }),
      );
      try {
        const trackingResult = await requisitionsApi.tracking(id, undefined, withoutAuth);
        setTracking(trackingResult);
        setHistory(reviewEvents(trackingResult, result));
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
      decisionInFlight.current = false;
      setReviewing(false);
    }
  };

  /* ---------- shared header ---------- */
  const header = (reference: string) => (
    <header className="request-details-header">
      <div>
        <button type="button" onClick={onBack} className="request-back-link">
          <LuArrowLeft size={16} aria-hidden /> Back to {backLabel ?? 'Requests'}
        </button>
        <h1>Request Details</h1>
        <p className="request-reference">{reference}</p>
      </div>
      {headerAddon && <div className="flex items-center gap-3">{headerAddon}</div>}
    </header>
  );

  /* ---------- loading / error states ---------- */
  if (loading && !request) {
    return (
      <div className="request-details-page text-content">
        {header(`REQ-${String(requestId).padStart(4, '0')}`)}
        <p role="status" className="rounded-lg bg-panel p-5 text-muted">
          Loading request details…
        </p>
      </div>
    );
  }

  if ((error || !loading) && !request) {
    const displayError = error || 'Request details could not be loaded. Please try again.';
    const notFound = /no requisition matches/i.test(displayError);
    return (
      <div className="request-details-page text-content">
        {header(`REQ-${String(requestId).padStart(4, '0')}`)}
        <section className="space-y-4 rounded-xl border border-rose-500/30 bg-panel p-5">
          <h2 className="text-lg font-semibold text-content">
            {notFound ? 'Request not found' : 'Request could not be loaded'}
          </h2>
          <p role="alert" className="text-rose-600 dark:text-rose-300">
            {notFound ? 'This request does not exist, or you do not have access to it.' : displayError}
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

  if (!request) {
    return (
      <div className="request-details-page text-content">
        {header(`REQ-${String(requestId).padStart(4, '0')}`)}
        <p role="status" className="rounded-lg bg-panel p-5 text-muted">
          Loading request details.
        </p>
      </div>
    );
  }

  /* ---------- derived values ---------- */
  const latestReview = tracking?.latest_review ?? tracking?.reviews?.at(-1) ?? null;
  const isRejected =
    request.status === 'REJECTED' ||
    (request.status === 'DRAFT' && latestReview?.decision === 'rejected');
  const isReturned =
    request.status === 'RETURNED_FOR_REVISION' ||
    (request.status === 'DRAFT' && Boolean(tracking?.needs_changes));
  const isInProgress = request.status === 'SUBMITTED' && !isRejected && !isReturned;
  const statusKey = isRejected ? 'REJECTED' : isReturned ? 'RETURNED_FOR_REVISION' : request.status;
  const statusText = statusLabels[statusKey] ?? request.status_display;

  const rejectionEvent =
    [...history].reverse().find((e) => e.action === 'RETURNED' || e.action === 'REJECTED') ??
    (request.return_reason
      ? {
          actor_name: 'Department Head',
          created_at: request.returned_at || request.updated_at,
          comment: request.return_reason,
        }
      : null);
  const showRejection = (isRejected || isReturned || Boolean(request.return_reason)) && rejectionEvent;

  const items = request.items ?? [];
  const total = request.estimated_total == null ? items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0,
  ) : Number(request.estimated_total);
  const byline = [
    `Submitted by ${request.requester_name || '—'}`,
    request.campus,
    request.department_name || 'Department not selected',
  ]
    .filter(Boolean)
    .join(' · ');

  /* ---------- page ---------- */
  return (
    <div className="request-details-page text-content">
      {header(`REQ-${String(request.id).padStart(4, '0')} / ${request.title || 'Untitled requisition'}`)}

      {success && (
        <p
          role="status"
          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300"
        >
          {success}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}

      {/* 1. Overview card */}
      <section className="request-overview-card">
        <div className="request-overview-top">
          <div>
            <h2 className="text-lg font-semibold">{request.title || 'Untitled requisition'}</h2>
            <p className="request-overview-byline">{byline}</p>
            <small className="request-overview-byline">
              {request.submitted_at
                ? `Submitted ${formatDay(request.submitted_at)}`
                : `Created ${formatDay(request.created_at)}`}
              {request.required_date ? ` · Required by ${formatDay(request.required_date)}` : ''}
            </small>
          </div>
          <div className="request-overview-actions">
            <span
              className={`request-status-pill ${statusColors[statusKey] ?? 'bg-slate-500/15 text-slate-300'}`}
            >
              {statusText}
            </span>
            {request.is_emergency && (
              <span className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-300">
                Emergency
              </span>
            )}
            {request.is_non_catalogue && (
              <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Non-catalogue · Finance review
              </span>
            )}
            {request.status === 'DRAFT' && request.can_edit && (
              <button
                type="button"
                onClick={() => onEditReturned(request.id)}
                className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white"
              >
                Edit request
              </button>
            )}
            <p className="request-overview-total">
              {request.request_type_display || 'Goods & services'} · UGX{' '}
              {total.toLocaleString('en-UG')}
            </p>
            {isReturned && request.can_edit && (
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
      </section>

      {/* 2. REQUEST PROGRESS TRACKER */}
      <ProgressTracker
        stages={trackerStages}
        currentLabel={trackerCurrentLabel}
        tone={trackerTone}
      />

      {isInProgress && (
        <section className="request-progress-notice" aria-live="polite">
          <h2>Your request is being reviewed</h2>
          <p>{trackerCurrentLabel.replace(/^Currently in\s*/i, '')} is underway. Progress will update as each stage is completed.</p>
        </section>
      )}

      {/* 3. Reason for rejection / return */}
      {showRejection && rejectionEvent && (
        <section className="request-rejection-card">
          <div>
            <h2>{isRejected ? 'Reason for rejection' : 'Reason for return'}</h2>
            <p>
              {rejectionEvent.actor_name || 'A reviewer'} · {formatDateTime(rejectionEvent.created_at)}
            </p>
            {rejectionEvent.comment && <blockquote>{rejectionEvent.comment}</blockquote>}
            {isRejected && (
              <p className="request-detail-muted">This request is closed. Contact the approver if you need clarification.</p>
            )}
          </div>
          {isRejected ? (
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

      {/* 4. Summary + documents/comments */}
      <div className="request-detail-columns">
        <section className="request-detail-card">
          <h2>Request summary</h2>
          <dl className="request-summary-fields">
            <div>
              <dt>Purpose</dt>
              <dd>{request.justification || 'No purpose provided.'}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{request.category || '—'}</dd>
            </div>
            <div>
              <dt>Cost centre</dt>
              <dd>{request.cost_centre || '—'}</dd>
            </div>
          </dl>
          {request.is_emergency && request.emergency_justification && (
            <p className="request-emergency-note">
              <strong>Emergency justification:</strong> {request.emergency_justification}
            </p>
          )}
          <h3>Items</h3>
          {items.length ? (
            <ul className="request-summary-items">
              {items.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>
                      {item.custom_name || item.catalogue_item_name || 'Unspecified item'}
                    </strong>
                    {item.notes && <small>{item.notes}</small>}
                  </span>
                  <span>
                    {item.quantity} {item.unit} · UGX {Number(item.line_total ?? (Number(item.unit_price || 0) * item.quantity)).toLocaleString('en-UG')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="request-detail-muted">No items have been added.</p>
          )}
          {isRejected && <p className="request-detail-muted">Requisition closed following rejection.</p>}
        </section>

        <section className="request-detail-card request-comments-card">
          <h2>Documents &amp; comments</h2>
          <h3>Supporting documents</h3>
          <p className="request-detail-muted">
            Supporting document details are not available for this request.
          </p>
          <h3>Comments</h3>
          {request.comments && <p className="request-comment-entry">{request.comments}</p>}
          {history
            .filter((event) => event.comment)
            .map((event) => (
              <article key={event.id} className="request-comment-entry">
                <small>
                  {event.actor_name || 'Reviewer'} · {formatDateTime(event.created_at)}
                </small>
                <p>{event.comment}</p>
              </article>
            ))}
          {!request.comments && !history.some((event) => event.comment) && (
            <p className="request-detail-muted">No comments were added to this request.</p>
          )}
          {/* TODO: enable once a "post comment" endpoint exists on the backend */}
          <div className="mt-3 flex gap-2">
            <input
              disabled
              placeholder="Commenting is not available yet"
              className="w-full rounded-lg border border-line bg-surface p-2 text-content disabled:opacity-60"
              aria-label="Add a comment"
            />
            <button type="button" disabled className="secondary-button disabled:opacity-60">
              Send
            </button>
          </div>
        </section>
      </div>


      {/* Approval history (Department Head portals) */}
      {displayApprovalHistory && (
        <section className="request-detail-card">
          <h2>Approval history</h2>
          {approvalHistoryLoading && (
            <p className="request-detail-muted">Loading approval history…</p>
          )}
          {approvalHistoryError && (
            <p role="alert" className="text-rose-600 dark:text-rose-300">
              {approvalHistoryError}
            </p>
          )}
          {!approvalHistoryLoading && !approvalHistoryError && approvalHistory && (
            <>
              {approvalHistory.pending_approvers?.length ? (
                <p className="request-detail-muted">
                  Pending: {approvalHistory.pending_approvers.map((approver) => approver.name).join(', ')}
                </p>
              ) : null}
              {approvalHistory.history.length ? (
                <ul className="request-summary-items">
                  {approvalHistory.history.map((entry) => (
                    <li key={entry.id}>
                      <span>
                        <strong className={`inline-flex rounded border px-2 py-0.5 text-xs ${actionBadge(entry.action)}`}>
                          {entry.action}
                        </strong>
                        <small>
                          {entry.approver || 'System'} · {entry.stage || '—'} ·{' '}
                          {formatDateTime(entry.timestamp)}
                        </small>
                        {entry.details && <small>{entry.details}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="request-detail-muted">No approval history recorded yet.</p>
              )}
            </>
          )}
          {!approvalHistoryLoading && !approvalHistoryError && !approvalHistory && (
            <p className="request-detail-muted">No approval history recorded yet.</p>
          )}
        </section>
      )}


      {/* 5. Reviewer decision (reviewers only, while under review) */}
      {canReviewRequest && request.can_review === true && request.status === 'SUBMITTED' && (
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
              disabled={reviewing || request.can_approve === false}
              onClick={() => setConfirmApproval(true)}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={reviewing || !comment.trim()}
              onClick={() => void decide('REJECTED')}
              className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Reject
            </button>
            {canReturnRequest && request.can_return && (
              <button
                type="button"
                disabled={reviewing}
                onClick={() => { setActionError(''); setReturnDialogOpen(true); }}
                className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Return for Revision
              </button>
            )}
          </div>
        </section>
      )}

      {confirmApproval && canReviewRequest && request.can_review === true && request.status === 'SUBMITTED' && (
        <ApprovalConfirmation
          busy={reviewing}
          error={actionError}
          onCancel={() => setConfirmApproval(false)}
          onConfirm={() => void decide('APPROVED')}
        />
      )}

      {returnDialogOpen && canReturnRequest && request.can_return && request.status === 'SUBMITTED' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="return-revision-title"
            className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 text-content shadow-xl"
          >
            <h2 id="return-revision-title" className="text-lg font-semibold">Return for Revision</h2>
            <p className="mt-2 text-sm text-muted">Explain what the requester needs to correct.</p>
            <label htmlFor="return-revision-reason" className="mt-4 block text-sm font-medium">
              Reason (at least 10 characters)
            </label>
            <textarea
              id="return-revision-reason"
              value={returnReason}
              onChange={(event) => setReturnReason(event.target.value)}
              rows={4}
              maxLength={1000}
              disabled={reviewing}
              className="mt-1 w-full rounded-lg border border-line bg-surface p-3 text-content disabled:opacity-60"
              aria-describedby="return-revision-help"
            />
            <p id="return-revision-help" className="mt-1 text-xs text-muted">
              {returnReason.trim().length < 10
                ? `${10 - returnReason.trim().length} more characters required.`
                : 'Minimum length met.'}
            </p>
            {actionError && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{actionError}</p>}
            {reviewing && <p role="status" className="mt-3 text-sm text-muted">Returning request…</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={reviewing}
                onClick={() => { setReturnDialogOpen(false); setActionError(''); }}
                className="rounded-lg border border-line px-4 py-2 text-sm font-medium disabled:opacity-50"
              >Cancel</button>
              <button
                type="button"
                disabled={reviewing || returnReason.trim().length < 10}
                onClick={() => void decide('RETURNED', returnReason)}
                className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >{reviewing ? 'Returning…' : 'Submit Return'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
