import './finance-semantic.css';
import type { ReactNode } from 'react';

type FinanceStatus =
  | 'Within Budget' | 'Near Limit' | 'Over Budget' | 'Pending' | 'In Review'
  | 'Verified' | 'Approved' | 'Rejected' | 'Returned' | 'Draft' | 'Escalated to CFO'
  | 'Active' | 'Inactive' | 'Complete' | 'On Hold' | 'Paid' | 'Recorded' | string;

function statusTone(status: FinanceStatus) {
  const normalized = status.trim().toLowerCase();
  if (normalized.includes('pending')) return 'warning';
  if (normalized.includes('approved') || normalized.includes('verified') || normalized.includes('complete')) return 'success';
  if (normalized.includes('rejected') || normalized.includes('returned') || normalized.includes('failed')) return 'error';
  if (normalized.includes('review') || normalized.includes('progress')) return 'progress';
  if (['within budget', 'verified', 'approved', 'complete', 'completed', 'active', 'paid', 'recorded', 'validated', 'reserved', 'success', 'successful'].includes(normalized)) return 'success';
  if (['near limit', 'pending', 'on hold', 'awaiting verification', 'awaiting review', 'flagged', 'warning', 'exception', 'urgent', 'overdue'].includes(normalized)) return 'warning';
  if (['in review', 'in progress', 'under review'].includes(normalized)) return 'progress';
  if (['over budget', 'rejected', 'returned', 'returned for clarification', 'failed', 'failure', 'error'].includes(normalized)) return 'error';
  if (normalized === 'draft') return 'draft';
  if (['saved', 'unread'].includes(normalized)) return 'info';
  if (normalized === 'read') return 'neutral';
  if (normalized === 'escalated to cfo') return 'info';
  return 'neutral';
}

export function FinanceStatusBadge({ status, children, className = '' }: {
  status: FinanceStatus;
  children?: ReactNode;
  className?: string;
}) {
  const label = children ?? status;
  return <span className={`finance-status-badge finance-status-badge--${statusTone(status)} ${className}`.trim()}>{label}</span>;
}
