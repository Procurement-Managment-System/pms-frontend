import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';
import { controlClasses, useFieldProps, type ControlSize } from '../FormField/index.ts';

export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  size?: ControlSize;
  /** Marks the input as invalid. Set automatically by a FormField with an error. */
  invalid?: boolean;
  /** Decorative icon inside the start of the field (react-icons element). */
  iconStart?: ReactNode;
  /** Icon or short text inside the end of the field. */
  iconEnd?: ReactNode;
}

/** A single-line text field. Put it inside a FormField to get a label, hint and error. */
export function Input({
  size = 'md',
  iconStart,
  iconEnd,
  className,
  type = 'text',
  ...props
}: InputProps) {
  const { invalid, ...field } = useFieldProps(props);
  const input = (
    <input
      data-ds=""
      type={type}
      className={controlClasses({
        size,
        invalid,
        className: cx(
          iconStart ? 'pl-9' : undefined,
          iconEnd ? 'pr-9' : undefined,
          !iconStart && !iconEnd && className,
        ),
      })}
      {...field}
    />
  );
  if (!iconStart && !iconEnd) return input;
  return (
    <div className={cx('relative min-w-0', className)}>
      {iconStart && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-subtle"
        >
          {iconStart}
        </span>
      )}
      {input}
      {iconEnd && (
        <span className="absolute inset-y-0 right-3 flex items-center text-subtle">{iconEnd}</span>
      )}
    </div>
  );
}
