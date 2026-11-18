import { cx } from '../../../lib/cx.ts';
import { Input, type InputProps } from '../Input/index.ts';

export interface DatePickerProps extends Omit<InputProps, 'type' | 'iconStart' | 'iconEnd'> {
  /** Earliest allowed date, as YYYY-MM-DD. */
  min?: string;
  /** Latest allowed date, as YYYY-MM-DD. */
  max?: string;
}

/**
 * The browser's own date picker, styled to match. Values are YYYY-MM-DD strings.
 * Decision: native picker (Phase 2 plan, question 3) because it already works on phones and with keyboards.
 */
export function DatePicker({ className, ...props }: DatePickerProps) {
  return <Input type="date" className={cx('dark:scheme-dark', className)} {...props} />;
}
