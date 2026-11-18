import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface TabItem {
  value: string;
  label: ReactNode;
  /** Optional number shown after the label, e.g. pending items. */
  count?: number;
  disabled?: boolean;
  /** What the tab shows when selected. */
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  /** Names the tab list for screen readers ("Requisition sections"). */
  label: string;
  className?: string;
}

/**
 * Tabs that switch between sections of one page. Arrow keys, Home and End move between tabs.
 * For filtering a single list (All / Pending / Approved), use FilterPills instead.
 */
export function Tabs({ items, value, onValueChange, label, className }: TabsProps) {
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);
  const selected = items.find((item) => item.value === value);

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const position = enabled.indexOf(index);
    let next: number | undefined;
    if (event.key === 'ArrowRight') next = enabled[(position + 1) % enabled.length];
    if (event.key === 'ArrowLeft') next = enabled[(position - 1 + enabled.length) % enabled.length];
    if (event.key === 'Home') next = enabled[0];
    if (event.key === 'End') next = enabled[enabled.length - 1];
    if (next === undefined) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onValueChange(items[next].value);
  };

  return (
    <div className={cx('min-w-0', className)}>
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {items.map((item, index) => {
          const isSelected = item.value === value;
          return (
            <button
              key={item.value}
              ref={(element) => {
                refs.current[index] = element;
              }}
              id={`${base}-tab-${item.value}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${base}-panel-${item.value}`}
              tabIndex={isSelected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => onValueChange(item.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cx(
                '-mb-px inline-flex h-(--control-height-md) shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold whitespace-nowrap transition-colors',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50',
                isSelected
                  ? 'border-brand-500 text-brand-600 dark:text-brand-300'
                  : 'border-transparent text-muted enabled:hover:border-line enabled:hover:text-content',
              )}
            >
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cx(
                    'rounded-pill px-2 py-0.5 text-xs',
                    isSelected
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200'
                      : 'bg-table text-muted',
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {selected && (
        <div
          role="tabpanel"
          id={`${base}-panel-${selected.value}`}
          aria-labelledby={`${base}-tab-${selected.value}`}
          tabIndex={0}
          className="pt-6 focus-visible:outline-2 focus-visible:outline-brand-500"
        >
          {selected.content}
        </div>
      )}
    </div>
  );
}
