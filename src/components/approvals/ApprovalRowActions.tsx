import type { ReactNode } from 'react';
import { LuCheck, LuEye, LuUndo2, LuX } from 'react-icons/lu';
import { IconButton, Tooltip, type TooltipSide } from '../../design-system/ui/index.ts';
import { cx } from '../../lib/cx.ts';

/** One icon action in an approval list row. Leave an action out to hide its icon. */
export interface ApprovalRowAction {
  onClick?: () => void;
  disabled?: boolean;
  /**
   * Shown in the tooltip instead of the action name, e.g. why the action is unavailable.
   * Setting it does not disable the action; pass `disabled` or `unavailable` for that.
   */
  hint?: string;
  /**
   * The action exists but cannot be used here yet. The icon stays focusable so its tooltip
   * can explain why, and clicking it does nothing.
   */
  unavailable?: boolean;
}

export interface ApprovalRowActionsProps {
  /** The request's reference ("PR-0012"), read by screen readers after the action name. */
  reference: string;
  view?: ApprovalRowAction;
  approve?: ApprovalRowAction;
  approveLabel?: string;
  reject?: ApprovalRowAction;
  returnForRevision?: ApprovalRowAction;
  /** Overrides the tooltip and accessible name of the return action (default "Return"). */
  returnLabel?: string;
  className?: string;
}

const tones = {
  view: 'text-muted enabled:hover:text-content',
  approve: 'text-success-text enabled:hover:bg-success-bg',
  reject: 'text-danger-text enabled:hover:bg-danger-bg',
  return: 'text-warning-text enabled:hover:bg-warning-bg',
} as const;

function ActionIcon({
  action,
  label,
  reference,
  icon,
  tone,
  side = 'top',
}: {
  action: ApprovalRowAction;
  label: string;
  reference: string;
  icon: ReactNode;
  tone: keyof typeof tones;
  side?: TooltipSide;
}) {
  return (
    <Tooltip content={action.hint ?? label} side={side}>
      <IconButton
        icon={icon}
        aria-label={`${label} ${reference}`}
        variant="outline"
        size="sm"
        disabled={action.disabled}
        aria-disabled={action.unavailable || undefined}
        onClick={action.unavailable ? undefined : action.onClick}
        className={cx(tones[tone], action.unavailable && 'cursor-not-allowed opacity-50')}
      />
    </Tooltip>
  );
}

/**
 * The view / approve / reject / return icons at the end of an approval list row.
 * Each icon opens the page's existing screen or dialog for that action; nothing is decided here.
 */
export function ApprovalRowActions({
  reference,
  view,
  approve,
  approveLabel = 'Approve',
  reject,
  returnForRevision,
  returnLabel = 'Return',
  className,
}: ApprovalRowActionsProps) {
  return (
    <div
      className={cx('inline-flex items-center gap-1.5', className)}
      role="group"
      aria-label={`Actions for ${reference}`}
    >
      {view && (
        <ActionIcon
          action={view}
          label="View"
          reference={reference}
          icon={<LuEye size={16} />}
          tone="view"
        />
      )}
      {approve && (
        <ActionIcon
          action={approve}
          label={approveLabel}
          reference={reference}
          icon={<LuCheck size={16} />}
          tone="approve"
        />
      )}
      {reject && (
        <ActionIcon
          action={reject}
          label="Reject"
          reference={reference}
          icon={<LuX size={16} />}
          tone="reject"
        />
      )}
      {returnForRevision && (
        <ActionIcon
          action={returnForRevision}
          label={returnLabel}
          reference={reference}
          icon={<LuUndo2 size={16} />}
          tone="return"
          // The last icon in the row, at the edge of the table: open its tooltip to the left.
          side="start"
        />
      )}
    </div>
  );
}
