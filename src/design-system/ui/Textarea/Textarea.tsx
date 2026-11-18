import { useState, type ComponentPropsWithRef } from 'react';
import { controlClasses, useFieldProps } from '../FormField/index.ts';

export interface TextareaProps extends ComponentPropsWithRef<'textarea'> {
  invalid?: boolean;
  /** Show "12 / 500" under the field. Needs maxLength. */
  showCount?: boolean;
}

/** A multi-line text field. Put it inside a FormField to get a label, hint and error. */
export function Textarea({
  showCount = false,
  rows = 4,
  className,
  onChange,
  ...props
}: TextareaProps) {
  const { invalid, ...field } = useFieldProps(props);
  const [length, setLength] = useState(
    () => String(props.value ?? props.defaultValue ?? '').length,
  );
  const currentLength = props.value !== undefined ? String(props.value).length : length;
  const countId = showCount && field.id ? `${field.id}-count` : undefined;
  const describedBy = [field['aria-describedby'], countId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <textarea
        data-ds=""
        rows={rows}
        className={controlClasses({
          invalid,
          multiline: true,
          className: `resize-y ${className ?? ''}`,
        })}
        onChange={(event) => {
          setLength(event.target.value.length);
          onChange?.(event);
        }}
        {...field}
        aria-describedby={describedBy}
      />
      {showCount && props.maxLength !== undefined && (
        <p id={countId} aria-live="polite" className="m-0 self-end text-xs text-muted">
          {currentLength} / {props.maxLength}
        </p>
      )}
    </div>
  );
}
