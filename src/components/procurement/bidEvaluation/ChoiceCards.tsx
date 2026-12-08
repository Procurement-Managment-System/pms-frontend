import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '../../../lib/cx.ts';

export interface ChoiceCard<Value extends string> {
  value: Value;
  title: ReactNode;
  description?: ReactNode;
  /** Shown in place of the radio circle, e.g. a tinted icon. */
  icon?: ReactNode;
}

export interface ChoiceCardsProps<Value extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: ChoiceCard<Value>[];
  value: Value | null;
  onValueChange: (value: Value) => void;
  /** Tailwind grid columns, e.g. `sm:grid-cols-2`. */
  columnsClassName?: string;
}

/** Large one-of-many choices drawn as cards. Arrow keys move the choice, as in a radio group. */
export function ChoiceCards<Value extends string>({ label, options, value, onValueChange, columnsClassName = 'sm:grid-cols-2' }: ChoiceCardsProps<Value>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + options.length) % options.length;
    onValueChange(options[next].value);
    refs.current[next]?.focus();
  };
  const focusable = value === null ? 0 : options.findIndex((option) => option.value === value);

  return <div role="radiogroup" aria-label={label} className={cx('grid gap-3', columnsClassName)}>
    {options.map((option, index) => {
      const checked = option.value === value;
      // The title names the choice; the description is read after it as a hint.
      const titleId = `${baseId}-${index}-title`;
      const descriptionId = `${baseId}-${index}-description`;
      return <button
        key={option.value}
        ref={(node) => { refs.current[index] = node; }}
        type="button"
        role="radio"
        aria-checked={checked}
        aria-labelledby={titleId}
        aria-describedby={option.description ? descriptionId : undefined}
        tabIndex={index === focusable ? 0 : -1}
        onClick={() => onValueChange(option.value)}
        onKeyDown={(event) => onKeyDown(event, index)}
        className={cx(
          'flex items-start gap-3 rounded-card border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
          checked ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line bg-panel hover:border-brand-300',
        )}
      >
        {option.icon ?? <span aria-hidden="true" className={cx('mt-0.5 grid size-4 shrink-0 place-items-center rounded-pill border-2', checked ? 'border-accent' : 'border-line')}>{checked && <span className="size-2 rounded-pill bg-accent" />}</span>}
        <span className="min-w-0">
          <strong id={titleId} className="block text-sm font-semibold text-content">{option.title}</strong>
          {option.description && <span id={descriptionId} className="mt-0.5 block text-xs text-muted">{option.description}</span>}
        </span>
      </button>;
    })}
  </div>;
}
