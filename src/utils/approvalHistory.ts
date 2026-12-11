import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { itemTitle, requestCode } from './approvalQueue.ts';

export type DecisionHistoryRow = {
  record: RequisitionRecord;
  decision: 'Approved' | 'Rejected' | 'Returned';
  date: string;
  comments: string;
};

export function buildDecisionHistoryRows(records: RequisitionRecord[]): DecisionHistoryRow[] {
  return records.flatMap((record) => {
    const decision = record.status === 'APPROVED' ? 'Approved'
      : record.status === 'REJECTED' ? 'Rejected'
        : record.status === 'RETURNED_FOR_REVISION' || record.status === 'RETURNED' ? 'Returned' : '';
    if (!decision) return [];
    const latestReview = [...(record.reviews ?? [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )[0];
    const date = latestReview?.created_at
      || (decision === 'Approved' ? record.updated_at
        : decision === 'Rejected' ? record.rejected_at : record.returned_at)
      || '';
    const comments = latestReview?.comment
      || (decision === 'Rejected' ? record.rejection_reason
        : decision === 'Returned' ? record.return_reason : record.comments)
      || '';
    return [{ record, decision, date, comments }];
  });
}

export function filterDecisionHistoryRows(
  rows: DecisionHistoryRow[],
  query: string,
  costCentre: string,
  dateRange: string,
  status: string,
  now: number,
): DecisionHistoryRow[] {
  const term = query.trim().toLowerCase();
  return rows.filter(({ record, decision, comments }) => {
    const searchable = [requestCode(record.id), record.title, itemTitle(record), record.requester_name,
      record.cost_centre, record.budget_line_name, record.request_type_display, comments]
      .join(' ').toLowerCase();
    const ageDays = (now - new Date(record.updated_at).getTime()) / 86_400_000;
    return (!term || searchable.includes(term))
      && (!costCentre || (record.cost_centre || record.budget_line_name) === costCentre)
      && (status === 'all' || decision.toLowerCase() === status)
      && (dateRange === 'all' || ageDays <= Number(dateRange));
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
