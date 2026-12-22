import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CatalogueDecisionQueue } from './CatalogueDecisionQueue.tsx';

vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records: [{
      id: 1, title: 'Fridge', requester: 3, status: 'SUBMITTED', revision: 1,
      groups: [{ id: 1, revision: 1, procurement_class: 'non_academic', status: 'PENDING', can_decide: true, line_ids: [5], reserved_amount: '0' }],
      review_tasks: [], higher_approvals: [],
    }],
    loading: false, error: '', reload: vi.fn(),
  }),
}));

it('lists requisitions waiting for the approver under Pending requisition approvals', () => {
  render(<CatalogueDecisionQueue />);
  const section = screen.getByRole('region', { name: 'Pending requisition approvals' });
  expect(within(section).getByRole('heading', { name: /Pending requisition approvals\s*1/ })).toBeVisible();
  expect(within(section).getByText('REQ-0001 · Fridge')).toBeVisible();
  expect(within(section).getByRole('button', { name: 'Open REQ-0001' })).toBeVisible();
});
