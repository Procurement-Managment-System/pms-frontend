import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { DeclineRequisitionDialog } from './DeclineRequisitionDialog.tsx';

const record = {
  id: 42,
  title: 'Lab reagents',
  requester_name: 'Sarah Chen',
  department_name: 'Science',
  status_display: 'Pending Approval',
  estimated_total: '250000',
  required_date: '2026-12-01',
  items: [],
} as unknown as RequisitionRecord;

function renderDialog(props: Partial<Parameters<typeof DeclineRequisitionDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<DeclineRequisitionDialog busy={false} record={record} onConfirm={onConfirm} onCancel={onCancel} {...props} />);
  return { onConfirm, onCancel };
}

describe('DeclineRequisitionDialog', () => {
  it('needs a reason of at least 10 characters before continuing', async () => {
    renderDialog();
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(next).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Reason for declining'), 'Too short');
    expect(next).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Reason for declining'), ' indeed');
    expect(next).toBeEnabled();
  });

  it('asks for confirmation, keeps the reason when going back, and sends it trimmed', async () => {
    const { onConfirm } = renderDialog();
    await userEvent.type(screen.getByLabelText('Reason for declining'), '  Budget is fully committed.  ');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByRole('heading', { name: 'Decline REQ-0042?' })).toBeInTheDocument();
    expect(screen.getByText(/Sarah Chen will be notified/)).toBeInTheDocument();
    expect(screen.getByText('Budget is fully committed.')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('Reason for declining')).toHaveValue('  Budget is fully committed.  ');

    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await userEvent.click(screen.getByRole('button', { name: 'Decline requisition' }));
    expect(onConfirm).toHaveBeenCalledWith('Budget is fully committed.');
  });

  it('disables the buttons while saving and shows errors on the confirm step', async () => {
    const { rerender } = render(<DeclineRequisitionDialog busy={false} record={record} onConfirm={() => {}} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText('Reason for declining'), 'Budget is fully committed.');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    rerender(<DeclineRequisitionDialog busy error="The decision could not be saved." record={record} onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.getByRole('button', { name: 'Declining…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('The decision could not be saved.');
  });

  it('closes without declining', async () => {
    const { onCancel, onConfirm } = renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
