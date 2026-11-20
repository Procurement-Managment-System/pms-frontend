import type { ComponentPropsWithRef, ReactNode } from 'react';
import { buttonClasses, type ButtonSize, type ButtonVariant } from '../Button/index.ts';
import { Spinner } from '../Spinner/index.ts';

export interface IconButtonProps extends Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'aria-label'
> {
  /** The icon to show. Pass a react-icons element. */
  icon: ReactNode;
  /** Required: what the button does, read by screen readers ("Close", "Edit item"). */
  'aria-label': string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

/** A square button that shows only an icon. */
export function IconButton({
  icon,
  variant = 'ghost',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, square: true, className })}
      {...rest}
    >
      {loading ? (
        <Spinner size="sm" label={null} />
      ) : (
        <span aria-hidden="true" className="inline-flex">
          {icon}
        </span>
      )}
    </button>
  );
}
