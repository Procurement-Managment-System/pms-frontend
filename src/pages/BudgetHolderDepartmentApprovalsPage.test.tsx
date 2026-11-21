import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { BudgetHolderDepartmentApprovalsPage } from './BudgetHolderDepartmentApprovalsPage.tsx';
import { adminConfigurationApi } from '../api/settings/systemSettings.ts';

const records = [2, 1].map((number) => ({ id: String(number), tab: 'Schools & departments',
  record: { kind: 'Department', name: `Department ${number}`, code: `DEP-000${number}`, scope: 'School' },
  status: 'Pending review', can_review: true, proposed_by_name: 'Admin', effective: '2026-01-01' }));
vi.mock('../hooks/useApiCollection.ts', () => ({ useApiCollection: () => ({ records, loading: false, busy: false, error: '', reload: vi.fn(), run: vi.fn(), setError: vi.fn() }) }));
vi.mock('../api/settings/systemSettings.ts', () => ({ adminConfigurationApi: { reviewChange: vi.fn().mockResolvedValue({ status: 'Approved' }) } }));
vi.mock('../api/activity/notifications.ts', () => ({ notifyNotificationsChanged: vi.fn() }));

it('orders proposals by code and approves each eligible shown proposal', async () => {
  render(<BudgetHolderDepartmentApprovalsPage />);
  const list = screen.getByRole('region', { name: 'Department proposals' });
  expect(list.textContent?.indexOf('DEP-0001')).toBeLessThan(list.textContent?.indexOf('DEP-0002') ?? -1);
  fireEvent.click(screen.getByRole('button', { name: 'Approve all shown (2)' }));
  await waitFor(() => expect(vi.mocked(adminConfigurationApi.reviewChange)).toHaveBeenCalledTimes(2));
  expect(vi.mocked(adminConfigurationApi.reviewChange)).toHaveBeenNthCalledWith(1, '1', 'approve');
  expect(vi.mocked(adminConfigurationApi.reviewChange)).toHaveBeenNthCalledWith(2, '2', 'approve');
});
