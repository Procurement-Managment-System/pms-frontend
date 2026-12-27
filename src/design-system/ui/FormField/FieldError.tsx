import type { ReactNode } from 'react';
import { LuCircleAlert } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';

/** An error attached to the control through aria-describedby. */
export function FieldError({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      id={id}
      role="alert"
      className={cx(
        'm-0 flex min-w-0 items-start gap-1.5 break-words text-xs text-danger-text',
        className,
      )}
    >
      <LuCircleAlert className="mt-0.5 shrink-0" size={14} aria-hidden="true" />
      {children}
    </p>
  );
}
