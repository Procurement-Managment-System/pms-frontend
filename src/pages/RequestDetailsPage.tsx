import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { LuArrowLeft } from 'react-icons/lu';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import {
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type RequisitionTracking,
} from '../api/requisitions/requisitions.ts';
import '../styles/requests/requests.css';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
  canReview?: boolean;
  canReturn?: boolean;
  headerAddon?: ReactNode;
  withoutAuth?: boolean;
}

const statusLabels: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Under review',
  APPROVED: 'Approved',
  RETURNED_FOR_REVISION: 'Returned for changes',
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
  withoutAuth = false,
}: Props) {
  const [request, setRequest] = useState<RequisitionRecord | null>(null);
  const [tracking, setTracking] = useState<RequisitionTracking | null>(null);
  const [history, setHistory] = useState<RequisitionReviewEvent[]>([]);
  const [revision, setRevision] = useState(0);
  const loadKey = `${requestId}:${revision}`;
  const [loadResult, setLoadResult] = useState<{ key: string; error: string } | null>(null);
  const loading = loadResult?.key !== loadKey;
  const error = loadResult?.key === loadKey ? loadResult.error : '';

  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [actionError, setActionError] = useState('');
  const [success, setSuccess] = useState('');

  /* ---------- load the request + its review history ---------- */
  useEffect(() => {
    const controller = new AbortController();
    const key = loadKey;
    const id = Number(requestId);
    let loadError = '';

    // History is secondary: if it fails the page still loads without it.
    const trackingRequest = requisitionsApi.tracking(id, controller.signal, withoutAuth).catch((reason) => {
      if (controller.signal.aborted) throw reason;
      console.warn(`Could not load tracking for requisition ${id}`, reason);
      return null;
    });

    Promise.all([requisitionsApi.get(id, controller.signal, withoutAuth), trackingRequest])
      .then(([record, trackingResult]) => {
        if (controller.signal.aborted) return;
        setRequest(record);
        setTracking(trackingResult);
        setHistory(reviewEvents(trackingResult, record));
      })
      .catch((reason: unknown) => {
        loadError =
          reason instanceof Error ? reason.message : 'Request details could not be loaded.';
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadResult({ key, error: loadError });
      });

    return () => controller.abort();
  }, [requestId, loadKey, withoutAuth]);

  /* ---------- refresh when another screen changes requisitions ---------- */
  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    window.addEventListener('greenhill:records-changed', refresh);
    return () => window.removeEventListener('greenhill:records-changed', refresh);
  }, []);

  /* ---------- reviewer decision ---------- */
  const decide = async (decision: 'APPROVED' | 'REJECTED' | 'RETURNED') => {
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
            : await requisitionsApi.returnForRevision(id, comment.trim(), withoutAuth);
      setRequest(result);
      setComment('');
      setConfirmApproval(false);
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
            : 'Requisition returned to the requester.',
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
      setReviewing(false);
    }
  };

  /* ---------- shared header ---------- */
  const header = (reference: string) => (
    <header className="request-details-header">
      <div>
        <button type="button" onClick={onBack} className="request-back-link">
          <LuArrowLeft size={16} aria-hidden /> Back to Requests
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

  if (error && !request) {
    const notFound = /no requisition matches/i.test(error);
    return (
      <div className="request-details-page text-content">
        {header(`REQ-${String(requestId).padStart(4, '0')}`)}
        <section className="space-y-4 rounded-xl border border-rose-500/30 bg-panel p-5">
          <h2 className="text-lg font-semibold text-content">
            {notFound ? 'Request not found' : 'Request could not be loaded'}
          </h2>
          <p role="alert" className="text-rose-600 dark:text-rose-300">
            {notFound ? 'This request does not exist, or you do not have access to it.' : error}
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

  /* ---------- derived values ---------- */
  const isRejected = request.status === 'REJECTED';
  const isReturned =
    request.status === 'RETURNED_FOR_REVISION' ||
    (request.status === 'DRAFT' && Boolean(tracking?.needs_changes));
  const statusKey = isReturned ? 'RETURNED_FOR_REVISION' : request.status;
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
  const total = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0),
    0,
  );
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
      {header(`REQ-${String(request.id).padStart(4, '0')} · ${request.title || 'Untitled requisition'}`)}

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

      {/* 2. TRACKER SLOT: the ProgressTracker is connected here in the next step */}
      <section className="request-progress-card" aria-labelledby="request-progress-title">
        <div className="request-progress-heading">
          <h2 id="request-progress-title">Request progress</h2>
          <span className={isRejected || isReturned ? 'is-rejected' : ''}>{statusText}</span>
        </div>
        <p className="request-progress-empty">
          {request.current_level_name
            ? `Currently awaiting ${request.current_level_name}.`
            : 'Stage-by-stage progress will appear here.'}
        </p>
      </section>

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
              <p className="request-detail-muted">This request is closed.</p>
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
                    {item.quantity} {item.unit} · UGX {Number(item.unit_price || 0).toLocaleString('en-UG')}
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

      {/* 5. Reviewer decision (reviewers only, while under review) */}
      {canReview && request.can_review === true && request.status === 'SUBMITTED' && (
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
            {canReturn && (
              <button
                type="button"
                disabled={reviewing || !comment.trim()}
                onClick={() => void decide('RETURNED')}
                className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Return for changes
              </button>
            )}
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

      {confirmApproval && canReview && request.can_review === true && request.status === 'SUBMITTED' && (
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
