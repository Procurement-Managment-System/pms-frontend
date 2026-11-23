import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import { Button } from '../../design-system/ui/Button/index.ts';

export type DashboardButtonVariant = 'primary' | 'secondary' | 'quiet';

/** Shared dashboard action button with consistent height, focus, and colour treatment. */
export function DashboardButton({
  variant = 'secondary',
  type = 'button',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: DashboardButtonVariant;
  children: ReactNode;
}) {
  return (
    <Button
      {...props}
      type={type}
      variant={variant === 'quiet' ? 'ghost' : variant === 'secondary' ? 'outline' : 'primary'}
      className={cx('dashboard-button', `dashboard-button--${variant}`, className)}
    >
      {children}
    </Button>
  );
}
