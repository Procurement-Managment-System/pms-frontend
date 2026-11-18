import { cx } from '../../../lib/cx.ts';

export type SkeletonShape = 'line' | 'block' | 'circle';

export interface SkeletonProps {
  /** line: a row of text; block: a card or chart area; circle: an avatar or icon. */
  shape?: SkeletonShape;
  /** Size it with width/height utilities, e.g. "w-40" or "h-32". */
  className?: string;
}

const shapes: Record<SkeletonShape, string> = {
  line: 'h-3 w-full rounded-sm',
  block: 'h-24 w-full rounded-card',
  circle: 'size-10 rounded-pill',
};

/**
 * A grey placeholder shown while content loads. Decorative: put one Spinner or a
 * `role="status"` message near a group of skeletons so screen readers hear "Loading".
 */
export function Skeleton({ shape = 'line', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'block animate-pulse bg-line motion-reduce:animate-none',
        shapes[shape],
        className,
      )}
    />
  );
}
