import { cx } from '../../../lib/cx.ts';

export type SpinnerSize = 'sm' | 'md';

export interface SpinnerProps {
  size?: SpinnerSize;
  /** Read by screen readers. Pass `null` when a parent already announces the busy state. */
  label?: string | null;
  className?: string;
}

const sizes: Record<SpinnerSize, string> = {
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
};

/** A small rotating ring that shows something is loading. Uses the current text colour. */
export function Spinner({ size = 'md', label = 'Loading', className }: SpinnerProps) {
  const ring = (
    <span
      aria-hidden="true"
      className={cx(
        'inline-block shrink-0 animate-spin rounded-pill border-current border-r-transparent',
        sizes[size],
        label === null && className,
      )}
    />
  );
  if (label === null) return ring;
  return (
    <span role="status" className={cx('inline-flex items-center', className)}>
      {ring}
      <span className="sr-only">{label}</span>
    </span>
  );
}
