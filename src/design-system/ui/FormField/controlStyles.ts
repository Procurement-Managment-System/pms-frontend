import { cx } from '../../../lib/cx.ts';

export type ControlSize = 'md' | 'sm';

/** Shared look for text-like controls: Input, Select, Textarea, DatePicker, NumberInput. */
export function controlClasses({
  size = 'md',
  invalid = false,
  multiline = false,
  select = false,
  className,
}: {
  size?: ControlSize;
  invalid?: boolean;
  multiline?: boolean;
  /** Selects are always :read-only to the browser, so they skip the read-only look. */
  select?: boolean;
  className?: string;
}) {
  return cx(
    // Text-entry fields use the quiet table surface; dropdowns remain on the white panel surface.
    'block w-full min-w-0 rounded-control border text-content shadow-none transition-colors dark:bg-shell dark:scheme-dark',
    select ? 'bg-panel' : 'bg-table',
    'placeholder:text-subtle focus:outline-2 focus:outline-offset-0 focus:outline-brand-500',
    'disabled:cursor-not-allowed disabled:bg-table disabled:text-muted',
    !select && 'read-only:bg-table',
    invalid ? 'border-danger focus:outline-danger' : 'border-line enabled:hover:border-brand-300',
    multiline
      ? 'px-3 py-2 text-sm leading-6'
      : size === 'md'
        ? 'h-(--control-height-md) px-3 text-sm'
        : 'h-(--control-height-sm) px-2.5 text-xs',
    className,
  );
}
