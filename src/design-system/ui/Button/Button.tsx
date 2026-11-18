import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Spinner } from '../Spinner/index.ts';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './buttonStyles.ts';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  /** primary: the one main action on a screen. secondary/outline: other actions. danger: destructive. ghost: low emphasis. */
  variant?: ButtonVariant;
  /** md is 40px (default); sm is 32px for dense areas such as table rows. */
  size?: ButtonSize;
  /** Icon shown before the label. Pass a react-icons element. */
  iconStart?: ReactNode;
  /** Icon shown after the label. */
  iconEnd?: ReactNode;
  /** Shows a spinner, blocks clicks and tells assistive technology the action is in progress. */
  loading?: boolean;
  /** Stretch to the width of the container. */
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  iconStart,
  iconEnd,
  loading = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, fullWidth, className })}
      {...rest}
    >
      {loading ? (
        <Spinner size="sm" label={null} />
      ) : (
        iconStart && (
          <span aria-hidden="true" className="inline-flex">
            {iconStart}
          </span>
        )
      )}
      {children}
      {iconEnd && !loading && (
        <span aria-hidden="true" className="inline-flex">
          {iconEnd}
        </span>
      )}
    </button>
  );
}
