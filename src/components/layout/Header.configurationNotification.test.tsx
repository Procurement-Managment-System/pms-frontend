import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import { roleProfiles, type AccessProfile } from '../../access/roleProfiles.ts';

const categoryChange = {
  id: 41, event: 'approval_request', title: 'Category approval required',
  message: 'Art and Craft Supplies (Goods) has been sent for your approval.',
  related_type: 'configuration.ConfigurationChange', related_id: '1',
  is_read: false, created_at: '2026-12-21T10:00:00Z',
};
vi.mock('../procurement/CatalogueCart.tsx', () => ({ CatalogueCartButton: () => null }));
vi.mock('../../api/client.ts', () => ({ request: () => Promise.resolve({}) }));
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({ records: [categoryChange], loading: false, error: '', reload: vi.fn() }),
}));
vi.mock('../../services/notificationSound.ts', () => ({
  prepareNotificationSound: vi.fn(),
  playNotificationSound: vi.fn(),
}));
afterEach(cleanup);

async function openCategoryNotification(profile: AccessProfile) {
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
  await userEvent.click(screen.getByRole('button', { name: /Category approval required/ }));
  return { navigate, openChange };
}

it('sends Finance to Catalogue approvals, where it can decide category changes', async () => {
  const { navigate, openChange } = await openCategoryNotification(roleProfiles.finance);
  expect(openChange).not.toHaveBeenCalled();
  expect(navigate).toHaveBeenCalledWith('Catalogue approvals');
});

it('still opens the change itself for roles with Configuration approvals', async () => {
  const { navigate, openChange } = await openCategoryNotification(roleProfiles.cfo);
  expect(openChange).toHaveBeenCalledWith('1');
  expect(navigate).not.toHaveBeenCalledWith('Catalogue approvals');
});
