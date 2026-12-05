import { useId, type ReactNode } from 'react';
import { LuArrowUpRight } from 'react-icons/lu';
import { cx } from '../../lib/cx.ts';

export interface DashboardPanelProps {
  title: string;
  /** Optional leading icon for the panel heading. */
  titleIcon?: ReactNode;
  /** One short line under the title. */
  description?: ReactNode;
  /** Usually a PanelLink ("View all"). */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * A titled panel on a dashboard. Both dashboard templates style it through the `card` and
 * `card-heading` classes, so a panel looks right in either one.
 */
export function DashboardPanel({
  title,
  titleIcon,
  description,
  action,
  className,
  children,
}: DashboardPanelProps) {
  const titleId = useId();
  return (
    <section className={cx('card', className)} aria-labelledby={titleId}>
      <div className="card-heading">
        {description ? (
          <div className="min-w-0">
            <h2 id={titleId}>{titleIcon && <span className="card-heading-icon">{titleIcon}</span>}{title}</h2>
            <p className="mb-0 mt-0.5 text-xs text-muted">{description}</p>
          </div>
        ) : (
          <h2 id={titleId}>{titleIcon && <span className="card-heading-icon">{titleIcon}</span>}{title}</h2>
        )}
        {action}
      </div>
      {children}
    </section>
  );
}

/** The "View all" link in a panel heading. Without a destination it is not shown. */
export function PanelLink({
  onClick,
  children = 'View all',
}: {
  onClick?: () => void;
  children?: ReactNode;
}) {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline"
    >
      {children} <LuArrowUpRight aria-hidden="true" />
    </button>
  );
}
