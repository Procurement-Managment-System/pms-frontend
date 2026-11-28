import { fireEvent, render, screen, within } from '@testing-library/react';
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

it('shows an approved request as approved and disables its decision actions', async () => {
  const detail = { ...record, status: 'APPROVED', status_display: 'Approved',
    can_review: false, can_approve: false, can_return: false, can_reject: false,
    available_actions: [], approval_blocked_reason: 'This request is not at your approval stage.',
  } as RequisitionRecord;
  vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([detail]);
  vi.spyOn(requisitionsApi, 'getReview').mockResolvedValue(detail);
  render(<RequestReviewPage budgetHolder focusRequestId={12} />);
  const dialog = await screen.findByRole('dialog', { name: 'Request Details' });
  expect(await within(dialog).findByRole('button', { name: 'Approved' })).toBeDisabled();
  expect(within(dialog).getByRole('button', { name: 'Send back for changes' })).toBeDisabled();
  expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeDisabled();
  expect(within(dialog).queryByText('This request is not at your approval stage.')).not.toBeInTheDocument();
});

it('shows the budget holder decision as approved while another parallel stage is pending', async () => {
  const detail = { ...record, can_review: false, can_approve: false, can_return: false, can_reject: false,
    available_actions: [], approval_blocked_reason: 'This request is not at your approval stage.',
    approval_stages: [{ id: 1, role: 'Budget Holder', state: 'completed' }, { id: 2, role: 'Finance', state: 'current' }],
  } as RequisitionRecord;
  vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([detail]);
  vi.spyOn(requisitionsApi, 'getReview').mockResolvedValue(detail);
  render(<RequestReviewPage budgetHolder focusRequestId={12} />);
  const dialog = await screen.findByRole('dialog', { name: 'Request Details' });
  expect(await within(dialog).findByRole('button', { name: 'Approved' })).toBeDisabled();
  expect(within(dialog).getByText('For Review')).toBeVisible();
});

it('shows Finance history with approved, returned and rejected outcomes', async () => {
  const entries = [
    { ...record, id: 1, title: 'Pending', finance_outcome: 'In Review' },
    { ...record, id: 2, title: 'Approved request', finance_outcome: 'Approved', can_review: false },
    { ...record, id: 3, title: 'Returned request', status: 'RETURNED_FOR_REVISION', finance_outcome: 'Returned', can_review: false },
    { ...record, id: 4, title: 'Rejected request', status: 'REJECTED', finance_outcome: 'Rejected', can_review: false },
  ] as RequisitionRecord[];
  vi.spyOn(requisitionsApi, 'listFinanceHistory').mockResolvedValue(entries);
  vi.spyOn(requisitionsApi, 'getFinanceReview').mockResolvedValue(entries[3]);
  render(<RequestReviewPage />);
  expect(await screen.findByRole('tab', { name: 'Approved (1)' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Returned (1)' })).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Rejected (1)' })).toBeVisible();
  fireEvent.click(screen.getByRole('tab', { name: 'Rejected (1)' }));
  expect(screen.getByText('Rejected request')).toBeVisible();
  expect(screen.queryByText('Pending')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Rejected request'));
  const dialog = await screen.findByRole('dialog', { name: 'Request Details' });
  expect(await within(dialog).findByText('Rejected')).toBeVisible();
});
