import { ApiError } from '../api/client.ts';
import { CatalogueDecisions } from '../components/approvals/CatalogueDecisions.tsx';
import { PurchaseRequestDecisionDialog } from '../components/Requests/PurchaseRequestDecisionDialog.tsx';
import { WorkActivityPanel } from '../components/shared/WorkActivity.tsx';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuArrowLeft, LuCheck, LuMessageSquare, LuX } from 'react-icons/lu';
import { ApprovalConfirmation } from '../components/Requests/ApprovalConfirmation.tsx';
import { DeclineRequisitionDialog } from '../components/Requests/DeclineRequisitionDialog.tsx';
import { AttachmentPreviewList } from '../components/Requests/AttachmentPreview.tsx';
import { useRequisitionAttachmentPreviews } from '../components/Requests/useRequisitionAttachmentPreviews.ts';
import { ExceptionAuthorizationNotice } from '../components/Requests/ExceptionAuthorizationNotice.tsx';
import {
  requesterCatalogueStatus,
  requisitionItemLabel,
  requisitionsApi,
  type RequisitionRecord,
  type RequisitionReviewEvent,
  type RequisitionTracking,
  type RequisitionApprovalHistory,
  type WorkflowRoute,
} from '../api/requisitions/requisitions.ts';
import ProgressTracker from '../components/Requests/ProgressTracker.tsx';
import { CurrentHolder } from '../components/Requests/CurrentHolder.tsx';
import { buildRequestProgress, requestProgressNotice } from '../utils/requestProgressTracker.ts';
import { RequestMessages } from '../components/Requests/RequestMessages.tsx';
import '../styles/requests/requests.css';
import '../styles/finance-review-request.css';
import { formatDate, formatDateTime, formatMoney } from '../lib/format/index.ts';
import { requisitionStatus } from '../lib/status/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Textarea } from '../design-system/ui/index.ts';
import { PageHeader } from '../design-system/index.ts';
import { RequisitionItemsCard, RequisitionSummaryCard } from '../components/Requests/RequisitionDetailCards.tsx';
import { RequesterRequisitionDetails } from '../components/Requests/RequesterRequisitionDetails.tsx';

interface Props {
  requestId: string;
  onBack: () => void;
  onEditReturned: (requisitionId: number) => void;
  onNewRequest?: () => void;
  /** Opens another of the requester's requests, such as a follow-on request. */
  onOpenRequest?: (requisitionId: number) => void;
  canReview?: boolean;
  canReturn?: boolean;
  headerAddon?: ReactNode;
  showApprovalHistory?: boolean;
  backLabel?: string;
  isReviewer?: boolean;
  sharedRequestAccess?: boolean;
  sharedReasonDialog?: boolean;
  showTrackingApprovalHistory?: boolean;
  withoutAuth?: boolean;
  beforeApprove?: (requisitionId: number) => Promise<void>;
  reviewMode?: boolean;
  onDecisionSaved?: (decision: 'APPROVED' | 'REJECTED' | 'RETURNED', requisitionId: number) => void;
  approvalReviewDesign?: boolean;
  /** Owner-facing details, without approval controls, budgets or notes/activity. */
  requesterView?: boolean;
  /** Reviewer view may show request prices, but never budget or cost-centre information. */
  hideBudgetInformation?: boolean;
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
  return 'bg-slate-100 text-content border-slate-200';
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
      actor_name: 'Reviewer',
      created_at: record.returned_at || record.updated_at,
    });
  }
  return events;
}

