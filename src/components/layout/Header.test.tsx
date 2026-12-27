import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Header } from './Header.tsx';
import { CreateRequestContext } from './CreateRequestContext.ts';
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

function setup(
  profile: AccessProfile,
  requesterDashboardSearch = false,
  createRequest?: () => void,
  photo?: string,
) {
  const navigate = vi.fn(),
    openSidebar = vi.fn(),
    checkout = vi.fn();
  const view = render(
    <AccessProvider value={{ profile, isDevelopmentPreview: false }}>
      <CreateRequestContext.Provider value={createRequest ?? null}>
        <CurrentSessionContext.Provider
          value={{ id: 'test-user', name: 'Janet Kato', email: 'janet@example.test', roles: [profile.label], photo_url: photo }}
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
            navigationDestinations={profile.pages.map((page) => ({
              label: page,
              destination: page,
            }))}
          />
        </CurrentSessionContext.Provider>
      </CreateRequestContext.Provider>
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
    if (profile.pages.includes('Notifications')) {
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeVisible();
    } else {
      expect(screen.queryByRole('button', { name: 'Notifications' })).not.toBeInTheDocument();
    }
    expect(Boolean(screen.queryByRole('button', { name: 'Cart' }))).toBe(
      profile.capabilities.includes('createRequisition'),
    );
    expect(Boolean(screen.queryByRole('button', { name: 'Create new request' }))).toBe(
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
  expect(screen.getByText('janet@example.test')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'View profile' })).not.toBeInTheDocument();
  expect(screen.getByText('Contact your administrator to update account details.')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Close profile' }));
  await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByRole('region', { name: 'Notifications' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Cart' }));
  expect(actions.checkout).toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
  expect(actions.openSidebar).toHaveBeenCalled();
});

it('lets System Admin open notifications', async () => {
  setup(roleProfiles['system-admin']);
  await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByRole('region', { name: 'Notifications' })).toBeVisible();
});

it('offers one create shortcut with hover and keyboard help and keeps the existing destination', async () => {
  const actions = setup(roleProfiles['general-user']);
  const shortcut = screen.getByRole('button', { name: 'Create new request' });
  expect(shortcut).not.toHaveTextContent('New Request');
  await userEvent.hover(shortcut);
  expect(screen.getByRole('tooltip')).toHaveTextContent('Create new request');
  await userEvent.click(shortcut);
  expect(actions.navigate).toHaveBeenCalledWith('Create Requisition');
  await userEvent.unhover(shortcut);
  shortcut.blur();
  shortcut.focus();
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Create new request');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('lets a Reviewer create requests from the header', async () => {
  const create = vi.fn();
  setup(roleProfiles.reviewer, false, create);
  await userEvent.click(screen.getByRole('button', { name: 'Create new request' }));
  expect(create).toHaveBeenCalledTimes(1);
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

it('uses the current authenticated account photo for Store Manager and initials when absent', async () => {
  const photo = 'https://lh3.googleusercontent.com/a/current-account';
  const view = setup(roleProfiles['store-manager'], false, undefined, photo);
  const trigger = screen.getByRole('button', { name: 'Open user profile' });
  expect(trigger.querySelector('img')).toHaveAttribute('src', photo);
  await userEvent.click(trigger);
  expect(screen.getAllByRole('img', { name: 'Janet Kato' })).toHaveLength(2);
  view.unmount();
  setup(roleProfiles['store-manager'], false, undefined, '');
  const emptyTrigger = screen.getByRole('button', { name: 'Open user profile' });
  expect(emptyTrigger).toHaveTextContent('JK');
  expect(emptyTrigger.querySelector('img')).toBeNull();
});


it('does not use stored or demo pictures when the authenticated session has no verified photo', async () => {
  setup(roleProfiles['system-admin']);
  const trigger = screen.getByRole('button', { name: 'Open user profile' });
  expect(trigger).toHaveTextContent('JK');
  await userEvent.click(trigger);
  expect(screen.queryByRole('img', { name: 'Janet Kato' })).not.toBeInTheDocument();
  expect(screen.getAllByText('JK')).toHaveLength(2);
});
