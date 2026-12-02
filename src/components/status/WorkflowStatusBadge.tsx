import type { ReactNode } from 'react';
import { Badge } from '../../design-system/ui/index.ts';
import type { StatusTone } from '../../lib/status/index.ts';

type WorkflowStatus =
  | 'Within Budget' | 'Near Limit' | 'Over Budget' | 'Pending' | 'In Review'
  | 'Verified' | 'Approved' | 'Rejected' | 'Returned' | 'Draft' | 'Escalated to CFO'
  | 'Active' | 'Inactive' | 'Complete' | 'On Hold' | 'Paid' | 'Recorded' | string;

/** Review workspaces pass display labels, so the tone is read from the words. */
function statusTone(status: WorkflowStatus): StatusTone {
  const normalized = status.trim().toLowerCase();
  if (normalized.includes('pending')) return 'warning';
  if (normalized.includes('approved') || normalized.includes('verified') || normalized.includes('complete')) return 'success';
  if (normalized.includes('rejected') || normalized.includes('returned') || normalized.includes('failed')) return 'danger';
  if (normalized.includes('review') || normalized.includes('progress')) return 'info';
  if (['within budget', 'verified', 'approved', 'complete', 'completed', 'active', 'paid', 'recorded', 'validated', 'reserved', 'success', 'successful'].includes(normalized)) return 'success';
  if (['near limit', 'pending', 'on hold', 'awaiting verification', 'awaiting review', 'flagged', 'warning', 'exception', 'urgent', 'overdue'].includes(normalized)) return 'warning';
  if (['in review', 'in progress', 'under review'].includes(normalized)) return 'info';
  if (['over budget', 'rejected', 'returned', 'returned for clarification', 'failed', 'failure', 'error'].includes(normalized)) return 'danger';
  if (normalized === 'draft') return 'neutral';
  if (['saved', 'unread'].includes(normalized)) return 'info';
  if (normalized === 'read') return 'neutral';
  if (normalized === 'escalated to cfo') return 'info';
  return 'neutral';
}

export function WorkflowStatusBadge({ status, children, className = '' }: {
  status: WorkflowStatus;
  children?: ReactNode;
  className?: string;
}) {
  const label = children ?? status;
  return <Badge tone={statusTone(status)} dot className={['role-status-pill', className].filter(Boolean).join(' ')}>{label}</Badge>;
}
