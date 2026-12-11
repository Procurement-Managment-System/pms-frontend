import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';

/**
 * Shared pieces of the request approvals screen (DepartmentHeadApprovalsPage), so other approver
 * roles can use the same screen with their own endpoints.
 */

export type ApprovalTab = 'pending' | 'approved' | 'rejected' | 'returned' | 'all';
export type ApprovalFilters = { department: string; priority: string; status: string; supplier: string; requestType: string; submitted: string };
export const emptyApprovalFilters: ApprovalFilters = { department: '', priority: '', status: '', supplier: '', requestType: '', submitted: '' };

export const requestCode = (id: number) => `PR-${String(id).padStart(4, '0')}`;

export const requestAmount = (record: RequisitionRecord): number | null => {
  if (record.estimated_total != null && record.estimated_total !== '') {
    const total = Number(record.estimated_total);
    if (Number.isFinite(total)) return total;
  }
  if (!record.items.length || record.items.some((item) => item.unit_price == null || item.unit_price === '' || !Number.isFinite(Number(item.unit_price)))) return null;
  return record.items.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0);
};

export const itemTitle = (record: RequisitionRecord) =>
  record.items
    .map((item) => item.custom_name || item.catalogue_item_name || 'Catalogue item')
    .filter(Boolean)
    .join(', ');

export const requestDate = (record: RequisitionRecord) => record.submitted_at || record.created_at;

export const submittedLabel = (record: RequisitionRecord) => {
  const date = new Date(requestDate(record));
  if (Number.isNaN(date.getTime())) return '—';
  const hours = Math.max(0, Math.floor((Date.now() - date.getTime()) / 3_600_000));
  if (hours < 24) return `${hours}h ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
};

export const urgency = (record: RequisitionRecord) =>
  record.is_emergency
    ? 'Urgent'
    : /high/i.test(record.category || '')
      ? 'High'
      : /medium/i.test(record.category || '')
        ? 'Medium'
        : 'Normal';

export const statusOf = (record: RequisitionRecord): ApprovalTab | 'returned' => {
  if (record.status === 'APPROVED') return 'approved';
  if (record.status === 'REJECTED') return 'rejected';
  if (record.status === 'RETURNED_FOR_REVISION') return 'returned';
  return 'pending';
};

/** Where an approvals screen loads its queue and sends its decisions. */
export interface ApprovalQueueSource {
  /** Loads the queue. `search` is the search box text when `searchOnServer` is true, else ''. */
  list: (search: string, signal: AbortSignal) => Promise<RequisitionRecord[]>;
  /** Optional completed records for history tabs, separate from the actionable review queue. */
  history?: (signal: AbortSignal) => Promise<RequisitionRecord[]>;
  /** Reload the queue as the search text changes (otherwise the screen only filters locally). */
  searchOnServer: boolean;
  approve: (id: number, comment: string) => Promise<RequisitionRecord>;
  reject: (id: number, reason: string) => Promise<RequisitionRecord>;
  returnForRevision: (id: number, reason: string) => Promise<RequisitionRecord>;
}

/** The Reviewer review queue: the endpoints the review screen uses. */
export const departmentHeadApprovalSource: ApprovalQueueSource = {
  list: (search, signal) => requisitionsApi.listReview(search, 100, signal),
  history: (signal) => requisitionsApi.listDepartmentRequests(signal),
  searchOnServer: true,
  approve: (id, comment) => requisitionsApi.approve(id, false, comment),
  reject: (id, reason) => requisitionsApi.reject(id, reason),
  returnForRevision: (id, reason) => requisitionsApi.returnForRevision(id, reason),
};

/** The wording around the approvals screen, so each role names its own workspace. */
export interface ApprovalQueueLabels {
  breadcrumb: string;
  title: string;
  description: string;
  footerTitle: string;
  footerNote: string;
}

export const departmentHeadApprovalLabels: ApprovalQueueLabels = {
  breadcrumb: 'Reviewer / Reviews',
  title: 'Request reviews',
  description: 'Check requests for technical accuracy and completeness, return them for correction when needed, and forward them to the school Approver.',
  footerTitle: 'GreenHill PMS · Reviewer Reviews',
  footerNote: 'Only requests assigned to your school and review scope can be reviewed.',
};
