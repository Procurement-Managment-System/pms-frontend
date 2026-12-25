import type { ReactNode } from 'react';
import { InlineAlert, type InlineAlertTone } from '../../design-system/index.ts';
import './finance-semantic.css';

export function FinanceAlert({
  tone = 'info',
  children,
  className,
  role,
}: {
  tone?: InlineAlertTone;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}) {
  return (
    <InlineAlert tone={tone} className={className} role={role}>
      {children}
    </InlineAlert>
  );
}
