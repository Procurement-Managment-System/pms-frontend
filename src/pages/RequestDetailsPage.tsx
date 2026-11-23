import { FinanceDecisionDialog } from '../components/finance/FinanceDecisionDialog.tsx';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowLeft, LuBanknote, LuCalendarDays, LuCheck, LuFileText, LuMessageSquare, LuPackage, LuUserRound, LuX } from 'react-icons/lu';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import { DeclineRequisitionDialog } from '../components/Requests/DeclineRequisitionDialog.tsx';
import { AttachmentPreviewList } from '../components/Requests/AttachmentPreview.tsx';
import { useRequisitionAttachmentPreviews } from '../components/Requests/useRequisitionAttachmentPreviews.ts';
import { ExceptionAuthorizationNotice } from '../components/Requests/ExceptionAuthorizationNotice.tsx';
import {
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type RequisitionTracking,
  type RequisitionApprovalHistory,
  type WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import ProgressTracker from '../components/Requests/ProgressTracker.tsx';
import { buildRequestProgress, requestProgressNotice } from '../utils/requestProgressTracker.ts';
import { RequestMessages } from '../components/Requests/RequestMessages.tsx';
import { sampleDepartmentHeadRequests } from '../utils/departmentHeadRequisition.ts';
import '../styles/requests/requests.css';
import '../styles/finance-review-request.css';
import { formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Textarea } from '../design-system/ui/index.ts';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
  onNewRequest?: () => void;
  canReview?: boolean;
  canReturn?: boolean;
  headerAddon?: ReactNode;
  showApprovalHistory?: boolean;
  backLabel?: string;
  isDepartmentHead?: boolean;
  sharedRequestAccess?: boolean;
  sharedReasonDialog?: boolean;
  showTrackingApprovalHistory?: boolean;
  withoutAuth?: boolean;
  demoMode?: boolean;
  beforeApprove?: (requisitionId: number) => Promise<void>;
  reviewMode?: boolean;
  onDecisionSaved?: (decision: 'APPROVED' | 'REJECTED' | 'RETURNED', requisitionId: number) => void;
  approvalReviewDesign?: boolean;
  /**
   * Sends approve/reject decisions to another endpoint (e.g. the Board's) instead of the
   * requisition approval endpoints. `reviewable` replaces the request's own can_review flag.
   */
  decisionOverride?: {
    reviewable: boolean;
    approve: (requisitionId: number, comment: string) => Promise<RequisitionRecord>;
    reject: (requisitionId: number, reason: string) => Promise<RequisitionRecord>;
  };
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
  onNewRequest,
  canReview = false,
  canReturn = false,
  headerAddon,
  showApprovalHistory = false,
  backLabel,
  isDepartmentHead = false,
  sharedRequestAccess = false,
  sharedReasonDialog = false,
  showTrackingApprovalHistory = false,
  withoutAuth = true,
  demoMode = false,
  beforeApprove,
  reviewMode = false,
  onDecisionSaved,
  approvalReviewDesign = false,
  decisionOverride,
}: Props) {
  const [request, setRequest] = useState<RequisitionRecord | null>(null);
  // Tracking loads beside the request, not before it: the page shows as soon as the request arrives.
  const [trackingResult, setTrackingResult] = useState<{ requestId: string; key: string; value: RequisitionTracking | null } | null>(null);
  const [workflowRoute, setWorkflowRoute] = useState<WorkflowRoute | null>(null);
  const [approvalHistoryVersion, setApprovalHistoryVersion] = useState(0);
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
  const approvalHistoryLoading = displayApprovalHistory && !currentApprovalHistory;
  const tracking = trackingResult?.requestId === requestId ? trackingResult.value : null;
  const trackingLoaded = demoMode || trackingResult?.key === loadKey;
  const history = useMemo<RequisitionReviewEvent[]>(() => (request ? reviewEvents(tracking, request) : []), [tracking, request]);
  const canReviewRequest = canReview && !demoMode;
  const canReturnRequest = canReturn && !demoMode;
  const approvalHistoryError = currentApprovalHistory?.error ?? '';

  const [comment, setComment] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
  const { previews: attachmentPreviews, downloadAttachment } = useRequisitionAttachmentPreviews(
    approvalReviewDesign ? request?.attachments : undefined,
    withoutAuth,
  );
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
        setTrackingResult({ requestId: String(id), key, value: null });
      } else {
        setRequest(null);
        loadError = 'This demo request is no longer available.';
      }
      setLoadResult({ key, error: loadError });
      return () => controller.abort();
    }

    // Tracking is secondary: it fills in when it arrives, and if it fails the page works without it.
    requisitionsApi.tracking(id, controller.signal, withoutAuth)
      .then((value) => {
        if (!controller.signal.aborted) setTrackingResult({ requestId: String(id), key, value });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setTrackingResult({ requestId: String(id), key, value: null });
      });

    const requisitionRequest = reviewMode
      ? requisitionsApi.getReview(id, controller.signal, withoutAuth)
      : isDepartmentHead || sharedRequestAccess
        ? requisitionsApi.getVisible(id, controller.signal, withoutAuth)
        : requisitionsApi.get(id, controller.signal, withoutAuth);
    requisitionRequest
      .then((record) => {
        if (controller.signal.aborted) return;
        setRequest(record);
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
  }, [requestId, loadKey, isDepartmentHead, sharedRequestAccess, withoutAuth, demoMode, reviewMode]);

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
      .catch(() => {
        if (!controller.signal.aborted) {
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
    // Starts with the request instead of after it; it only needs the request's id.
    if (!displayApprovalHistory) return;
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
  }, [displayApprovalHistory, requestId, loadKey, approvalHistoryVersion, withoutAuth]);


  /* ---------- request progress tracker stages ---------- */
  const { stages: trackerStages, currentLabel: trackerCurrentLabel, tone: trackerTone } = request
    ? buildRequestProgress({ request, tracking: tracking ?? null, route: workflowRoute?.id === request.workflow_route ? workflowRoute : null })
    : { stages: [], currentLabel: '', tone: 'neutral' as const };

  /* ---------- reviewer decision ---------- */
  const decide = async (decision: 'APPROVED' | 'REJECTED' | 'RETURNED', reason = '', reportErrorInDialog = false) => {
    if (decisionInFlight.current) return;
    decisionInFlight.current = true;
    setReviewing(true);
    setActionError('');
    setSuccess('');
    try {
      const id = Number(requestId);
      if (decision === 'APPROVED') await beforeApprove?.(id);
      const result =
        decisionOverride && decision !== 'RETURNED'
          ? decision === 'APPROVED'
            ? await decisionOverride.approve(id, reason.trim())
            : await decisionOverride.reject(id, (reason || comment).trim())
          : decision === 'APPROVED'
          ? await requisitionsApi.approve(id, withoutAuth, reason.trim())
          : decision === 'REJECTED'
            ? await requisitionsApi.reject(id, (reason || comment).trim(), withoutAuth)
            : await requisitionsApi.returnForRevision(id, reason.trim(), withoutAuth);
      setRequest(result);
      setComment('');
      setReturnReason('');
      setConfirmApproval(false);
      setReturnDialogOpen(false);
      setDeclineDialogOpen(false);
      setSuccess(
        decision === 'APPROVED'
          ? 'Requisition approved.'
          : decision === 'REJECTED'
            ? 'Requisition declined. The requester has been notified.'
            : 'Requisition returned for revision. The requester has been notified.',
      );
      onDecisionSaved?.(decision, id);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }),
      );
      try {
        setApprovalHistoryVersion((value) => value + 1);
        const refreshed = await requisitionsApi.tracking(id, undefined, withoutAuth);
        setTrackingResult({ requestId, key: loadKey, value: refreshed });
      } catch (reason: unknown) {
        setActionError(
          `Decision saved, but status history could not be refreshed: ${
            reason instanceof Error ? reason.message : 'Please refresh the page.'
          }`,
        );
      }
    } catch (reason: unknown) {
      if (reportErrorInDialog) throw reason;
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
  const isReturned = !isRejected && (
    request.status === 'RETURNED' ||
    request.status === 'RETURNED_FOR_REVISION' ||
    (request.status === 'DRAFT' && Boolean(tracking?.needs_changes)));
  const statusKey = isRejected ? 'REJECTED' : isReturned ? 'RETURNED_FOR_REVISION' : request.status;
  const status = requisitionStatus(statusKey);

  const rejectionEvent =
    [...history].reverse().find((e) => e.action === (isRejected ? 'REJECTED' : 'RETURNED')) ??
    ((isRejected ? request.rejection_reason : request.return_reason)
      ? {
          actor_name: 'Reviewer',
          created_at: (isRejected ? request.rejected_at : request.returned_at) || request.updated_at,
          comment: isRejected ? request.rejection_reason : request.return_reason,
        }
      : null);
  const notice = requestProgressNotice(statusKey, trackerStages, rejectionEvent?.comment || '');

  const items = request.items ?? [];
  const total = request.estimated_total == null
    ? (items.length && items.every((item) => item.unit_price != null)
      ? items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0) : null)
    : Number(request.estimated_total);
  const displayAmount = (value: number | string | null | undefined) => value == null ? 'Not available' : formatMoney(value);
  const byline = [
    `Submitted by ${request.requester_name || '—'}`,
    request.campus,
    request.department_name || 'Department not selected',
  ]
    .filter(Boolean)
    .join(' · ');

  if (approvalReviewDesign) {
    const budget = request.department_budget;
    const submittedBy = request.requester_name || 'Requester';
    const useReasonDialog = isDepartmentHead || sharedReasonDialog;
    const canAct = canReviewRequest && (decisionOverride ? decisionOverride.reviewable : request.can_review === true) && request.status === 'SUBMITTED';
    return (
      <div className="finance-review-request text-content">
        <header className="finance-review-header">
          <div className="finance-review-heading"><button type="button" className="finance-review-back" onClick={onBack}><LuArrowLeft size={15}/>{backLabel ?? 'Requisitions'}</button><h1>Requisition – REQ-{String(request.id).padStart(4, '0')}</h1><p>{request.title || 'Purchase request'}</p></div>
          {canAct && <div className="finance-review-actions finance-review-header-actions">
            {canReturnRequest && (!useReasonDialog || request.can_return === true) && <button type="button" className="finance-review-return" disabled={reviewing} onClick={() => { setActionError(''); setReturnDialogOpen(true); }}><LuMessageSquare size={15}/>Request Changes</button>}
            {(!isDepartmentHead || request.can_reject !== false) && <button type="button" className="finance-review-reject" disabled={reviewing} onClick={() => { setActionError(''); setDeclineDialogOpen(true); }}><LuX size={15}/>Decline</button>}
            <button type="button" className="finance-review-approve" disabled={reviewing || (!decisionOverride && request.can_approve === false && request.can_validate_budget !== true)} onClick={() => setConfirmApproval(true)}><LuCheck size={15}/>Approve</button>
          </div>}
        </header>
        {(success || error || actionError) && <p role={success ? 'status' : 'alert'} className={`finance-review-alert ${success ? 'is-success' : 'is-error'}`}>{success || error || actionError}</p>}

        <ExceptionAuthorizationNotice {...request} />

        <section className="finance-review-summary">
          <div className="finance-review-summary-title"><span className="finance-review-icon-tile" aria-hidden="true"><LuFileText size={24}/></span><div><div><strong>{request.title || 'Purchase request'}</strong><StatusBadge status={status} /></div><p>REQ-{String(request.id).padStart(4, '0')} <span aria-hidden="true">·</span> {request.department_name || 'Department not listed'}{request.campus ? ` · ${request.campus}` : ''}</p></div></div>
          <dl className="finance-review-meta">
            <div><dt>Requested by</dt><dd><LuUserRound aria-hidden="true"/><span>{submittedBy}</span></dd></div>
            <div><dt>Requisition date</dt><dd><LuCalendarDays aria-hidden="true"/><span>{formatDate(request.submitted_at || request.created_at)}</span></dd></div>
            <div><dt>Required by</dt><dd><LuCalendarDays aria-hidden="true"/><span>{formatDate(request.required_date)}</span></dd></div>
            <div><dt>Estimated cost</dt><dd><LuBanknote aria-hidden="true"/><span>{displayAmount(total)}</span></dd></div>
            <div><dt>Priority</dt><dd><span className={`finance-review-priority-dot ${request.is_emergency ? 'is-emergency' : ''}`} aria-hidden="true"/><span>{request.is_emergency ? 'Emergency' : 'Normal'}</span></dd></div>
          </dl>
        </section>

        <section className="finance-review-card finance-review-items-card">
          <h2>Requisition Items <span className="finance-review-count">({items.length})</span></h2>
          <div className="finance-review-table-wrap"><table className="finance-review-table"><colgroup><col className="item-number-col"/><col className="item-description-col"/><col className="item-specifications-col"/><col className="item-quantity-col"/><col className="item-price-col"/><col className="item-total-col"/></colgroup><thead><tr><th>#</th><th>Item / Description</th><th>Specifications</th><th>Quantity</th><th>Unit Price (UGX)</th><th>Total (UGX)</th></tr></thead><tbody>{items.map((item, index) => <tr key={item.id}><td>{index + 1}</td><td><div className="finance-review-item"><span className="finance-review-icon-tile is-small" aria-hidden="true"><LuPackage size={16}/></span><div><span className="finance-review-item-name">{item.custom_name || item.catalogue_item_name || 'Unspecified item'}</span>{item.custom_details && <small className="finance-review-item-subtitle">{item.custom_details}</small>}</div></div></td><td>{item.notes || request.technical_specifications || '—'}</td><td>{item.quantity}</td><td>{displayAmount(item.unit_price)}</td><td>{displayAmount(item.line_total ?? (item.unit_price == null ? null : Number(item.unit_price) * item.quantity))}</td></tr>)}</tbody><tfoot><tr><td colSpan={5}>Total (Estimated)</td><td>{displayAmount(total)}</td></tr></tfoot></table></div>
        </section>

        <section className="finance-review-card">
          <h2>Item budget details</h2>
          {items.map((item) => <article key={item.id} className="finance-review-comment">
            <strong>{item.custom_name || item.catalogue_item_name || 'Unspecified item'}</strong>
            {item.budget_details ? <dl className="finance-review-budget">
              <div><dt>Cost centre</dt><dd>{item.budget_details.cost_centre}</dd></div>
              <div><dt>Budget period</dt><dd>{formatDate(item.budget_details.start_date)} – {formatDate(item.budget_details.end_date)}</dd></div>
              <div><dt>Item budget</dt><dd>{displayAmount(item.budget_details.allocated)}</dd></div>
              <div><dt>Paid</dt><dd>{displayAmount(item.budget_details.spent)}</dd></div>
              <div><dt>Reserved</dt><dd>{displayAmount(item.budget_details.reserved)}</dd></div>
              <div><dt>Available now</dt><dd>{displayAmount(item.budget_details.available)}</dd></div>
              <div><dt>Projected remaining after this request</dt><dd>{displayAmount(item.budget_details.projected_remaining)}</dd></div>
            </dl> : <p>No matching approved item budget for this school, department, unit and period.</p>}
          </article>)}
        </section>

        <div className="finance-review-lower finance-review-bottom">
            <section className="finance-review-card finance-review-comments">
              <header className="finance-review-section-header"><h2>Notes &amp; Activity</h2><button type="button" disabled={demoMode} onClick={() => document.getElementById('request-message-input')?.focus()}><LuMessageSquare size={13}/>Add Note</button></header>
              {request.comments && <article className="finance-review-comment"><strong>{submittedBy} (Requester)</strong><small>{formatDateTime(request.submitted_at)}</small><p>{request.comments}</p></article>}
              {history.filter((event) => event.comment).map((event) => <article className="finance-review-comment" key={event.id}><strong>{event.actor_name || 'Reviewer'}</strong><small>{formatDateTime(event.created_at)}</small><p>{event.comment}</p></article>)}
              {!request.comments && !history.some((event) => event.comment) && <p className="finance-review-empty">{trackingLoaded ? 'No comments have been added.' : 'Loading review comments…'}</p>}
              <RequestMessages key={request.id} requestId={request.id} demoMode={demoMode} />
            </section>
          <section className="finance-review-card">
            <h2>Budget Information</h2>
            {budget ? <dl className="finance-review-budget"><div><dt>Cost Centre</dt><dd>{request.cost_centre || '—'}</dd></div><div><dt>Allocated Budget</dt><dd>{formatMoney(budget.allocated)}</dd></div><div><dt>Committed</dt><dd>{formatMoney(budget.committed)}</dd></div><div><dt>Available Balance</dt><dd>{formatMoney(budget.available)}</dd></div><div><dt>After This Request</dt><dd>{formatMoney(budget.available_after_request)}</dd></div></dl> : <p className="finance-review-empty">Budget figures are not available on this page.</p>}
            {budget?.item_budget_issue && <p className="finance-review-empty">{budget.item_budget_issue}</p>}
          </section>
        </div>

        <section className="finance-review-card finance-review-documents">
          <h2>Supporting Documents <span className="finance-review-count">({request.attachments?.length ?? 0})</span></h2>
          {request.attachments === undefined
            ? <p className="finance-review-empty">Supporting documents are not available on this page.</p>
            : request.attachments.length
              ? <AttachmentPreviewList files={attachmentPreviews} onDownload={downloadAttachment} />
              : <p className="finance-review-empty">No supporting documents attached.</p>}
        </section>

        {confirmApproval && <ApprovalConfirmation busy={reviewing} error={actionError} record={request} onCancel={() => setConfirmApproval(false)} onConfirm={(approvalComment) => void decide('APPROVED', approvalComment)}/>}
        {declineDialogOpen && canAct && <DeclineRequisitionDialog busy={reviewing} error={actionError} record={request} onCancel={() => setDeclineDialogOpen(false)} onConfirm={(declineReason) => void decide('REJECTED', declineReason)}/>}
        {useReasonDialog && returnDialogOpen && canAct && request.can_return === true && <FinanceDecisionDialog decision="return"
          reasonOptions={{ label: 'Reason', minLength: 10, maxLength: 1000, description: 'Explain what the requester needs to correct. Use at least 10 characters.' }}
          onClose={() => setReturnDialogOpen(false)} onConfirm={(reason) => decide('RETURNED', reason, true)} />}
        {!useReasonDialog && returnDialogOpen && canReturnRequest && (request.can_return || approvalReviewDesign) && request.status === 'SUBMITTED' && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="return-revision-title" className="w-full max-w-lg rounded-xl border border-line bg-panel p-5 text-content shadow-xl"><h2 id="return-revision-title" className="text-lg font-semibold">Return for Clarification</h2><p className="mt-2 text-sm text-muted">Explain what the requester needs to correct.</p><label htmlFor="return-revision-reason" className="mt-4 block text-sm font-medium">Reason (at least 10 characters)</label><Textarea id="return-revision-reason" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} rows={4} maxLength={1000} disabled={reviewing} className="mt-1 w-full" />{actionError && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{actionError}</p>}<div className="mt-4 flex justify-end gap-2"><button type="button" className="rounded-lg border border-line px-4 py-2 text-sm" disabled={reviewing} onClick={() => setReturnDialogOpen(false)}>Cancel</button><button type="button" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white" disabled={reviewing || returnReason.trim().length < 10} onClick={() => void decide('RETURNED', returnReason)}>Return request</button></div></section></div>}
      </div>
    );
  }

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
                ? `Submitted ${formatDate(request.submitted_at)}`
                : `Created ${formatDate(request.created_at)}`}
              {request.required_date ? ` · Required by ${formatDate(request.required_date)}` : ''}
            </small>
          </div>
          <div className="request-overview-actions">
            <StatusBadge status={status} />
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
            {request.status === 'DRAFT' && !isRejected && !isReturned && request.can_edit && (
              <button
                type="button"
                onClick={() => onEditReturned(request.id)}
                className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white"
              >
                Edit request
              </button>
            )}
            <p className="request-overview-total">
              {request.request_type_display || 'Goods & services'} · {displayAmount(total)}
            </p>
          </div>
        </div>
      </section>

      {/* 2. REQUEST PROGRESS TRACKER */}
      <ProgressTracker
        stages={trackerStages}
        currentLabel={trackerCurrentLabel}
        tone={trackerTone}
      />

      <section className={`request-progress-notice notice-${notice.tone}`} aria-live="polite">
        <h2>{notice.title}</h2>
        <p>{notice.text}</p>
        {(isReturned || isRejected) && rejectionEvent && <small>{rejectionEvent.actor_name || 'Reviewer'} · {formatDateTime(rejectionEvent.created_at)}</small>}
        {!isReturned && !isRejected && <small>You can add a comment or message below.</small>}
        <div className="request-notice-actions">
          {isReturned && request.can_edit && <button type="button" onClick={() => onEditReturned(request.id)} className="request-primary-action">Make changes and resubmit</button>}
          {isRejected && onNewRequest && <button type="button" onClick={onNewRequest} className="request-primary-action">Make another request</button>}
          {isRejected && <button type="button" className="secondary-button" onClick={() => {
            document.getElementById('request-messages')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('request-message-input')?.focus({ preventScroll: true });
          }}>Send a message</button>}
        </div>
      </section>
      {/* 4. Summary + documents/comments */}
      <div className="request-detail-columns">
        <section className="request-detail-card">
          <h2>Request summary</h2>
          <dl className="request-summary-fields">
            <div>
              <dt>Purpose</dt>
              <dd>{request.justification || 'No saved purpose is available for this request.'}</dd>
            </div>
            <div>
              <dt>Categories (from catalogue)</dt>
              <dd>{request.category || '—'}</dd>
            </div>
            <div>
              <dt>Cost centres (matched items)</dt>
              <dd>{request.cost_centre || 'No cost centre matched the request items.'}</dd>
            </div>
          </dl>
          {request.is_emergency && request.emergency_justification && (
            <p className="request-emergency-note">
              <strong>Emergency justification:</strong> {request.emergency_justification}
            </p>
          )}
          {request.sourcing_status === 'PENDING_APPROVAL' && (
            <section className="mt-4 rounded-lg border border-line bg-surface p-4" aria-labelledby="sourcing-approval-title">
              <h3 id="sourcing-approval-title" className="mt-0">Procurement method approval</h3>
              <dl className="request-summary-fields">
                <div>
                  <dt>Method</dt>
                  <dd>{request.procurement_method_display || 'Single-source procurement'}</dd>
                </div>
                <div>
                  <dt>Proposed supplier</dt>
                  <dd>{request.proposed_supplier || '—'}</dd>
                </div>
                <div>
                  <dt>Estimated amount</dt>
                  <dd>
                    {request.estimated_procurement_amount == null
                      ? '—'
                      : formatMoney(request.estimated_procurement_amount)}
                  </dd>
                </div>
                <div>
                  <dt>Reason</dt>
                  <dd>{request.single_source_reason_category || '—'}</dd>
                </div>
                <div>
                  <dt>Justification</dt>
                  <dd className="whitespace-pre-wrap">{request.single_source_justification || '—'}</dd>
                </div>
                {request.single_source_evidence_url && (
                  <div>
                    <dt>Supporting evidence</dt>
                    <dd>
                      <a href={request.single_source_evidence_url} target="_blank" rel="noreferrer">
                        {request.single_source_evidence_name || 'Open supporting document'}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </section>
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
                    {item.quantity} {item.unit} · {displayAmount(item.line_total ?? (item.unit_price == null ? null : Number(item.unit_price) * item.quantity))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="request-detail-muted">No items have been added.</p>
          )}
          {items.some((item) => item.unit_price == null && item.line_total == null) && (
            <p className="request-detail-muted">Some item prices are unavailable. Check the approved budget for this request’s school, department, unit and date.</p>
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
            <p className="request-detail-muted">{trackingLoaded ? 'No comments were added to this request.' : 'Loading review comments…'}</p>
          )}
          <RequestMessages key={request.id} requestId={request.id} demoMode={demoMode} />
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

      {showTrackingApprovalHistory && tracking && (
        <section className="request-detail-card">
          <h2>Approval history</h2>
          {tracking.pending_approvers?.length ? (
            <p className="request-detail-muted">Pending: {tracking.pending_approvers.map((approver) => approver.name).join(', ')}</p>
          ) : null}
          {tracking.reviews?.length ? (
            <ul className="request-summary-items">
              {tracking.reviews.map((review) => (
                <li key={review.id}>
                  <span>
                    <strong>{review.decision_display}</strong>
                    <small>{review.reviewer_name || 'Reviewer'} · {review.level_name || 'Approval stage'} · {formatDateTime(review.created_at)}</small>
                    {review.comment && <small>{review.comment}</small>}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="request-detail-muted">No approval decisions recorded yet.</p>}
        </section>
      )}


      {/* 5. Reviewer decision (reviewers only, while under review) */}
      {canReviewRequest && (decisionOverride ? decisionOverride.reviewable : request.can_review === true) && request.status === 'SUBMITTED' && (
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
          <Textarea
            id="review-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3} className="mt-1 w-full" />
          {actionError && (
            <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-300">
              {actionError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={reviewing || (!decisionOverride && request.can_approve === false && request.can_validate_budget !== true)}
              onClick={() => setConfirmApproval(true)}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={reviewing || !comment.trim()}
              onClick={() => void decide('REJECTED')}
              className="rounded-lg border border-line bg-panel px-4 py-2 text-sm font-semibold text-content disabled:opacity-50"
            >
              Reject
            </button>
            {canReturnRequest && (request.can_return || approvalReviewDesign) && (
              <button
                type="button"
                disabled={reviewing}
                onClick={() => { setActionError(''); setReturnDialogOpen(true); }}
                className="rounded-lg border border-line bg-panel px-4 py-2 text-sm font-semibold text-content disabled:opacity-50"
              >
                Return for Revision
              </button>
            )}
          </div>
        </section>
      )}

      {confirmApproval && canReviewRequest && (decisionOverride ? decisionOverride.reviewable : request.can_review === true) && request.status === 'SUBMITTED' && (
        <ApprovalConfirmation
          busy={reviewing}
          error={actionError}
          record={request}
          onCancel={() => setConfirmApproval(false)}
          onConfirm={(approvalComment) => void decide('APPROVED', approvalComment)}
        />
      )}

      {returnDialogOpen && canReturnRequest && (request.can_return || approvalReviewDesign) && request.status === 'SUBMITTED' && (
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
            <Textarea
              id="return-revision-reason"
              value={returnReason}
              onChange={(event) => setReturnReason(event.target.value)}
              rows={4}
              maxLength={1000}
              disabled={reviewing}

              aria-describedby="return-revision-help" className="mt-1 w-full" />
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
                className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >{reviewing ? 'Returning…' : 'Submit Return'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
