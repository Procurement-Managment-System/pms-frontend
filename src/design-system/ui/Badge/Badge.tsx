import type { ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  tone?: BadgeTone;
  /** Show a small dot before the text. The text must still say what the status is. */
  dot?: boolean;
  /** Optional icon before the text (react-icons element). */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line bg-table text-muted',
  brand:
    'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-900 dark:text-brand-200',
  success: 'border-success-border bg-success-bg text-success-text',
  warning: 'border-warning-border bg-warning-bg text-warning-text',
  danger: 'border-danger-border bg-danger-bg text-danger-text',
  info: 'border-info-border bg-info-bg text-info-text',
};

/** A small rounded label for a status or category. Colour is never the only signal: always include text. */
export function Badge({ tone = 'neutral', dot = false, icon, className, children }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-pill bg-current" />}
      {icon && (
        <span aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      )}
      {children}
    </span>
  );
}
