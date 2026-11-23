import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { CurrentSessionContext } from '../../access/CurrentSessionContext.ts';
import { roleProfiles, type AccessProfile } from '../../access/roleProfiles.ts';

vi.mock('../procurement/CatalogueCart.tsx', () => ({
  CatalogueCartButton: ({ onCheckout }: { onCheckout: () => void }) => (
    <button onClick={onCheckout}>Cart</button>
  ),
}));
vi.mock('../../api/client.ts', () => ({ request: () => new Promise(() => {}) }));
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({ records: [], loading: false, error: '', reload: vi.fn() }),
}));
vi.mock('../../services/notificationSound.ts', () => ({
  prepareNotificationSound: vi.fn(),
  playNotificationSound: vi.fn(),
}));
afterEach(cleanup);

function setup(profile: AccessProfile, requesterDashboardSearch = false) {
  const navigate = vi.fn(),
    openSidebar = vi.fn(),
    checkout = vi.fn();
  const view = render(
    <AccessProvider value={{ profile, isDevelopmentPreview: false }}>
      <CurrentSessionContext.Provider
        value={{ id: 'test-user', name: 'Janet Kato', email: '', roles: [profile.label] }}
      >
        <Header
          data={null}
          navigate={navigate}
          openSidebar={openSidebar}
          onOpenRequest={vi.fn()}
          onOpenApprovalRequest={vi.fn()}
          onOpenDelivery={vi.fn()}
          onOpenConfigurationChange={vi.fn()}
          onCheckoutCart={checkout}
          requesterDashboardSearch={requesterDashboardSearch}
          navigationDestinations={profile.pages.map((page) => ({ label: page, destination: page }))}
        />
      </CurrentSessionContext.Provider>
    </AccessProvider>,
  );
  return { ...view, navigate, openSidebar, checkout };
}

it.each(Object.values(roleProfiles))(
  '$label uses the same page finder, notifications and visible profile',
  (profile) => {
    setup(profile);
    expect(screen.getByRole('banner')).toHaveClass('reference-topbar');
    expect(screen.getByRole('searchbox', { name: 'Find a page' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open user profile' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open user profile' })).toHaveTextContent('JK');
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeVisible();
    expect(Boolean(screen.queryByRole('button', { name: 'Cart' }))).toBe(
      profile.capabilities.includes('createRequisition'),
    );
  },
);

it('keeps permitted page navigation, profile, notifications, cart and mobile menu actions working', async () => {
  const actions = setup(roleProfiles.finance);
  await userEvent.type(screen.getByRole('searchbox'), 'budget availability');
  await userEvent.click(screen.getByRole('button', { name: 'Budget availability' }));
  expect(actions.navigate).toHaveBeenCalledWith('Budget availability');
  await userEvent.click(screen.getByRole('button', { name: 'Open user profile' }));
  expect(screen.getByText('Janet Kato')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'View profile' }));
  expect(actions.navigate).toHaveBeenCalledWith('Personal settings');
  await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByRole('region', { name: 'Notifications' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Cart' }));
  expect(actions.checkout).toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
  expect(actions.openSidebar).toHaveBeenCalled();
});

it('retains live requester search in the dashboard header host', () => {
  const { container } = setup(roleProfiles['general-user'], true);
  expect(container.querySelector('#requester-header-search')).toBeInTheDocument();
  expect(screen.queryByRole('searchbox', { name: 'Find a page' })).not.toBeInTheDocument();
});

it('keeps settings and disallowed destinations out of restricted user controls', async () => {
  setup(roleProfiles['store-manager']);
  await userEvent.click(screen.getByRole('button', { name: 'Open user profile' }));
  expect(screen.queryByRole('button', { name: 'View profile' })).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole('searchbox'), 'users');
  expect(screen.getByRole('status')).toHaveTextContent('No matching pages.');
});
