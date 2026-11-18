import { useId, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';
import { FieldContext } from './fieldContext.ts';

export interface FormFieldProps {
  /** Visible label above the control. Never replace it with a placeholder. */
  label: ReactNode;
  /** Shows a required marker and marks the control as required. */
  required?: boolean;
  /** Help text under the control. */
  hint?: ReactNode;
  /** Error message under the control. Also marks the control as invalid. */
  error?: ReactNode;
  disabled?: boolean;
  /** Use your own id for the control (for example to link from an error summary). */
  id?: string;
  className?: string;
  /** One control: Input, Select, Textarea, DatePicker, NumberInput, SearchInput. */
  children: ReactNode;
}

/**
 * Label, control, hint and error, wired together for screen readers.
 * The control inside picks up its id, aria-describedby, aria-invalid, required and disabled.
 */
export function FormField({
  label,
  required = false,
  hint,
  error,
  disabled = false,
  id,
  className,
  children,
}: FormFieldProps) {
  const generated = useId();
  const controlId = id ?? `field-${generated}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={controlId} className="text-sm font-medium text-content">
        {label}
        {required && (
          <span className="ml-0.5 text-danger-text" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <FieldContext.Provider
        value={{ id: controlId, describedBy, invalid: Boolean(error), required, disabled }}
      >
        {children}
      </FieldContext.Provider>
      {hint && (
        <p id={hintId} className="m-0 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="m-0 text-xs font-medium text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
