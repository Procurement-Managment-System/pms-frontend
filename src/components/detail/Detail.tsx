import type { ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';

/** A list of labelled values ("Requester: Amina"). Put DetailItems inside. */
export function DetailList({
  columns = 1,
  className,
  children,
}: {
  /** Side-by-side columns from the small breakpoint up. */
  columns?: 1 | 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  return (
    <dl
      className={cx(
        'm-0 grid gap-x-4 gap-y-3',
        columns === 2 && 'sm:grid-cols-2',
        columns === 3 && 'sm:grid-cols-3',
        className,
      )}
    >
      {children}
    </dl>
  );
}

/** One label and its value. Missing values show a dash. */
export function DetailItem({
  label,
  value,
  children,
  className,
}: {
  label: ReactNode;
  value?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const content = children ?? value;
  return (
    <div className={cx('min-w-0', className)}>
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="m-0 mt-0.5 break-words text-sm font-medium text-content">
        {content === null || content === undefined || content === '' ? '—' : content}
      </dd>
    </div>
  );
}

/** A titled group in a detail view, separated from the one above by a rule. Put a DetailList (and anything else) inside. */
export function DetailSection({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-4 border-t border-line pt-4 first:mt-0 first:border-t-0 first:pt-0">
      <h3 className="mb-3 mt-0 text-xs font-semibold uppercase tracking-wide text-muted">
        {title}
      </h3>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}