export default function RequestDetailsPage({
  requestId,
  onBack,
  onEditReturned,
  onOpenRequest,
  onNewRequest,
  canReview = false,
  canReturn = false,
  headerAddon,
  showApprovalHistory = false,
  backLabel,
  isReviewer = false,
  sharedRequestAccess = false,
  sharedReasonDialog = false,
  showTrackingApprovalHistory = false,
  withoutAuth = true,
  beforeApprove,
  reviewMode = false,
  onDecisionSaved,
  approvalReviewDesign = false,
  requesterView = false,
  hideBudgetInformation = false,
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
  const displayApprovalHistory = showApprovalHistory && !requesterView;
  const approvalHistoryLoading = displayApprovalHistory && !currentApprovalHistory;
  const tracking = trackingResult?.requestId === requestId ? trackingResult.value : null;
  const trackingLoaded = trackingResult?.key === loadKey;
  const history = useMemo<RequisitionReviewEvent[]>(() => (request ? reviewEvents(tracking, request) : []), [tracking, request]);
  const canReviewRequest = canReview;
  const canReturnRequest = canReturn;
  const approvalHistoryError = currentApprovalHistory?.error ?? '';

  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [confirmApproval, setConfirmApproval] = useState(false);
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
  const { previews: attachmentPreviews, downloadAttachment } = useRequisitionAttachmentPreviews(
    approvalReviewDesign || requesterView ? request?.attachments : undefined,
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
      : isReviewer || sharedRequestAccess
        ? requisitionsApi.getVisible(id, controller.signal, withoutAuth)
        : requisitionsApi.get(id, controller.signal, withoutAuth);
    requisitionRequest
      .catch(async (reason: unknown) => {
        // The owner and legacy review endpoints refuse catalogue reviewers and approvers.
        if (!(reason instanceof ApiError) || ![403, 404].includes(reason.status ?? 0)) throw reason;
        const record = await requisitionsApi
          .getVisible(id, controller.signal, withoutAuth)
          .catch(() => null);
        if (record?.routing_mode !== 'catalogue') throw reason;
        return record;
      })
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
  }, [requestId, loadKey, isReviewer, sharedRequestAccess, withoutAuth, reviewMode]);

  /* Load the exact configured route assigned to this requisition. */
  useEffect(() => {
    if (!request?.workflow_route) return;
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
  }, [request?.id, request?.workflow_route, withoutAuth]);

  /* ---------- refresh when another screen changes requisitions ---------- */
  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/')
        setRevision((current) => current + 1);
    };
    window.addEventListener('greenhill:records-changed', refresh);
    return () => window.removeEventListener('greenhill:records-changed', refresh);
  }, []);
  /* ---------- approval history (Reviewer portals) ---------- */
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
  const header = (reference: string) => requesterView ? (
    <PageHeader title={`Requisition – REQ-${String(requestId).padStart(4, '0')}`} back={{ label: backLabel ?? 'My requests', onClick: onBack }} />
  ) : (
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
  const status = requisitionStatus(
    requesterView && !isRejected && !isReturned ? requesterCatalogueStatus(request) : statusKey,
  );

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
    request.physical_campus_name,
    request.campus,
    request.section_name,
    request.shop_name,
    request.department_name || 'Department not selected',
  ]
    .filter(Boolean)
    .join(' · ');

  if (requesterView) {
    return <><RequesterRequisitionDetails request={request} status={status} total={total}
      stages={trackerStages} currentLabel={trackerCurrentLabel} tone={trackerTone}
      pendingApprovers={request.status === 'SUBMITTED' && trackingLoaded && tracking?.status === 'SUBMITTED'
        ? [...new Set((tracking.pending_approvers ?? []).map((person) => person.name?.trim()).filter(Boolean))]
        : undefined}
      reason={rejectionEvent?.comment} returned={isReturned} rejected={isRejected}
      previews={attachmentPreviews} onDownload={downloadAttachment}
      onBack={onBack} backLabel={backLabel} onEdit={onEditReturned} onNewRequest={onNewRequest}
      onOpenRequest={onOpenRequest}
      onChanged={() => setRevision((value) => value + 1)} /><WorkActivityPanel record={request}/></>;
  }

  if (approvalReviewDesign) {
    const budget = request.department_budget;
    const submittedBy = request.requester_name || 'Requester';
    const useReasonDialog = isReviewer || sharedReasonDialog;
    const canAct = canReviewRequest && (decisionOverride ? decisionOverride.reviewable : request.can_review === true) && request.status === 'SUBMITTED';
    return (
      <div className="finance-review-request text-content">
        <header className="finance-review-header">
          <div className="finance-review-heading"><button type="button" className="finance-review-back" onClick={onBack}><LuArrowLeft size={15}/>{backLabel ?? 'Requisitions'}</button><h1>Requisition – REQ-{String(request.id).padStart(4, '0')}</h1><p>{request.title || 'Purchase request'}</p></div>
          {canAct && <div className="finance-review-actions finance-review-header-actions">
            {canReturnRequest && (!useReasonDialog || request.can_return === true) && <button type="button" className="finance-review-return" disabled={reviewing} onClick={() => { setActionError(''); setReturnDialogOpen(true); }}><LuMessageSquare size={15}/>Request Changes</button>}
            {(!isReviewer || request.can_reject !== false) && <button type="button" className="finance-review-reject" disabled={reviewing} onClick={() => { setActionError(''); setDeclineDialogOpen(true); }}><LuX size={15}/>Decline</button>}
            <button type="button" className="finance-review-approve" disabled={reviewing || (!decisionOverride && request.can_approve === false && request.can_validate_budget !== true)} onClick={() => setConfirmApproval(true)}><LuCheck size={15}/>Approve</button>
          </div>}
        </header>
        {(success || error || actionError) && <p role={success ? 'status' : 'alert'} className={`finance-review-alert ${success ? 'is-success' : 'is-error'}`}>{success || error || actionError}</p>}
        {!hideBudgetInformation && canAct && !decisionOverride && request.can_approve === false && request.approval_blocked_reason && <p role="status" className="finance-review-alert is-error">{request.approval_blocked_reason}</p>}

        <CatalogueDecisions record={request} onChanged={() => setRevision((value) => value + 1)} />

        {!hideBudgetInformation && <ExceptionAuthorizationNotice {...request} />}

        <RequisitionSummaryCard request={request} status={status} total={total} />
        <RequisitionItemsCard request={request} total={total} />

        {!hideBudgetInformation && <section className="finance-review-card">
          <h2>Item budget details</h2>
          {items.map((item) => <article key={item.id} className="finance-review-comment">
            <strong>{requisitionItemLabel(item)}</strong>
            {item.budget_details?.issue && <p role="status" className="finance-review-alert is-error">{item.budget_details.issue}</p>}
            {item.budget_details ? <dl className="finance-review-budget">
              <div><dt>Cost centre</dt><dd>{item.budget_details.cost_centre}</dd></div>
              <div><dt>Budget period</dt><dd>{formatDate(item.budget_details.start_date)} – {formatDate(item.budget_details.end_date)}</dd></div>
              <div><dt>Item budget</dt><dd>{displayAmount(item.budget_details.allocated)}</dd></div>
              <div><dt>Paid</dt><dd>{displayAmount(item.budget_details.spent)}</dd></div>
              <div><dt>Reserved</dt><dd>{displayAmount(item.budget_details.reserved)}</dd></div>
              <div><dt>Available now</dt><dd>{displayAmount(item.budget_details.available)}</dd></div>
              <div><dt>Projected remaining after this request</dt><dd>{displayAmount(item.budget_details.projected_remaining)}</dd></div>
            </dl> : <p role="status" className="finance-review-alert is-error">No matching approved item budget for this school, department, unit and period.</p>}
          </article>)}
        </section>}

        <div className="finance-review-lower finance-review-bottom">
            <section className="finance-review-card finance-review-comments">
              <header className="finance-review-section-header"><h2>Notes &amp; Activity</h2><button type="button" onClick={() => document.getElementById('request-message-input')?.focus()}><LuMessageSquare size={13}/>Add Note</button></header>
              {request.comments && <article className="finance-review-comment"><strong>{submittedBy} (Requester)</strong><small>{formatDateTime(request.submitted_at)}</small><p>{request.comments}</p></article>}
              {history.filter((event) => event.comment).map((event) => <article className="finance-review-comment" key={event.id}><strong>{event.actor_name || 'Reviewer'}</strong><small>{formatDateTime(event.created_at)}</small><p>{event.comment}</p></article>)}
              {!request.comments && !history.some((event) => event.comment) && <p className="finance-review-empty">{trackingLoaded ? 'No comments have been added.' : 'Loading review comments…'}</p>}
              <RequestMessages key={request.id} requestId={request.id} />
            </section>
          {!hideBudgetInformation && <section className="finance-review-card">
            <h2>Budget Information</h2>
            {budget ? <dl className="finance-review-budget"><div><dt>Cost Centre</dt><dd>{request.cost_centre || '—'}</dd></div><div><dt>Allocated Budget</dt><dd>{formatMoney(budget.allocated)}</dd></div><div><dt>Committed</dt><dd>{formatMoney(budget.committed)}</dd></div><div><dt>Available Balance</dt><dd>{formatMoney(budget.available)}</dd></div><div><dt>After This Request</dt><dd>{formatMoney(budget.available_after_request)}</dd></div></dl> : <p className="finance-review-empty">Budget figures are not available on this page.</p>}
            {budget?.item_budget_issue && <p className="finance-review-empty">{budget.item_budget_issue}</p>}
          </section>}
        </div>

        <section className="finance-review-card finance-review-documents">
          <h2>Supporting Documents <span className="finance-review-count">({request.attachments?.length ?? 0})</span></h2>
          {request.attachments === undefined
            ? <p className="finance-review-empty">Supporting documents are not available on this page.</p>
            : request.attachments.length
              ? <AttachmentPreviewList files={attachmentPreviews} onDownload={downloadAttachment} />
              : <p className="finance-review-empty">No supporting documents attached.</p>}
        </section>

        <WorkActivityPanel record={request}/>

        {confirmApproval && <ApprovalConfirmation busy={reviewing} error={actionError} record={request} onCancel={() => setConfirmApproval(false)} onConfirm={(approvalComment) => void decide('APPROVED', approvalComment)}/>}
        {declineDialogOpen && canAct && <DeclineRequisitionDialog busy={reviewing} error={actionError} record={request} onCancel={() => setDeclineDialogOpen(false)} onConfirm={(declineReason) => void decide('REJECTED', declineReason)}/>}
        {useReasonDialog && returnDialogOpen && canAct && request.can_return === true && <PurchaseRequestDecisionDialog decision="return" record={request}
          onClose={() => setReturnDialogOpen(false)} onConfirm={(reason) => decide('RETURNED', reason, true)} />}
        {!useReasonDialog && returnDialogOpen && canReturnRequest && (request.can_return || approvalReviewDesign) && request.status === 'SUBMITTED' && <PurchaseRequestDecisionDialog decision="return" record={request}
          onClose={() => setReturnDialogOpen(false)} onConfirm={(reason) => decide('RETURNED', reason, true)} />}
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

      <CatalogueDecisions record={request} onChanged={() => setRevision((value) => value + 1)} />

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
      <CurrentHolder record={request} />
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
                      {requisitionItemLabel(item)}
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
            <p className="request-detail-muted">Some item prices are unavailable.</p>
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
          <RequestMessages key={request.id} requestId={request.id} />
        </section>
      </div>


      {/* Approval history (Reviewer portals) */}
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

      {/* Activity follows the request itself, so the request is the first thing on the page. */}
      <WorkActivityPanel record={request}/>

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
        <PurchaseRequestDecisionDialog decision="return" record={request}
          onClose={() => { setReturnDialogOpen(false); setActionError(''); }}
          onConfirm={(reason) => decide('RETURNED', reason, true)} />
      )}
    </div>
  );
}
