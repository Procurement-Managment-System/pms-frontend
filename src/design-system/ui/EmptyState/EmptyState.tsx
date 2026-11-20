import type { ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface EmptyStateProps {
  /** Short heading: what is empty ("No requisitions yet"). */
  title: string;
  /** One sentence on why, or what to do next. */
  description?: ReactNode;
  /** Optional icon (react-icons element). */
  icon?: ReactNode;
  /** Optional call to action, usually a Button. */
  action?: ReactNode;
  /** Heading level, so it fits the page outline. Defaults to 3. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** Shown in place of a list, table or chart when there is nothing to show yet. */
export function EmptyState({
  title,
  description,
  icon,
  action,
  headingLevel = 3,
  className,
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className={cx('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}>
      {icon && (
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-pill bg-brand-50 text-xl text-brand-500 dark:bg-brand-900 dark:text-brand-300"
        >
          {icon}
        </span>
      )}
      <Heading className="m-0 text-base font-semibold text-content">{title}</Heading>
      {description && <p className="m-0 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
