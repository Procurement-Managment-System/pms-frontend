import type {
  RequisitionRecord,
  RequisitionTracking,
} from '../api/requisitions/requisitions.ts';

// Department Head screens do not substitute fabricated requests when the API is empty.
export const sampleDepartmentHeadRequests: RequisitionRecord[] = [];

export const requestListFilters = ['All', 'Drafts', 'Returned', 'Emergency', 'Submitted'] as const;
export type RequestListFilter = (typeof requestListFilters)[number];

export function requestStatusDisplay(record: RequisitionRecord, tracking?: RequisitionTracking) {
  const label = requestStatusLabel(record, tracking);
  const color = label === 'Returned' ? 'returned'
    : label === 'Approved' || label === 'Received' || label === 'Delivered' || label === 'Verified' ? 'approved'
      : label === 'Draft' ? 'draft' : 'submitted';
  return { label, color };
}

export function requestStatusValue(
  record: RequisitionRecord,
  tracking?: RequisitionTracking,
): string {
  if (tracking?.needs_changes) return 'RETURNED';
  return record.status;
}

export function requestStatusLabel(
  record: RequisitionRecord,
  tracking?: RequisitionTracking,
): string {
  if (tracking?.needs_changes) return 'Returned';
  if (record.status === 'DRAFT') return 'Draft';
  return record.status_display || record.status;
}

export function matchesRequestFilter(
  record: RequisitionRecord,
  filter: RequestListFilter,
  tracking?: RequisitionTracking,
): boolean {
  switch (filter) {
    case 'All':
      return true;
    case 'Drafts':
      return record.status === 'DRAFT' && !tracking?.needs_changes;
    case 'Returned':
      return Boolean(tracking?.needs_changes);
    case 'Emergency':
      return record.is_emergency;
    case 'Submitted':
      return record.status !== 'DRAFT' && !tracking?.needs_changes;
  }
}
