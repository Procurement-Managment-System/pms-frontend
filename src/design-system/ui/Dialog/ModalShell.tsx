import { useEffect, useId, useRef, type ReactNode } from 'react';
import { LuX } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';
import { IconButton } from '../IconButton/index.ts';

export interface ModalShellProps {
  open: boolean;
  /** Called on the close button, Escape and (unless turned off) a click on the backdrop. */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons at the bottom, usually Cancel then the main action. */
  footer?: ReactNode;
  children?: ReactNode;
  /** Label for the close button, read by screen readers. */
  closeLabel?: string;
  closeOnBackdrop?: boolean;
  className?: string;
  /** Classes for the <dialog> element: size and position. */
  frameClassName: string;
}

/**
 * Shared modal frame for Dialog and Drawer, built on the native <dialog> element:
 * showModal() blocks the rest of the page, keeps focus inside, closes on Escape,
 * and the browser returns focus to the button that opened it.
 */
export function ModalShell({
  open,
  onClose,
  title,
  description,
  footer,
  children,
  closeLabel = 'Close',
  closeOnBackdrop = true,
  className,
  frameClassName,
}: ModalShellProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);

  // Pages often mount a dialog only while it is open ({selected && <Dialog open …>}). When it is
  // removed that way, still hand focus back to the button that opened it.
  useEffect(
    () => () => {
      const element = opener.current;
      if (element instanceof HTMLElement && element.isConnected) element.focus();
    },
    [],
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Escape: keep the dialog controlled by `open`.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose();
      }}
      className={cx(
        'border border-line bg-panel p-0 text-content shadow-modal backdrop:bg-black/50 open:flex open:flex-col',
        frameClassName,
        className,
      )}
    >
      {open && (
        <>
          <header className="flex items-start gap-4 px-6 pt-6 pb-4">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="m-0 text-lg font-bold text-content">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="m-0 mt-1 text-sm text-muted">
                  {description}
                </p>
              )}
            </div>
            <IconButton
              icon={<LuX />}
              aria-label={closeLabel}
              size="sm"
              className="-mt-1 -mr-2"
              onClick={onClose}
            />
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>}
          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-4 text-content">
              {footer}
            </footer>
          )}
        </>
      )}
    </dialog>
  );
}
