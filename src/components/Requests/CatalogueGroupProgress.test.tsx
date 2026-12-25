import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { normalizeRequisition } from '../../api/requisitions/requisitions.ts';
import { correctCatalogueGroup } from '../../api/requisitions/catalogueWorkflow.ts';
import { CatalogueGroupProgress } from './CatalogueGroupProgress.tsx';

vi.mock('../../api/requisitions/catalogueWorkflow.ts', () => ({ correctCatalogueGroup: vi.fn() }));

it('corrects only the returned group and leaves the approved group intact', async () => {
  vi.mocked(correctCatalogueGroup).mockResolvedValue({
    revision: 2,
    groups: [],
    review_tasks: [],
    higher_approvals: [],
  });
  const record = normalizeRequisition({
    id: 40,
    routing_mode: 'catalogue',
    items: [
      {
        id: 10,
        catalogue_item: 5,
        item_name: 'Classroom device',
        quantity: 1,
        unit: 'Each',
        item_type: 'goods',
      },
      {
        id: 11,
        catalogue_item: 6,
        item_name: 'Office installation',
        quantity: 1,
        unit: 'Day',
        item_type: 'services',
        notes: 'Install at reception',
      },
    ],
    catalogue_workflow: {
      revision: 1,
      groups: [
        {
          id: 20,
          revision: 1,
          procurement_class: 'academic',
          status: 'APPROVED',
          line_ids: [10],
          approver: 2,
          reason: '',
          reserved_amount: '100',
          fulfilment_request: 41,
          can_correct: false,
          can_decide: false,
        },
        {
          id: 21,
          revision: 1,
          procurement_class: 'non_academic',
          status: 'RETURNED',
          line_ids: [11],
          approver: 3,
          reason: 'Clarify duration',
          reserved_amount: '0',
          fulfilment_request: null,
          can_correct: true,
          can_decide: false,
        },
      ],
      review_tasks: [],
      higher_approvals: [],
    },
  });
  const onChanged = vi.fn();
  render(<CatalogueGroupProgress record={record} onChanged={onChanged} />);
  expect(screen.getByText(/Ready for procurement/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Correct returned items' }));
  fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Resubmit this group' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
  expect(correctCatalogueGroup).toHaveBeenCalledWith(21, 1, [
    expect.objectContaining({ id: 11, quantity: 3, catalogue_item: 6 }),
  ]);
});


it('reports real claimant names and explicitly shows unclaimed work without inventing assignments', () => {
  const record = normalizeRequisition({
    id: 42, routing_mode: 'catalogue', status: 'SUBMITTED',
    catalogue_workflow: {
      revision: 1,
      groups: [
        { id: 20, revision: 1, procurement_class: 'academic', status: 'REVIEW', line_ids: [10], approver: null,
          claimed_by: null, claimed_by_name: null, reason: '', reserved_amount: '0', fulfilment_request: null },
        { id: 21, revision: 1, procurement_class: 'non_academic', status: 'PENDING', line_ids: [11], approver: null,
          claimed_by: 5, claimed_by_name: 'Alex Approver', reason: '', reserved_amount: '0', fulfilment_request: null },
        { id: 22, revision: 1, procurement_class: 'shop_services', status: 'PENDING', line_ids: [12], approver: null,
          claimed_by: null, claimed_by_name: null, reason: '', reserved_amount: '0', fulfilment_request: null },
      ],
      review_tasks: [
        { id: 1, group: 20, revision: 1, status: 'CLAIMED', line_ids: [10], claimed_by: 3, claimed_by_name: 'Jordan Reviewer' },
        { id: 2, group: 20, revision: 1, status: 'OPEN', line_ids: [10], claimed_by: null, claimed_by_name: null },
      ],
      higher_approvals: [{id: 31, revision: 1, level: 5, name: 'Finance', status: 'PENDING', required_approvals: 1, can_decide: false}],
    },
  });
  render(<CatalogueGroupProgress record={record} />);
  expect(screen.getByText('Review claimed by Jordan Reviewer')).toBeInTheDocument();
  expect(screen.getByText('Awaiting reviewer claim')).toBeInTheDocument();
  expect(screen.getByText('Approval claimed by Alex Approver')).toBeInTheDocument();
  expect(screen.getByText('Awaiting approver claim')).toBeInTheDocument();
  expect(screen.getByText('Finance: pending')).toBeInTheDocument();
});
