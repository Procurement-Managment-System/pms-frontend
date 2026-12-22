import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { CatalogueDecisionQueue } from './CatalogueDecisionQueue.tsx';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';

const workflow = { revision: 1, groups: [], review_tasks: [], higher_approvals: [] };
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records: [
      { id: 1, title: 'Fridge', requester: 3, status: 'SUBMITTED', ...workflow },
      { id: 2, title: 'My own request', requester: 6, status: 'SUBMITTED', ...workflow },
    ],
    loading: false, error: '', reload: vi.fn(),
  }),
}));

vi.mock('../../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: {
    getVisible: vi.fn().mockResolvedValue({
      id: 1, title: 'Fridge', requester_name: 'General User', campus: 'Greenhill International',
      required_date: '2026-12-31', justification: 'Kitchen', attachments: [],
      items: [{ id: 5, item_name: 'Accounts Printer Cartridges', catalogue_item_name: 'Accounts Printer Cartridges', quantity: 2, unit: 'Each', unit_price: '45000.00', notes: 'Black' }],
      catalogue_workflow: { revision: 1, groups: [{ id: 1, status: 'PENDING', procurement_class: 'non_academic', can_decide: false }], review_tasks: [], higher_approvals: [] },
    }),
  },
}));

const asReviewer = (ui: React.ReactNode) => render(
  <CurrentSessionContext.Provider value={{ id: '6', email: '', name: 'Reviewer User', roles: ['Reviewer'] }}>{ui}</CurrentSessionContext.Provider>,
);

it("lists other people's requests a reviewer can only follow", () => {
  asReviewer(<CatalogueDecisionQueue showFollowing />);
  expect(screen.getByRole('region', { name: 'Catalogue requests you can follow' })).toBeVisible();
  expect(screen.getByText('REQ-0001 · Fridge')).toBeVisible();
  expect(screen.getByRole('button', { name: 'View REQ-0001' })).toBeVisible();
  expect(screen.queryByText(/My own request/)).not.toBeInTheDocument();
});

it('stays hidden without showFollowing when nothing waits for a decision', () => {
  const { container } = asReviewer(<CatalogueDecisionQueue />);
  expect(container).toBeEmptyDOMElement();
});

it('shows the items and where the request is when the reviewer only follows it', async () => {
  asReviewer(<CatalogueDecisionQueue showFollowing />);
  await userEvent.click(screen.getByRole('button', { name: 'View REQ-0001' }));
  const items = await screen.findByRole('region', { name: 'Items' });
  expect(within(items).getByText('Accounts Printer Cartridges')).toBeVisible();
  expect(within(items).getByText('Black')).toBeVisible();
  expect(within(items).getByText(/45,000.*each.*90,000/)).toBeVisible();
  expect(within(items).getByText(/Total:.*90,000/)).toBeVisible();
  expect(screen.getByText(/Waiting for the school or shop approver\. You have nothing to decide/)).toBeVisible();
});
