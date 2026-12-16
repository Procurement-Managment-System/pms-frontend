import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuBuilding2, LuClipboardList, LuFileText } from 'react-icons/lu';
import { WorkspaceSidebar } from './WorkspaceSidebar.tsx';
import { Sidebar } from './Sidebar.tsx';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function setup(showUserDirectory = true, page = 'Dashboard') {
  const navigate = vi.fn(),
    toggleTheme = vi.fn(),
    onNeedHelp = vi.fn(),
    onCreateRequisition = vi.fn(),
    setSidebar = vi.fn();
  render(
    <WorkspaceSidebar
      role="system-admin"
      referenceNavigation
      showUserDirectory={showUserDirectory}
      page={page}
      dark={false}
      sidebar={false}
      navigate={navigate}
      setSidebar={setSidebar}
      toggleTheme={toggleTheme}
      items={[{ label: 'Organisations', icon: LuBuilding2 }]}
      requestItems={[
        { label: 'Requests', icon: LuClipboardList },
        { label: 'Drafts', icon: LuFileText },
      ]}
      showDashboard
      showCreateRequisition
      onCreateRequisition={onCreateRequisition}
      onNeedHelp={onNeedHelp}
    />,
  );
  return { navigate, toggleTheme, onNeedHelp, onCreateRequisition, setSidebar };
}

it('groups destinations in an accordion and keeps navigation working', async () => {
  const actions = setup();
  expect(screen.getByRole('button', { name: 'Organisations' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'My requests' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(screen.getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  await userEvent.click(screen.getByRole('button', { name: 'My requests' }));
  expect(screen.queryByRole('button', { name: 'Organisations' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'My drafts' }));
  expect(actions.navigate).toHaveBeenCalledWith('My Drafts');
  expect(actions.setSidebar).toHaveBeenCalledWith(false);
  await userEvent.click(screen.getByRole('button', { name: 'Organisation & users' }));
  await userEvent.click(screen.getByRole('button', { name: 'Users & permissions' }));
  expect(actions.navigate).toHaveBeenCalledWith('Users & Permissions');
  await userEvent.click(screen.getByRole('button', { name: 'My requests' }));
  await userEvent.click(screen.getByRole('button', { name: 'New request' }));
  expect(actions.onCreateRequisition).toHaveBeenCalled();
});

it('opens the category containing the current page automatically', () => {
  setup(true, 'My Drafts');
  expect(screen.getByRole('button', { name: 'Organisation & users' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(screen.getByRole('button', { name: 'My drafts' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('button', { name: 'New request' })).toBeVisible();
});

it('leaves account actions to the header, keeps help and hides ungranted user-directory access', async () => {
  const actions = setup(false);
  expect(screen.queryByRole('button', { name: 'Users & permissions' })).not.toBeInTheDocument();
  expect(screen.queryByText('Account & appearance')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Help & support' }));
  expect(actions.onNeedHelp).toHaveBeenCalled();
});

it('keeps every destination usable in the icon rail and restores the expanded group', async () => {
  const actions = setup();
  const sidebar = screen.getByRole('complementary');
  await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
  expect(sidebar).toHaveAttribute('data-collapsed', 'true');
  expect(localStorage.getItem('greenhill.pms.sidebar-collapsed')).toBe('true');
  const drafts = screen.getByRole('button', { name: 'My drafts' });
  expect(drafts).toHaveAttribute('title', 'My drafts');
  await userEvent.click(drafts);
  expect(actions.navigate).toHaveBeenCalledWith('My Drafts');
  await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
  expect(sidebar).toHaveAttribute('data-collapsed', 'false');
  expect(screen.getByRole('button', { name: 'Organisation & users' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(screen.queryByRole('button', { name: 'My drafts' })).not.toBeInTheDocument();
});

it('opens a full mobile drawer without overwriting the desktop collapse preference', async () => {
  localStorage.setItem('greenhill.pms.sidebar-collapsed', 'true');
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const close = vi.fn();
  render(
    <WorkspaceSidebar
      role="general-user"
      page="Dashboard"
      dark={false}
      sidebar
      navigate={vi.fn()}
      setSidebar={close}
      toggleTheme={vi.fn()}
      showDashboard
      showCreateRequisition
      onCreateRequisition={vi.fn()}
      onNeedHelp={vi.fn()}
    />,
  );
  expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'false');
  expect(screen.getByRole('button', { name: 'New request' })).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Close sidebar' }));
  expect(close).toHaveBeenCalledWith(false);
  expect(localStorage.getItem('greenhill.pms.sidebar-collapsed')).toBe('true');
  await userEvent.keyboard('{Escape}');
  expect(close).toHaveBeenCalledTimes(2);
});

it('preserves Reviewer routes and badges through the shared sidebar', async () => {
  const navigate = vi.fn();
  render(
    <Sidebar
      look="operations"
      role="reviewer"
      page="approvals"
      dark={false}
      sidebar={false}
      navigate={navigate}
      setSidebar={vi.fn()}
      toggleTheme={vi.fn()}
      showDashboard={false}
      showCreateRequisition={false}
      onCreateRequisition={vi.fn()}
      onNeedHelp={vi.fn()}
      badges={{ approvals: 7 }}
      items={[
        { label: 'overview', displayLabel: 'Overview', icon: LuBuilding2 },
        { label: 'approvals', displayLabel: 'Approvals', icon: LuClipboardList },
      ]}
      requestItems={[{ label: 'drafts', displayLabel: 'Drafts', icon: LuFileText }]}
    />,
  );
  expect(screen.getByRole('button', { name: 'Approvals 7' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await userEvent.click(screen.getByRole('button', { name: 'My requests' }));
  await userEvent.click(screen.getByRole('button', { name: 'Drafts' }));
  expect(navigate).toHaveBeenCalledWith('drafts');
});

it('places Reviewer contracts under Works and omits order and delivery navigation', () => {
  render(
    <Sidebar
      look="operations"
      role="reviewer"
      page="contracts"
      dark={false}
      sidebar={false}
      navigate={vi.fn()}
      setSidebar={vi.fn()}
      toggleTheme={vi.fn()}
      showDashboard={false}
      showCreateRequisition={false}
      onCreateRequisition={vi.fn()}
      onNeedHelp={vi.fn()}
      items={[
        { label: 'overview', displayLabel: 'Overview', icon: LuBuilding2 },
        { label: 'approvals', displayLabel: 'Approvals', icon: LuClipboardList },
        { label: 'contracts', displayLabel: 'Contracts', icon: LuFileText },
        { label: 'reports', displayLabel: 'Reports', icon: LuFileText },
        { label: 'Purchase Orders', icon: LuFileText },
        { label: 'Delivery Tracking', icon: LuFileText },
      ]}
      requestItems={[{ label: 'drafts', displayLabel: 'Drafts', icon: LuFileText }]}
    />,
  );

  expect(screen.getByRole('button', { name: 'Works' })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('button', { name: 'Contracts' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Orders & delivery' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Purchase Orders' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delivery Tracking' })).not.toBeInTheDocument();
});
