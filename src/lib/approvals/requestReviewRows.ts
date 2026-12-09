import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { requestAmount } from '../../utils/approvalQueue.ts';
import { formatDate, kampalaDate, todayInKampala } from '../format/index.ts';

export type ReviewState = 'In Review' | 'Verified' | 'Returned' | 'Rejected';
export type RequestRow = {
  record: RequisitionRecord;
  id: string;
  description: string;
  department: string;
  value: number | null;
  budget: string;
  state: ReviewState;
  date: string;
  requester: string;
};
export const tabs = ['All Requests', 'In Review', 'Verified', 'Returned', 'Rejected'] as const;
export const budgetHolderTabs = ['All', 'In Review', 'Approved', 'Returned'] as const;
export type ReviewTab = (typeof tabs)[number] | (typeof budgetHolderTabs)[number];
const requestRef = (id: number, submittedAt?: string | null) =>
  `REQ-${(kampalaDate(submittedAt) || todayInKampala()).slice(0, 4)}-${String(id).padStart(4, '0')}`;
export const reviewRow = (record: RequisitionRecord): RequestRow => ({
  record,
  id: requestRef(record.id, record.submitted_at),
  description:
    record.title ||
    record.items
      .map((item) => item.item_name || item.custom_name || item.catalogue_item_name)
      .filter(Boolean)
      .join(', ') ||
    'Purchase request',
  department: record.department_name || '—',
  value: requestAmount(record),
  budget: record.department_budget
    ? record.department_budget.exceeds_available
      ? 'Over Budget'
      : 'Within Budget'
    : 'Pending check',
  state:
    record.finance_outcome === 'Returned' ||
    record.status === 'RETURNED_FOR_REVISION' ||
    record.status === 'RETURNED'
      ? 'Returned'
      : record.finance_outcome === 'Rejected' || record.status === 'REJECTED'
        ? 'Rejected'
        : record.finance_outcome === 'Approved' ||
            record.status === 'APPROVED' ||
            record.status === 'VERIFIED'
          ? 'Verified'
          : 'In Review',
  date: formatDate(record.submitted_at),
  requester: record.requester_name || '—',
});
