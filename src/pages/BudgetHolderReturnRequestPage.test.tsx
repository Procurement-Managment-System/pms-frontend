import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { BudgetHolderReturnRequestPage } from './BudgetHolderReturnRequestPage.tsx';

const record = {
  id: 42,
  title: 'Desk repairs',
  department_name: 'Facilities',
  requester_name: 'Department Head',
  current_level_name: 'Budget Holder',
  status: 'SUBMITTED',
  items: [],
  can_return: true,
} as unknown as RequisitionRecord;

it('uses the live request and shows a conflict without closing the reason dialog', async () => {
  const submit = vi.fn().mockRejectedValue(new ApiError('Refresh the request and try again.', 409));
  render(<BudgetHolderReturnRequestPage record={record} error="" onBack={vi.fn()} onViewBudget={vi.fn()} onContinue={submit} />);

  expect(screen.getByRole('heading', { name: /desk repairs/i })).toBeVisible();
  expect(screen.getByText('Facilities')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Send back for changes' }));
  const dialog = within(screen.getByRole('alertdialog', { name: 'Send Back for Changes' }));
  await userEvent.type(dialog.getByLabelText(/Comments/), 'Please correct the quantity.');
  await userEvent.click(dialog.getByRole('button', { name: 'Send back for changes' }));
  expect(submit).toHaveBeenCalledWith('return', 'Please correct the quantity.');
  expect(await dialog.findByRole('alert')).toHaveTextContent('Refresh the request and try again.');
});

it('hides the action when the backend denies it', () => {
  render(<BudgetHolderReturnRequestPage record={{ ...record, can_return: false }} error="" onBack={vi.fn()} onViewBudget={vi.fn()} onContinue={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Send back for changes' })).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('cannot be sent back');
});
