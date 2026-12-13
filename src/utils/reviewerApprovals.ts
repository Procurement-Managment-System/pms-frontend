export interface ApprovalStatusRecord {
  status: string;
}

const pendingApprovalStatuses = new Set([
  'Awaiting review',
  'Finance validation',
  'Pending Finance Approval',
]);

export function countPendingApprovals<T extends ApprovalStatusRecord>(
  requests: readonly T[],
): number {
  return requests.filter((request) => pendingApprovalStatuses.has(request.status)).length;
}

export function getReviewableApprovals<T extends { status: string; can_review?: boolean }>(records: readonly T[]): T[] {
  return records.filter((record) => record.status === 'SUBMITTED' && record.can_review === true);
}

export function acquireApprovalDecisionLock(lock: { current: boolean }) {
  if (lock.current) return false;
  lock.current = true;
  return true;
}
