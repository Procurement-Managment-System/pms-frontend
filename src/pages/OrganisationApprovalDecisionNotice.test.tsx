import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';

const records = [
  { id: '7', tab: 'Catalogue & categories', record: { name: 'Art and Craft Supplies' }, status: 'Pending review', can_review: true },
];
let result: { status: string } | null = { status: 'Approved' };
vi.mock('../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records, loading: false, busy: false, error: '', reload: vi.fn(),
    run: async (operation: () => Promise<unknown>) => { await operation(); return result; },
  }),
}));
vi.mock('../api/settings/systemSettings.ts', () => ({ adminConfigurationApi: { reviewChange: vi.fn().mockResolvedValue({}) } }));
vi.mock('../api/activity/notifications.ts', () => ({ notifyNotificationsChanged: vi.fn() }));

it('confirms an approval that made the category change live', async () => {
  result = { status: 'Approved' };
  render(<OrganisationApprovalRequests catalogueOnly financeVariant />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText('"Art and Craft Supplies" was approved and is now live.')).toBeVisible();
});

it('says when the approval still waits for other approvers', async () => {
  result = { status: 'Pending review' };
  render(<OrganisationApprovalRequests catalogueOnly financeVariant />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText(/Your approval of "Art and Craft Supplies" is recorded/)).toBeVisible();
});

it('shows no success message when the decision failed', async () => {
  result = null;
  render(<OrganisationApprovalRequests catalogueOnly financeVariant />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  await Promise.resolve();
  expect(screen.queryByText(/approved and is now live/)).not.toBeInTheDocument();
});
