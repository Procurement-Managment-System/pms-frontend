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
