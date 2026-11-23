import { useState } from 'react';
import { cx } from '../../../lib/cx.ts';
import { initials } from './initials.ts';

export type AvatarSize = 'sm' | 'md';

export interface AvatarProps {
  /** The person's full name: used for the initials and read by screen readers. */
  name: string;
  /** Photo URL. Falls back to initials if missing or if it fails to load. */
  src?: string | null;
  size?: AvatarSize;
  className?: string;
}

const sizes: Record<AvatarSize, string> = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
};

/** A round photo of a person, or their initials when there is no photo. */
export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const classes = cx(
    'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill font-semibold',
    sizes[size],
    className,
  );
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className={cx(classes, 'object-cover')}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={cx(classes, 'bg-brand-100 text-brand-700 dark:bg-brand-800 dark:text-brand-100')}
    >
      <span aria-hidden="true">{initials(name)}</span>
    </span>
  );
}
