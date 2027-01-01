/**
 * One name and one colour for every status the app shows. Pages ask these tables instead of
 * keeping their own label and colour maps, so a status reads the same on every screen.
 */

/** The design-system Badge tones a status can use. */
export type StatusTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export interface StatusDisplay {
  label: string;
  tone: StatusTone;
}

const unknown = (value: string): StatusDisplay => ({
  label: value
    ? value
        .replaceAll('_', ' ')
        .toLowerCase()
        .replace(/^\w/, (letter) => letter.toUpperCase())
    : 'Unknown',
  tone: 'neutral',
});

const lookup =
  <K extends string>(table: Record<K, StatusDisplay>) =>
  (value: string | null | undefined): StatusDisplay =>
    table[value as K] ?? unknown(value ?? '');

/** Requisitions, as the backend sends them (`record.status`). */
export const REQUISITION_STATUSES = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SUBMITTED: { label: 'Pending approval', tone: 'warning' },
  RECEIVED: { label: 'Received by procurement', tone: 'info' },
  APPROVED: { label: 'Approved', tone: 'success' },
  COMPLETED: { label: 'Review and approval complete', tone: 'success' },
  RETURNED: { label: 'Returned for revision', tone: 'warning' },
  RETURNED_FOR_REVISION: { label: 'Returned for revision', tone: 'warning' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  DELIVERED: { label: 'Delivered', tone: 'info' },
  VERIFIED: { label: 'Delivery verified', tone: 'success' },
  DISPUTED: { label: 'Delivery issue reported', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
} satisfies Record<string, StatusDisplay>;

export type RequisitionStatusKey = keyof typeof REQUISITION_STATUSES;

export const requisitionStatus = lookup(REQUISITION_STATUSES);

/**
 * A requisition's status, taking its review tracking into account: a draft the reviewer
 * rejected shows as Rejected, and one that needs changes shows as Returned for revision.
 */
export function requisitionDisplayStatus(
  record: { status: string },
  tracking?: {
    needs_changes?: boolean;
    latest_review?: { decision?: string } | null;
    reviews?: { decision?: string }[];
  },
): StatusDisplay {
  const review = tracking?.latest_review ?? tracking?.reviews?.at(-1);
  if (record.status === 'DRAFT' && review?.decision === 'rejected')
    return REQUISITION_STATUSES.REJECTED;
  if (tracking?.needs_changes) return REQUISITION_STATUSES.RETURNED_FOR_REVISION;
  return requisitionStatus(record.status);
}

/** Purchase orders on the CFO and Budget Holder pages. */
export const purchaseOrderStatus = lookup({
  'Awaiting signature': { label: 'Awaiting signature', tone: 'warning' },
  Signed: { label: 'Signed', tone: 'info' },
  'Sent to supplier': { label: 'Sent to supplier', tone: 'brand' },
  'In Progress': { label: 'In progress', tone: 'info' },
  Delivered: { label: 'Delivered', tone: 'success' },
});

/** Contracts. */
export const contractStatus = lookup({
  Active: { label: 'Active', tone: 'success' },
  'Expiring Soon': { label: 'Expiring soon', tone: 'warning' },
  Expired: { label: 'Expired', tone: 'danger' },
});

/** Help & Support tickets. */
export const supportTicketStatus = lookup({
  Open: { label: 'Open', tone: 'info' },
  'In Progress': { label: 'In progress', tone: 'warning' },
  Resolved: { label: 'Resolved', tone: 'success' },
});

/** How much of a budget is used. */
export const budgetHealthStatus = lookup({
  healthy: { label: 'Within budget', tone: 'success' },
  'near-limit': { label: 'Near limit', tone: 'warning' },
  'over-budget': { label: 'Over budget', tone: 'danger' },
  unavailable: { label: 'Allocation unavailable', tone: 'neutral' },
});

/** Supplier portal: a supplier's quotations. */
export const quotationStatus = lookup({
  Draft: { label: 'Draft', tone: 'neutral' },
  Submitted: { label: 'Submitted', tone: 'info' },
  Received: { label: 'Received', tone: 'info' },
  'Under Review': { label: 'Under review', tone: 'warning' },
  Evaluation: { label: 'In evaluation', tone: 'brand' },
  Awarded: { label: 'Awarded', tone: 'success' },
  'Not Awarded': { label: 'Not awarded', tone: 'neutral' },
  Withdrawn: { label: 'Withdrawn', tone: 'danger' },
});

/** Supplier portal: awards and contracts on one list. */
export const supplierAwardStatus = lookup({
  Awarded: { label: 'Awarded', tone: 'success' },
  Pending: { label: 'Pending', tone: 'warning' },
  Active: { label: 'Active', tone: 'success' },
  'Expiring Soon': { label: 'Expiring soon', tone: 'warning' },
  Completed: { label: 'Completed', tone: 'neutral' },
  'Not Awarded': { label: 'Not awarded', tone: 'neutral' },
  Scheduled: { label: 'Scheduled', tone: 'info' },
  'Expiring soon': { label: 'Expiring soon', tone: 'warning' },
  Expired: { label: 'Expired', tone: 'neutral' },
  Closed: { label: 'Closed', tone: 'neutral' },
  Terminated: { label: 'Terminated', tone: 'danger' },
  'Awaiting acknowledgement': { label: 'Awaiting your acknowledgement', tone: 'warning' },
});

/** Supplier portal: deliveries. */
export const supplierDeliveryStatus = lookup({
  Delivered: { label: 'Delivered', tone: 'success' },
  'In Transit': { label: 'In transit', tone: 'info' },
  Pending: { label: 'Pending', tone: 'warning' },
  Delayed: { label: 'Delayed', tone: 'danger' },
});

/** Supplier portal: compliance documents. */
export const supplierDocumentStatus = lookup({
  Verified: { label: 'Verified', tone: 'success' },
  Accepted: { label: 'Accepted', tone: 'success' },
  Active: { label: 'Active', tone: 'success' },
  Submitted: { label: 'Submitted', tone: 'info' },
  'Expiring Soon': { label: 'Expiring soon', tone: 'warning' },
  'Review Required': { label: 'Review required', tone: 'danger' },
});

/** A supplier's access to the supplier portal. */
export const supplierPortalStatus = lookup({
  Active: { label: 'Active', tone: 'success' },
  Suspended: { label: 'Suspended', tone: 'warning' },
});

/** A supplier's registration status (`supplier.status`). */
export const supplierAccountStatus = lookup({
  PENDING: { label: 'Pending review', tone: 'warning' },
  ACTIVE: { label: 'Active', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  SUSPENDED: { label: 'Suspended', tone: 'warning' },
});

/** A supplier document's review status (`document.effective_status`, which adds EXPIRED). */
export const supplierDocumentReviewStatus = lookup({
  PENDING_REVIEW: { label: 'Pending review', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
});
