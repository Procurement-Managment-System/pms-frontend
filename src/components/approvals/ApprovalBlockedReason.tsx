import { cx } from '../../lib/cx.ts';

/**
 * The reason next to a disabled Approve button (see `lib/approvals/approvalBlockedReason.ts`).
 * Give the button `aria-describedby={id}` and `title={reason}`.
 * `className` replaces the default text style, so a screen can use its own message style.
 */
export function ApprovalBlockedNote({ id, reason, className }: { id: string; reason: string | null; className?: string }) {
  if (!reason) return null;
  return (
    <p id={id} className={cx('approval-blocked-reason', className ?? 'm-0 text-xs text-muted')}>
      {reason}
    </p>
  );
}
