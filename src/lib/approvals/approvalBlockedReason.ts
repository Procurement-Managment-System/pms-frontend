/**
 * Why the viewer cannot approve, from the review detail's `approval_blocked_reason`.
 * The backend sends null exactly when "approve" is in `available_actions`; the reason is
 * shown only while the Approve button is disabled.
 */
export function approvalBlockedReason(
  record: { approval_blocked_reason?: string | null } | null | undefined,
  approveDisabled: boolean,
): string | null {
  const reason = record?.approval_blocked_reason?.trim();
  return approveDisabled && reason ? reason : null;
}
