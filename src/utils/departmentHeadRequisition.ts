import type {
  RequisitionRecord,
  RequisitionTracking,
} from '../api/requisitions/requisitions.ts';
import { REQUISITION_STATUSES, requisitionDisplayStatus } from '../lib/status/index.ts';

export const requestListFilters = ['All', 'Pending', 'Approved', 'Rejected'] as const;
export type RequestListFilter = (typeof requestListFilters)[number] | 'Draft' | 'Submitted' | 'Returned' | 'Drafts' | 'Emergency';
export function requestStatusValue(
  record: RequisitionRecord,
  tracking?: RequisitionTracking,
): string {
  if (tracking?.needs_changes) return 'RETURNED';
  return record.status;
}

/** The label a Department Head sees for a request, from the shared status table. */
export function requestStatusLabel(
  record: RequisitionRecord,
  tracking?: RequisitionTracking,
): string {
  return requisitionDisplayStatus(record, tracking).label;
}

export function matchesRequestFilter(
  record: RequisitionRecord,
  filter: RequestListFilter,
  tracking?: RequisitionTracking,
): boolean {
  switch (filter) {
    case 'All':
      return true;
    case 'Draft':
    case 'Drafts':
      return requestStatusLabel(record, tracking) === REQUISITION_STATUSES.DRAFT.label;
    case 'Submitted':
    case 'Pending':
      return record.status === 'SUBMITTED' && !tracking?.needs_changes;
    case 'Approved':
      return record.status === 'APPROVED' && !tracking?.needs_changes;
    case 'Rejected':
      return requestStatusLabel(record, tracking) === REQUISITION_STATUSES.REJECTED.label;
    case 'Returned':
      return requestStatusLabel(record, tracking) === REQUISITION_STATUSES.RETURNED_FOR_REVISION.label;
    case 'Emergency':
      return record.is_emergency;
  }
}
