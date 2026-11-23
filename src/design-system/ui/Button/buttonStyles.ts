import { cx } from '../../../lib/cx.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'md' | 'sm';

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold ' +
  'transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand-500 text-white enabled:hover:bg-brand-600 enabled:active:bg-brand-700',
  secondary:
    'bg-brand-50 text-brand-700 enabled:hover:bg-brand-100 enabled:active:bg-brand-200 ' +
    'dark:bg-brand-900 dark:text-brand-200 dark:enabled:hover:bg-brand-800',
  outline: 'border border-line bg-panel text-content enabled:hover:bg-table',
  danger: 'bg-danger text-white enabled:hover:bg-danger-hover',
  ghost: 'bg-transparent text-content enabled:hover:bg-table',
};

const sizes: Record<ButtonSize, string> = {
  md: 'h-(--control-height-md) px-4 text-sm',
  sm: 'h-(--control-height-sm) px-3 text-xs',
};

const squareSizes: Record<ButtonSize, string> = {
  md: 'size-(--control-height-md) text-base',
  sm: 'size-(--control-height-sm) text-sm',
};

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  square = false,
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  square?: boolean;
  fullWidth?: boolean;
  className?: string;
}) {
  return cx(
    base,
    variants[variant],
    square ? squareSizes[size] : sizes[size],
    fullWidth && 'w-full',
    className,
  );
}
