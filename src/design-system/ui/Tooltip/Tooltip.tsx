import { cloneElement, useEffect, useId, useState, type ReactElement, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export type TooltipSide = 'top' | 'bottom' | 'start' | 'end';

export interface TooltipProps {
  /** Short extra information. Never put the only copy of important information here. */
  content: ReactNode;
  /** One focusable element, such as a Button or IconButton. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  side?: TooltipSide;
  className?: string;
}

const sides: Record<TooltipSide, string> = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  start: 'right-full top-1/2 mr-2 -translate-y-1/2',
  end: 'left-full top-1/2 ml-2 -translate-y-1/2',
};

/** A small label that appears on hover and on keyboard focus. Escape hides it. */
export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const describedBy = [children.props['aria-describedby'], open ? id : undefined]
    .filter(Boolean)
    .join(' ');
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {cloneElement(children, { 'aria-describedby': describedBy || undefined })}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cx(
            'pointer-events-none absolute z-50 w-max max-w-xs rounded-control bg-content px-2.5 py-1.5 text-xs font-medium text-panel shadow-popover',
            sides[side],
            className,
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
