import type {
  RequisitionRecord,
  RequisitionTracking,
} from '../api/requisitions/requisitions.ts';

export const requestListFilters = ['All', 'Pending', 'Approved', 'Rejected'] as const;
export type RequestListFilter = (typeof requestListFilters)[number] | 'Draft' | 'Submitted' | 'Returned' | 'Drafts' | 'Emergency';
export const sampleDepartmentHeadRequests: RequisitionRecord[] = [
  {
    id: 9901, requester: 14, requester_name: 'Sarah Namusoke', title: 'Science laboratory equipment',
    campus: 'Main Campus', cost_centre: 'SCI-204', category: 'Teaching and learning',
    justification: 'Replace worn laboratory equipment before the next practical term.', required_date: '2026-11-15', comments: '',
    department: 4, department_name: 'Science', request_type: 'goods', request_type_display: 'Goods',
    status: 'SUBMITTED', status_display: 'Submitted', can_review: false, can_edit: false,
    is_emergency: false, emergency_justification: '', current_level: 2, current_level_name: 'Budget Holder',
    workflow_route: 1, workflow_route_name: 'Goods Approval',
    items: [{ id: 1, catalogue_item: null, catalogue_item_name: 'Digital thermometers', custom_name: '', quantity: 8, unit: 'each', unit_price: 45000, notes: '' }],
    technical_specifications: '', submitted_at: '2026-10-18T09:30:00Z', created_at: '2026-10-17T11:00:00Z', updated_at: '2026-10-18T09:30:00Z',
  },
  {
    id: 9902, requester: 27, requester_name: 'David Okello', title: 'Staff laptops for field training',
    campus: 'East Campus', cost_centre: 'ICT-110', category: 'ICT',
    justification: 'Provide portable computers for the upcoming digital skills training sessions.', required_date: '2026-11-28', comments: '',
    department: 4, department_name: 'Science', request_type: 'goods', request_type_display: 'Goods',
    status: 'SUBMITTED', status_display: 'Submitted', can_review: false, can_edit: false,
    is_emergency: true, emergency_justification: 'Training begins before the next standard procurement cycle.', current_level: 2, current_level_name: 'Budget Holder',
    workflow_route: 2, workflow_route_name: 'Emergency Goods Approval',
    items: [{ id: 2, catalogue_item: null, catalogue_item_name: 'Laptop computer', custom_name: '', quantity: 3, unit: 'each', unit_price: 1850000, notes: '' }],
    technical_specifications: '', submitted_at: '2026-10-20T08:15:00Z', created_at: '2026-10-19T14:00:00Z', updated_at: '2026-10-20T08:15:00Z',
  },
];

export function requestStatusDisplay(record: RequisitionRecord, tracking?: RequisitionTracking) {
  const label = requestStatusLabel(record, tracking);
  const color = label === 'Rejected' ? 'rejected'
    : label === 'Returned' ? 'returned'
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
  if (record.status === 'DRAFT' && (tracking?.latest_review ?? tracking?.reviews?.at(-1))?.decision === 'rejected') return 'Rejected';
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
    case 'Draft':
    case 'Drafts':
      return requestStatusLabel(record, tracking) === 'Draft';
    case 'Submitted':
    case 'Pending':
      return record.status === 'SUBMITTED' && !tracking?.needs_changes;
    case 'Approved':
      return record.status === 'APPROVED' && !tracking?.needs_changes;
    case 'Rejected':
      return requestStatusLabel(record, tracking) === 'Rejected';
    case 'Returned':
      return requestStatusLabel(record, tracking) === 'Returned';
    case 'Emergency':
      return record.is_emergency;
  }
}
