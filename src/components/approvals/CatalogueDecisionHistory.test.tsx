import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CatalogueDecisionHistory } from './CatalogueDecisionHistory.tsx';

vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records: [
      { id: 2, requisition: 1, title: 'Fridge', request_status: 'COMPLETED', decision: 'approved', stage: 'approval',
        detail: '', procurement_class: 'non_academic', reason: '', decided_at: '2026-12-22T08:00:00Z' },
      { id: 1, requisition: 4, title: 'Laptops', request_status: 'RETURNED', decision: 'returned', stage: 'review',
        detail: 'IT Reviewer Category', procurement_class: 'academic', reason: 'Add the specification', decided_at: '2026-12-21T08:00:00Z' },
    ],
    loading: false, error: '', reload: vi.fn(),
  }),
}));

it('lists the signed-in person decisions and filters them', async () => {
  render(<CatalogueDecisionHistory />);
  const section = screen.getByRole('region', { name: 'Your decisions' });
  expect(within(section).getByText('REQ-0001 · Fridge')).toBeVisible();
  expect(within(section).getByText('School/shop approval')).toBeVisible();
  expect(within(section).getByText('Review · IT Reviewer Category')).toBeVisible();
  expect(within(section).getByText('Add the specification')).toBeVisible();
  await userEvent.selectOptions(within(section).getByLabelText('Filter your decisions'), 'approved');
  expect(within(section).getByText('REQ-0001 · Fridge')).toBeVisible();
  expect(within(section).queryByText('REQ-0004 · Laptops')).not.toBeInTheDocument();
});
