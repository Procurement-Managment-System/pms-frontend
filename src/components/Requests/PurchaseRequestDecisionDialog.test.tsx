import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { PurchaseRequestDecisionDialog } from './PurchaseRequestDecisionDialog.tsx';

const record = {
  id: 7, title: 'Desk repairs', department_name: 'Facilities', requester_name: 'Anitah',
  status_display: 'Pending approval', required_date: '2026-12-12', estimated_total: '120000', items: [],
} as unknown as RequisitionRecord;

it('sends a request back only with a comment of at least 10 characters', async () => {
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(<PurchaseRequestDecisionDialog decision="return" record={record} onClose={onClose} onConfirm={onConfirm} />);
  const dialog = screen.getByRole('alertdialog', { name: 'Send Back for Changes' });
  const send = within(dialog).getByRole('button', { name: 'Send back for changes' });
  expect(within(dialog).getByText('Desk repairs')).toBeVisible();
  expect(send).toBeDisabled();
  await userEvent.type(within(dialog).getByLabelText(/Comments/), 'Too short');
  expect(send).toBeDisabled();
  await userEvent.type(within(dialog).getByLabelText(/Comments/), ', add a quote');
  await userEvent.click(send);
  expect(onConfirm).toHaveBeenCalledWith('Too short, add a quote');
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});

it('keeps the approval dialog open and shows the error when saving fails', async () => {
  const onConfirm = vi.fn().mockRejectedValue(new Error('Refresh the request and try again.'));
  const onClose = vi.fn();
  render(<PurchaseRequestDecisionDialog decision="approve" record={record} onClose={onClose} onConfirm={onConfirm} />);
  const dialog = screen.getByRole('alertdialog', { name: 'Approve Requisition' });
  await userEvent.type(within(dialog).getByRole('textbox'), 'Within plan');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
  expect(onConfirm).toHaveBeenCalledWith('Within plan');
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Refresh the request and try again.');
  expect(onClose).not.toHaveBeenCalled();
});
