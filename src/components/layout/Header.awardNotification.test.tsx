import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import { roleProfiles, type AccessProfile } from '../../access/roleProfiles.ts';

const awardReview = {
  id: 99, event: 'general', title: 'Supplier recommendation awaiting CFO award',
  message: 'RFQ-000004 - Evaluation committee: Split committee recommendation',
  related_type: 'requisitions.BidEvaluation', related_id: '1',
  is_read: false, created_at: '2026-12-21T10:00:00Z',
};
vi.mock('../procurement/CatalogueCart.tsx', () => ({ CatalogueCartButton: () => null }));
vi.mock('../../api/client.ts', () => ({ request: () => Promise.resolve({}) }));
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({ records: [awardReview], loading: false, error: '', reload: vi.fn() }),
}));
vi.mock('../../services/notificationSound.ts', () => ({
  prepareNotificationSound: vi.fn(),
  playNotificationSound: vi.fn(),
}));
afterEach(cleanup);

async function openAwardNotification(profile: AccessProfile) {
  const navigate = vi.fn();
  const openChange = vi.fn();
  render(
    <AccessProvider value={{ profile, isDevelopmentPreview: false }}>
      <CurrentSessionContext.Provider value={{ id: 'u', name: 'Fiona Officer', email: '', roles: [profile.label] }}>
        <Header
          data={null}
          navigate={navigate}
          openSidebar={vi.fn()}
          onOpenRequest={vi.fn()}
          onOpenApprovalRequest={vi.fn()}
          onOpenDelivery={vi.fn()}
          onOpenConfigurationChange={openChange}
          onCheckoutCart={vi.fn()}
          navigationDestinations={profile.pages.map((page) => ({ label: page, destination: page }))}
        />
      </CurrentSessionContext.Provider>
    </AccessProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  await userEvent.click(screen.getByRole('button', { name: /Supplier recommendation awaiting CFO award/ }));
  return { navigate, openChange };
}

it('takes the CFO to Supplier awards, where the recommendation is decided', async () => {
  const { navigate } = await openAwardNotification(roleProfiles.cfo);
  expect(navigate).toHaveBeenCalledWith('Supplier awards');
});

it('keeps other roles on Notifications', async () => {
  const { navigate } = await openAwardNotification(roleProfiles.finance);
  expect(navigate).toHaveBeenCalledWith('Notifications');
});
