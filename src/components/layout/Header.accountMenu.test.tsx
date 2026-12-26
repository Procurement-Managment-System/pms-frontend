import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { SessionWorkspaceContext } from '../../access/CurrentSessionContext.ts';
import { roleProfiles, type AccessProfile } from '../../access/roleProfiles.ts';
import { logout } from '../../services/logout.ts';
import { CatalogueCartProvider } from '../procurement/CatalogueCart.tsx';
import { Header } from './Header.tsx';

vi.mock('../../services/logout.ts', () => ({ logout: vi.fn(async () => undefined) }));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function openMenu(profile: AccessProfile, profiles: AccessProfile[] = [profile]) {
  const navigate = vi.fn();
  const toggleTheme = vi.fn();
  render(
    <AccessProvider value={{ profile, isDevelopmentPreview: false }}>
      <SessionWorkspaceContext.Provider value={{ profiles, select: vi.fn() }}>
        <CatalogueCartProvider owner="test">
          <Header
            data={null}
            navigate={navigate}
            openSidebar={vi.fn()}
            onOpenRequest={vi.fn()}
            onOpenApprovalRequest={vi.fn()}
            onOpenDelivery={vi.fn()}
            onOpenConfigurationChange={vi.fn()}
            dark={false}
            toggleTheme={toggleTheme}
          />
        </CatalogueCartProvider>
      </SessionWorkspaceContext.Provider>
    </AccessProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Open user profile' }));
  return { navigate, toggleTheme };
}

it('offers the theme and log out actions without account editing', async () => {
  const { toggleTheme } = await openMenu(roleProfiles['system-admin']);
  expect(screen.getByText(roleProfiles['system-admin'].label)).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }));
  expect(toggleTheme).toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
  expect(logout).toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'View profile' })).not.toBeInTheDocument();
  expect(screen.getByText('Contact your administrator to update account details.')).toBeVisible();
});

it('shows the workspace picker when the account has several workspaces', async () => {
  await openMenu(roleProfiles['system-admin'], [roleProfiles['system-admin'], roleProfiles.cfo]);
  expect(screen.getByLabelText('Workspace')).toBeVisible();
});

it.each(['supplier', 'store-manager'] as const)(
  'keeps personal settings out of the %s profile menu',
  async (role) => {
    await openMenu(roleProfiles[role]);
    expect(screen.queryByRole('button', { name: 'View profile' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeVisible();
  },
);

it('reports a failed log out in the menu', async () => {
  vi.mocked(logout).mockRejectedValueOnce(new Error('Sign out failed.'));
  await openMenu(roleProfiles['system-admin']);
  await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sign out failed.');
});

it('closes the profile popover on an outside click or Escape while keeping inside actions accessible', async () => {
  const { toggleTheme } = await openMenu(roleProfiles['system-admin']);
  const trigger = screen.getByRole('button', { name: 'Open user profile' });
  await userEvent.click(screen.getByRole('button', { name: 'Dark mode' }));
  expect(toggleTheme).toHaveBeenCalledOnce();
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await userEvent.click(document.body);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(trigger);
  await userEvent.keyboard('{Escape}');
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveFocus();
});
