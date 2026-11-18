import { useId, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps {
  /** The question, shown as the group's legend ("Budget source"). */
  legend: ReactNode;
  options: RadioOption[];
  value: string | null;
  onValueChange: (value: string) => void;
  /** Form field name. Generated if not given. */
  name?: string;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}

/** A set of radio buttons where exactly one can be chosen. Arrow keys move between options. */
export function RadioGroup({
  legend,
  options,
  value,
  onValueChange,
  name,
  required = false,
  hint,
  error,
  disabled = false,
  orientation = 'vertical',
  className,
}: RadioGroupProps) {
  const generated = useId();
  const groupName = name ?? `radio-${generated}`;
  const hintId = hint ? `${groupName}-hint` : undefined;
  const errorId = error ? `${groupName}-error` : undefined;

  return (
    <fieldset
      className={cx('m-0 min-w-0 border-0 p-0', className)}
      disabled={disabled}
      aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-2 p-0 text-sm font-medium text-content">
        {legend}
        {required && (
          <span className="ml-0.5 text-danger-text" aria-hidden="true">
            *
          </span>
        )}
      </legend>
      <div
        className={cx(
          'flex gap-3',
          orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap gap-x-6',
        )}
      >
        {options.map((option) => {
          const id = `${groupName}-${option.value}`;
          const descriptionId = option.description ? `${id}-description` : undefined;
          return (
            <div key={option.value} className="flex items-start gap-2.5">
              <span className="flex h-5 items-center">
                <input
                  id={id}
                  type="radio"
                  data-ds=""
                  name={groupName}
                  value={option.value}
                  checked={value === option.value}
                  onChange={() => onValueChange(option.value)}
                  disabled={option.disabled}
                  required={required}
                  aria-describedby={descriptionId}
                  className="size-4 cursor-pointer accent-brand-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                />
              </span>
              <div className="min-w-0">
                <label htmlFor={id} className="cursor-pointer text-sm text-content">
                  {option.label}
                </label>
                {option.description && (
                  <p id={descriptionId} className="m-0 text-xs text-muted">
                    {option.description}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {hint && (
        <p id={hintId} className="m-0 mt-2 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="m-0 mt-2 text-xs font-medium text-danger-text">
          {error}
        </p>
      )}
    </fieldset>
  );
}
