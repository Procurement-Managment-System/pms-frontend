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
