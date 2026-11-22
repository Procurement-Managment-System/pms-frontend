import type { ComponentPropsWithRef, ReactNode } from 'react';
import { LuChevronDown } from 'react-icons/lu';
import { cx } from '../../../lib/cx.ts';
import { controlClasses, useFieldProps, type ControlSize } from '../FormField/index.ts';
import { SearchableSelect } from '../SearchableSelect/index.ts';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<ComponentPropsWithRef<'select'>, 'size'> {
  size?: ControlSize;
  invalid?: boolean;
  /** Options to render. Or pass <option> children yourself. */
  options?: SelectOption[];
  /** First, empty option such as "Select a department". Disabled once a value is chosen when required. */
  placeholder?: string;
  children?: ReactNode;
}

/** The browser's own dropdown, styled with tokens. Long lists open a search panel; short ones stay native. */
export function Select({
  size = 'md',
  options,
  placeholder,
  className,
  children,
  ...props
}: SelectProps) {
  const { invalid, ...field } = useFieldProps(props);
  return (
    <div className={cx('relative min-w-0', className)}>
      <SearchableSelect
        data-ds=""
        className={controlClasses({
          size,
          invalid,
          select: true,
          className: 'cursor-pointer appearance-none pr-9',
        })}
        {...field}
      >
        {placeholder !== undefined && (
          <option value="" disabled={field.required}>
            {placeholder}
          </option>
        )}
        {options?.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
        {children}
      </SearchableSelect>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted"
      >
        <LuChevronDown />
      </span>
    </div>
  );
}
