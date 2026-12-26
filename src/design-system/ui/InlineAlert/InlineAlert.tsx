import type { ReactNode } from 'react';
import { LuCircleCheck, LuClock3, LuInfo, LuTriangleAlert } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';

export type InlineAlertTone = 'info' | 'success' | 'error' | 'warning' | 'progress';

const appearance = {
  info: { Icon: LuInfo, classes: 'border-info-border bg-info-bg text-info-text' },
  success: {
    Icon: LuCircleCheck,
    classes: 'border-success-border bg-success-bg text-success-text',
  },
  error: { Icon: LuTriangleAlert, classes: 'border-danger-border bg-danger-bg text-danger-text' },
  warning: {
    Icon: LuTriangleAlert,
    classes: 'border-warning-border bg-warning-bg text-warning-text',
  },
  progress: { Icon: LuClock3, classes: 'border-accent-soft-border bg-accent-soft text-accent-ink' },
};

/** Persistent, in-context feedback. Use Toast for transient confirmation instead. */
export function InlineAlert({
  tone = 'info',
  children,
  className,
  role,
}: {
  tone?: InlineAlertTone;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}) {
  const { Icon, classes } = appearance[tone];
  return (
    <div
      role={role ?? (tone === 'error' ? 'alert' : 'status')}
      className={cx(
        'flex min-w-0 items-start gap-2 rounded-control border p-3 text-sm leading-normal',
        classes,
        className,
      )}
    >
      <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}
