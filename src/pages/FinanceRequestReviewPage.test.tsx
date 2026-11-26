import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { RequestReviewPage } from './FinanceRequestReviewPage.tsx';

vi.mock('../components/approvals/BudgetHolderApprovalHistory.tsx', () => ({
  BudgetHolderApprovalHistory: () => null,
}));
vi.mock('../components/Requests/useRequisitionAttachmentPreviews.ts', () => ({
  useRequisitionAttachmentPreviews: () => ({ previews: [], downloadAttachment: vi.fn() }),
}));

afterEach(() => vi.restoreAllMocks());

const record = {
  id: 12, title: 'Backup drives', status: 'SUBMITTED', status_display: 'Submitted',
  department_name: 'ICT', requester_name: 'Requester', can_review: true,
  items: [], attachments: [], submitted_at: '2026-11-26T10:00:00Z', estimated_total: '55',
  department_budget: { has_budget: true, allocated: '100', committed: '0', spent: '0',
    available: '100', available_after_request: '45', requires_exception: false,
    exceeds_available: false, item_budget_issue: '' },
} as unknown as RequisitionRecord;

it.each([
  { canApprove: true, needsException: false },
  { canApprove: true, needsException: true },
  { canApprove: false, needsException: true },
])('shows only the relevant approval action when canApprove is $canApprove', async ({ canApprove, needsException }) => {
  const detail = { ...record, can_approve: canApprove, can_return: true, can_reject: true,
    available_actions: canApprove ? ['approve', 'return', 'reject'] : ['return', 'reject'],
    approval_blocked_reason: needsException ? 'Item quantity exceeds the approved budget.' : null,
    department_budget: { ...record.department_budget!, requires_exception: needsException,
      item_budget_issue: needsException ? 'Item quantity exceeds the approved budget.' : '' },
  } as RequisitionRecord;
  vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([detail]);
  vi.spyOn(requisitionsApi, 'getReview').mockResolvedValue(detail);
  render(<RequestReviewPage budgetHolder focusRequestId={12} />);
  await screen.findByRole('dialog', { name: 'Request Details' });
  await screen.findByText('Department available balance');
  expect(Boolean(screen.queryByRole('button', { name: 'Approve' }))).toBe(canApprove);
  expect(Boolean(screen.queryByRole('button', { name: 'Request exception' }))).toBe(needsException && !canApprove);
  if (needsException) expect(screen.getAllByText('Item quantity exceeds the approved budget.')).toHaveLength(1);
});
