import { useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';
import { controlClasses, useFieldProps, type ControlSize } from '../FormField/index.ts';
import { clampNumber, formatNumber, parseNumber } from './numberFormat.ts';

export interface NumberInputProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'type' | 'size' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max' | 'step' | 'prefix'
> {
  value: number | null;
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Amount the arrow keys add or remove. Defaults to 1. */
  step?: number;
  /** Decimal places allowed. 0 for quantities and UGX amounts. */
  decimals?: number;
  /** Short text before the number, e.g. "UGX". */
  prefix?: ReactNode;
  size?: ControlSize;
  invalid?: boolean;
}

/**
 * A number field for quantities and amounts. Shows thousands separators (2,800,000), is right-aligned,
 * keeps values within min/max when you leave the field, and supports the up/down arrow keys.
 */
export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  decimals = 0,
  prefix,
  size = 'md',
  className,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: NumberInputProps) {
  const { invalid, ...field } = useFieldProps(props);
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? formatNumber(value, decimals);
  const commit = (next: number | null) => onValueChange(clampNumber(next, { min, max, decimals }));

  return (
    <div className={cx('relative min-w-0', className)}>
      {prefix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs font-semibold text-muted"
        >
          {prefix}
        </span>
      )}
      <input
        data-ds=""
        type="text"
        inputMode={decimals > 0 ? 'decimal' : 'numeric'}
        autoComplete="off"
        aria-valuemin={min}
        aria-valuemax={max}
        className={controlClasses({
          size,
          invalid,
          className: cx('text-right tabular-nums', prefix ? 'pl-12' : undefined),
        })}
        value={shown}
        onFocus={(event) => {
          setDraft(value === null ? '' : String(value));
          onFocus?.(event);
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          const parsed = parseNumber(event.target.value);
          if (parsed !== null || event.target.value.trim() === '') onValueChange(parsed);
        }}
        onBlur={(event) => {
          commit(parseNumber(draft ?? ''));
          setDraft(null);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            const current = parseNumber(draft ?? '') ?? value ?? min ?? 0;
            const next = clampNumber(current + (event.key === 'ArrowUp' ? step : -step), {
              min,
              max,
              decimals,
            });
            setDraft(next === null ? '' : String(next));
            onValueChange(next);
          }
          onKeyDown?.(event);
        }}
        {...field}
      />
    </div>
  );
}
