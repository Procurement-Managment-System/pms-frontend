import { useEffect, useId, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface CheckboxProps extends Omit<ComponentPropsWithRef<'input'>, 'type' | 'size'> {
  /** Visible label next to the box. Required unless the checkbox is labelled another way (aria-label). */
  label?: ReactNode;
  /** Smaller help text under the label. */
  description?: ReactNode;
  /** "Some selected" state, for a select-all box in a table header. */
  indeterminate?: boolean;
  invalid?: boolean;
}

/** The browser's own checkbox, in brand purple, with its label. */
export function Checkbox({
  label,
  description,
  indeterminate = false,
  invalid = false,
  id,
  className,
  ...props
}: CheckboxProps) {
  const generated = useId();
  const inputId = id ?? `checkbox-${generated}`;
  const descriptionId = description ? `${inputId}-description` : undefined;
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  const box = (
    <input
      ref={ref}
      id={inputId}
      type="checkbox"
      data-ds=""
      aria-describedby={descriptionId}
      aria-invalid={invalid || undefined}
      aria-checked={indeterminate ? 'mixed' : undefined}
      className={cx(
        'size-4 shrink-0 cursor-pointer rounded-sm accent-brand-500 disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        invalid && 'outline-2 outline-offset-1 outline-danger',
        !label && className,
      )}
      {...props}
    />
  );
  if (!label) return box;
  return (
    <div className={cx('flex items-start gap-2.5', className)}>
      <span className="flex h-5 items-center">{box}</span>
      <div className="min-w-0">
        <label
          htmlFor={inputId}
          className={cx(
            'text-sm text-content',
            props.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          )}
        >
          {label}
        </label>
        {description && (
          <p id={descriptionId} className="m-0 text-xs text-muted">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
