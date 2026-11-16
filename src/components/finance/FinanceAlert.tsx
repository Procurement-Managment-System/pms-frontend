import { LuCircleCheck, LuClock3, LuInfo, LuTriangleAlert } from 'react-icons/lu';
import './finance-semantic.css';
import type { ReactNode } from 'react';

type FinanceAlertTone = 'info' | 'success' | 'error' | 'warning' | 'progress';

const alertIcons = {
  info: LuInfo,
  success: LuCircleCheck,
  error: LuTriangleAlert,
  warning: LuClock3,
  progress: LuClock3,
};

export function FinanceAlert({ tone = 'info', children, className = '', role }: {
  tone?: FinanceAlertTone;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}) {
  const Icon = alertIcons[tone];
  return <div className={`finance-alert finance-alert--${tone} ${className}`.trim()} role={role ?? (tone === 'error' ? 'alert' : 'status')} aria-live={tone === 'error' ? 'assertive' : 'polite'}>
    <Icon size={15} aria-hidden="true" />
    <div className="finance-alert__content">{children}</div>
  </div>;
}
