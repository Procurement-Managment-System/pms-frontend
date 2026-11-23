import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client.ts';
import { FinanceDecisionDialog } from './FinanceDecisionDialog.tsx';

it('requires a rejection reason and displays server errors beside it', async () => {
  const confirm = vi.fn().mockRejectedValue(new ApiError('Invalid reason.', 400, {
    reason: ['Please give more detail.'],
  }));
  render(<FinanceDecisionDialog decision="reject" onClose={vi.fn()} onConfirm={confirm} />);
  const submit = screen.getByRole('button', { name: 'Reject request' });
  expect(submit).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Reason'), 'Duplicate');
  await userEvent.click(submit);
  expect(confirm).toHaveBeenCalledWith('Duplicate');
  expect(await screen.findByRole('alert')).toHaveTextContent('Please give more detail.');
});

it('does not approve until the user confirms', async () => {
  const confirm = vi.fn().mockResolvedValue(undefined);
  render(<FinanceDecisionDialog decision="approve" onClose={vi.fn()} onConfirm={confirm} />);
  expect(confirm).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Approve request' }));
  expect(confirm).toHaveBeenCalledOnce();
});

it('enforces a configured minimum and keeps the conflict visible', async () => {
  const confirm = vi.fn().mockRejectedValue(new ApiError('Refresh the request and try again.', 409));
  render(<FinanceDecisionDialog
    decision="return"
    reasonOptions={{ label: 'Return reason', minLength: 10, maxLength: 1000, description: 'Explain what needs to change.' }}
    onClose={vi.fn()}
    onConfirm={confirm}
  />);
  const reason = screen.getByLabelText('Return reason');
  const submit = screen.getByRole('button', { name: 'Send back for changes' });
  await userEvent.type(reason, 'Fix');
  expect(submit).toBeDisabled();
  await userEvent.type(reason, ' the quantity');
  await userEvent.click(submit);
  expect(confirm).toHaveBeenCalledWith('Fix the quantity');
  expect(await screen.findByRole('alert')).toHaveTextContent('Refresh the request and try again.');
});
