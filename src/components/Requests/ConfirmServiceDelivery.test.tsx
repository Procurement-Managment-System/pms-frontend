import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmServiceDelivery } from './ConfirmServiceDelivery.tsx';
import { FulfilmentProgressCard } from './FulfilmentProgressCard.tsx';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { ServiceMilestone } from '../../api/requisitions/fulfilment.ts';

const confirmMilestone = vi.hoisted(() => vi.fn());
vi.mock('../../api/requisitions/fulfilment.ts', () => ({
  fulfilmentApi: { confirmMilestone, downloadEvidence: vi.fn() },
}));

const awaiting: ServiceMilestone = {
  id: 7, title: 'Rewiring complete', due_date: '2027-02-05', amount: '11200000',
  status: 'AWAITING_CONFIRMATION', marked_done_at: '2027-02-03', can_confirm: true,
  evidence: [{ id: 1, title: 'Electrical test certificate', file_name: 'certificate.pdf', download_url: '/x' }],
};
const request = {
  id: 142, title: 'Science lab refurbishment', status: 'APPROVED', request_type: 'mixed',
  items: [
    { id: 1, catalogue_item: 4, catalogue_item_name: 'Fume hood', quantity: 4, item_type: 'goods' },
    { id: 2, catalogue_item: null, catalogue_item_name: '', quantity: 3, item_type: 'services' },
  ],
  purchase_order: { id: 9, reference: 'PO-2026-00412', supplier_name: 'LabEquip', total: '12980000', status: 'ISSUED' },
  contract: {
    id: 34, reference: 'CT-2026-00034', status: 'APPROVED', status_display: 'Approved', supplier_name: 'Kampala Facility Works',
    value: '18400000', milestones: [awaiting, { id: 8, title: 'Fume hoods installed', due_date: '2027-02-26', amount: '7200000', status: 'NOT_STARTED' }],
  },
} as unknown as RequisitionRecord;

beforeEach(() => {
  confirmMilestone.mockReset();
  confirmMilestone.mockResolvedValue({ ...awaiting, status: 'CONFIRMED' });
});

it('shows goods and services fulfilment and asks the requester to confirm a milestone', async () => {
  const onReview = vi.fn();
  render(<FulfilmentProgressCard request={request} onReview={onReview} />);
  expect(screen.getByText('Purchase order PO-2026-00412')).toBeVisible();
  expect(screen.getByText('Contract CT-2026-00034')).toBeVisible();
  expect(screen.getByText('0 of 2 milestones')).toBeVisible();
  expect(screen.getByText('Waiting for you: confirm service')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Review & confirm' }));
  expect(onReview).toHaveBeenCalledWith(awaiting);
});

it('shows nothing before the requisition is approved', () => {
  const { container } = render(<FulfilmentProgressCard request={{ ...request, status: 'SUBMITTED' }} onReview={vi.fn()} />);
  expect(container).toBeEmptyDOMElement();
});

it('requires a comment unless the milestone is confirmed, then saves the decision', async () => {
  const onDone = vi.fn();
  render(<ConfirmServiceDelivery request={request} milestone={awaiting} onBack={vi.fn()} onDone={onDone} />);
  expect(screen.getByText('Milestone 1 of 2 · Contract CT-2026-00034 · Kampala Facility Works')).toBeVisible();
  expect(screen.getByRole('button', { name: /certificate.pdf/ })).toBeVisible();

  await userEvent.click(screen.getByRole('radio', { name: /Partly delivered/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Return to supplier' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Say what is missing');
  expect(confirmMilestone).not.toHaveBeenCalled();

  await userEvent.click(screen.getByRole('radio', { name: /Delivered in full/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Confirm delivery' }));
  expect(confirmMilestone).toHaveBeenCalledWith(34, 7, { decision: 'CONFIRMED', comment: '' });
  expect(onDone).toHaveBeenCalledWith('“Rewiring complete” is confirmed. Its invoice can now be paid.');
});
