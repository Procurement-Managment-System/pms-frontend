import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CatalogueRequisitionsTable } from './CatalogueRequisitionsTable.tsx';

const group = (overrides: object) => ({ id: 1, revision: 1, procurement_class: 'non_academic', status: 'PENDING', line_ids: [],
  approver: null, reason: '', reserved_amount: '0', fulfilment_request: null, can_correct: false,
  can_claim: false, claimed_by: null, claimed_by_name: null, can_decide: false, ...overrides });
const entry = (id: number, title: string, groups: object[]) => ({ id, title, requester: 3, status: 'SUBMITTED',
  requester_name: 'General User', destination: 'Greenhill International', required_date: '2026-12-31', total: '150.00',
  revision: 1, groups, review_tasks: [], higher_approvals: [] });

vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: (path: string) => ({
    records: path.includes('decisions')
      ? [{ id: 9, requisition: 4, title: 'Chairs', request_status: 'COMPLETED', decision: 'approved', stage: 'approval',
           detail: '', procurement_class: 'non_academic', reason: '', decided_at: '2026-12-21T08:00:00Z' }]
      : [
          { ...entry(1, 'Fridge', [group({ can_claim: true })]), is_emergency: true },
          entry(2, 'Laptops', [group({ id: 2, claimed_by: 8, claimed_by_name: 'Other Approver' })]),
          entry(3, 'Paint', [group({ id: 3, status: 'REVIEW' })]),
          entry(4, 'Chairs', [group({ id: 4, status: 'APPROVED' })]),
        ],
    loading: false, error: '', reload: vi.fn(),
  }),
}));

it('shows every requisition in one table with tabs for what waits, what is in review and what was decided', async () => {
  render(<CatalogueRequisitionsTable />);
  const table = screen.getByRole('region', { name: 'Requisitions' });
  // Opens on what is waiting for the signed-in approver, with its claim state.
  expect(within(table).getByRole('radio', { name: 'Waiting for you (1)' })).toHaveAttribute('aria-checked', 'true');
  const fridge = within(table).getByRole('row', { name: /Fridge.*Emergency.*REQ-0001.*Greenhill International.*General User.*Waiting for you · not claimed/ });
  expect(within(fridge).getByRole('button', { name: 'Open REQ-0001' })).toBeVisible();
  expect(within(fridge).getByText('Emergency')).toBeVisible();
  expect(within(table).queryByText('Laptops')).not.toBeInTheDocument();

  await userEvent.click(within(table).getByRole('radio', { name: 'In review (2)' }));
  expect(within(table).getByRole('row', { name: /Laptops.*Claimed by Other Approver/ })).toBeVisible();
  expect(within(table).getByRole('row', { name: /Paint.*In review/ })).toBeVisible();

  await userEvent.click(within(table).getByRole('radio', { name: 'Approved (1)' }));
  expect(within(table).getByRole('row', { name: /Chairs.*You approved/ })).toBeVisible();

  await userEvent.click(within(table).getByRole('radio', { name: 'All (4)' }));
  await userEvent.type(within(table).getByLabelText('Search requisitions'), 'paint');
  expect(within(table).getAllByRole('row')).toHaveLength(2); // header + Paint
});
