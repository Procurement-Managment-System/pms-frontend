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
