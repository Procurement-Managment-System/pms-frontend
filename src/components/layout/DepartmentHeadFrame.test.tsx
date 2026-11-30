import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DepartmentHeadFrame } from './DepartmentHeadFrame.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { roleProfiles } from '../../access/roleProfiles.ts';
import {
  DepartmentHeadNavigationContext,
  DepartmentHeadTopBarContext,
} from './departmentHeadNavigation.ts';

// The shared top bar's cart, profile and notifications talk to the backend; not under test here.
vi.mock('../procurement/CatalogueCart.tsx', () => ({ CatalogueCartButton: () => null }));
vi.mock('../../api/client.ts', () => ({ request: () => new Promise(() => {}) }));
vi.mock('../../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({ records: [], loading: false, error: null, reload: () => {} }),
}));
vi.mock('../../services/notificationSound.ts', () => ({
  prepareNotificationSound: () => {},
  playNotificationSound: () => {},
}));

// jsdom has no matchMedia; the sidebar asks it whether the window is narrow.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;

function renderFrame(props: Partial<Parameters<typeof DepartmentHeadFrame>[0]> = {}) {
  const navigate = vi.fn();
  const topBar = {
    openPage: vi.fn(),
    openRequest: vi.fn(),
    openApprovalRequest: vi.fn(),
    checkoutCart: vi.fn(),
  };
  render(
    <AccessProvider
      value={{ profile: roleProfiles['department-head'], isDevelopmentPreview: false }}
    >
      <DepartmentHeadTopBarContext.Provider value={topBar}>
        <DepartmentHeadNavigationContext.Provider value={navigate}>
          <DepartmentHeadFrame dark={false} toggleTheme={() => {}} activePage="budgets" {...props}>
            <h1>Page content</h1>
          </DepartmentHeadFrame>
        </DepartmentHeadNavigationContext.Provider>
      </DepartmentHeadTopBarContext.Provider>
    </AccessProvider>,
  );
  return Object.assign(navigate, { topBar });
}

const sidebarItem = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}$`) });

describe('DepartmentHeadFrame', () => {
  it('draws the sidebar, top bar and page content', () => {
    renderFrame();
    expect(document.querySelector('.department-head-app-shell')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Workspace navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Page content' }),
    );
  });

  it('opens other sidebar items through the workspace and ignores the current one', async () => {
    const navigate = renderFrame();
    await userEvent.click(sidebarItem('Reports & activity'));
    await userEvent.click(sidebarItem('Reports'));
    expect(navigate).toHaveBeenCalledWith('reports');
    navigate.mockClear();
    await userEvent.click(sidebarItem('Finance'));
    await userEvent.click(sidebarItem('Budgets'));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('calls onReselect when the current item is clicked on a detail page', async () => {
    const onReselect = vi.fn();
    const navigate = renderFrame({ onReselect });
    await userEvent.click(sidebarItem('Budgets'));
    expect(onReselect).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('lets a page replace the sidebar navigation', async () => {
    const onNavigate = vi.fn();
    const navigate = renderFrame({ onNavigate });
    await userEvent.click(sidebarItem('Budgets'));
    expect(onNavigate).toHaveBeenCalledWith('budgets');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('uses the shared page finder and profile controls', async () => {
    const { topBar } = renderFrame();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find a page' }), 'drafts');
    await userEvent.click(screen.getByRole('button', { name: 'My Drafts' }));
    expect(topBar.openPage).toHaveBeenCalledWith('My Drafts');
    await userEvent.click(screen.getByRole('button', { name: 'Open user profile' }));
    await userEvent.click(screen.getByRole('button', { name: 'View profile' }));
    expect(topBar.openPage).toHaveBeenCalledWith('Personal settings');
  });

  it('opens and closes the menu on small screens', async () => {
    renderFrame();
    const sidebar = document.getElementById('workspace-sidebar');
    expect(sidebar).toHaveAttribute('data-mobile-open', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    expect(sidebar).toHaveAttribute('data-mobile-open', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    expect(sidebar).toHaveAttribute('data-mobile-open', 'false');
  });
});
