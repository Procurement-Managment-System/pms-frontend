import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';
import { adminConfigurationApi } from '../api/settings/systemSettings.ts';

const records = [
  { id: '1', tab: 'Cost centres', record: { name: 'Laboratory' }, status: 'Pending review', can_review: true },
  { id: '2', tab: 'Cost centres', record: { name: 'Kitchen' }, status: 'Pending review', can_review: true },
  { id: '3', tab: 'Cost centres', record: { name: 'Other holder' }, status: 'Pending review', can_review: false },
  { id: '4', tab: 'Budget lines', record: { name: 'Budget' }, status: 'Pending review', can_review: true },
];
vi.mock('../hooks/useApiCollection.ts', () => ({ useApiCollection: () => ({ records, loading: false, busy: false, error: '', reload: vi.fn(), run: vi.fn() }) }));
vi.mock('../api/settings/systemSettings.ts', () => ({ adminConfigurationApi: { reviewChange: vi.fn().mockImplementation((id: string) => id === '2' ? Promise.reject(new Error('failed')) : Promise.resolve({ status: 'Approved' })) } }));
vi.mock('../api/activity/notifications.ts', () => ({ notifyNotificationsChanged: vi.fn() }));

it('approves only eligible cost centres and reports failures while retaining individual actions', async () => {
  render(<OrganisationApprovalRequests />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve all cost centres (2)' }));
  await waitFor(() => expect(screen.getByText(/Could not approve: Kitchen/)).toBeInTheDocument());
  expect(adminConfigurationApi.reviewChange).toHaveBeenCalledTimes(2);
  expect(adminConfigurationApi.reviewChange).toHaveBeenCalledWith('1', 'approve');
  expect(adminConfigurationApi.reviewChange).toHaveBeenCalledWith('2', 'approve');
  expect(screen.getAllByRole('button', { name: 'Approve' })).toHaveLength(3);
});
