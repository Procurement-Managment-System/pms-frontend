import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LuCircleCheck, LuInfo, LuTriangleAlert, LuX } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';

/** Matches the existing `ToastType` in hooks/useToast.ts, plus `info`. */
export type ToastTone = 'success' | 'error' | 'info';

export interface ToastProps {
  tone?: ToastTone;
  /** The message. Keep it to one short sentence. */
  children: ReactNode;
  /** Called when the toast should go away: close button, or after `duration`. */
  onDismiss?: () => void;
  /** Milliseconds before it dismisses itself. Pauses while hovered or focused. `null` keeps it open. */
  duration?: number | null;
  className?: string;
}

const tones: Record<ToastTone, { classes: string; icon: ReactNode }> = {
  success: {
    classes: 'border-success-border bg-success-bg text-success-text',
    icon: <LuCircleCheck />,
  },
  error: {
    classes: 'border-danger-border bg-danger-bg text-danger-text',
    icon: <LuTriangleAlert />,
  },
  info: { classes: 'border-info-border bg-info-bg text-info-text', icon: <LuInfo /> },
};

/** A short confirmation or error message that appears briefly in a corner of the screen. */
export function Toast({
  tone = 'success',
  children,
  onDismiss,
  duration = 4000,
  className,
}: ToastProps) {
  const [paused, setPaused] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (duration === null || paused) return;
    const timer = window.setTimeout(() => dismiss.current?.(), duration);
    return () => window.clearTimeout(timer);
  }, [duration, paused]);

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cx(
        'flex w-full max-w-sm items-start gap-3 rounded-card border px-4 py-3 text-sm font-medium shadow-popover',
        tones[tone].classes,
        className,
      )}
    >
      <span aria-hidden="true" className="mt-0.5 inline-flex text-base">
        {tones[tone].icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="-m-1 inline-flex rounded-sm p-1 opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          <LuX aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Fixed corner area that stacks toasts. Render once near the root. */
export function ToastRegion({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        'pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6',
        '*:pointer-events-auto',
        className,
      )}
    >
      {children}
    </div>
  );
}
