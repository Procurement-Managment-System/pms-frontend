import { useRef, type KeyboardEvent } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface FilterPillOption {
  value: string;
  label: string;
  /** Number of matching items, shown as "Pending (6)". */
  count?: number;
}

export interface FilterPillsProps {
  options: FilterPillOption[];
  value: string;
  onValueChange: (value: string) => void;
  /** Names the group for screen readers ("Filter by status"). */
  label: string;
  className?: string;
}

/**
 * The row of rounded filter buttons above a list: All (12) / Pending (6) / Approved (4).
 * Exactly one is selected. Arrow keys move the selection.
 */
export function FilterPills({ options, value, onValueChange, label, className }: FilterPillsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + options.length) % options.length;
    refs.current[next]?.focus();
    onValueChange(options[next].value);
  };

  return (
    <div role="radiogroup" aria-label={label} className={cx('shared-filter-pills flex flex-wrap gap-1.5', className)}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.count === undefined ? option.label : `${option.label} (${option.count})`}
            tabIndex={checked ? 0 : -1}
            onClick={() => onValueChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cx(
              'inline-flex min-h-(--control-height-sm) items-center gap-2 rounded-control border px-3 text-sm font-semibold whitespace-nowrap transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
              checked
                ? 'border-brand-500 bg-accent-soft text-accent-ink'
                : 'border-line bg-panel text-content hover:border-brand-300 hover:text-accent-ink',
            )}
          >
            {option.label}{option.count !== undefined && <span className="filter-pill-count" aria-hidden="true">({option.count})</span>}
          </button>
        );
      })}
    </div>
  );
}
