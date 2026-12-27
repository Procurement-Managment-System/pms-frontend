import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ReviewerFrame } from './ReviewerFrame.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { roleProfiles } from '../../access/roleProfiles.ts';
import {
  ReviewerNavigationContext,
  ReviewerTopBarContext,
} from './reviewerNavigation.ts';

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

function renderFrame(props: Partial<Parameters<typeof ReviewerFrame>[0]> = {}) {
  const navigate = vi.fn();
  const topBar = {
    openPage: vi.fn(),
    openRequest: vi.fn(),
    openApprovalRequest: vi.fn(),
    checkoutCart: vi.fn(),
  };
  render(
    <AccessProvider
      value={{ profile: roleProfiles.reviewer, isDevelopmentPreview: false }}
    >
      <ReviewerTopBarContext.Provider value={topBar}>
        <ReviewerNavigationContext.Provider value={navigate}>
          <ReviewerFrame dark={false} toggleTheme={() => {}} activePage="budgets" {...props}>
            <h1>Page content</h1>
          </ReviewerFrame>
        </ReviewerNavigationContext.Provider>
      </ReviewerTopBarContext.Provider>
    </AccessProvider>,
  );
  return Object.assign(navigate, { topBar });
}

const sidebarItem = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}$`) });

describe('ReviewerFrame', () => {
  it('draws the sidebar, top bar and page content', () => {
    renderFrame();
    expect(document.querySelector('.reviewer-app-shell')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Workspace navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Page content' }),
    );
  });

  it('routes visible Reviewer sidebar items through the workspace', async () => {
    const navigate = renderFrame();
    await userEvent.click(sidebarItem('Approvals'));
    expect(navigate).toHaveBeenCalledWith('approvals');
    navigate.mockClear();
    await userEvent.click(sidebarItem('Overview'));
    expect(navigate).toHaveBeenCalledWith('overview');
  });

  it('calls onReselect when the current item is clicked on a detail page', async () => {
    const onReselect = vi.fn();
    const navigate = renderFrame({ activePage: 'approvals', onReselect });
    await userEvent.click(sidebarItem('Approvals'));
    expect(onReselect).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('lets a page replace the sidebar navigation', async () => {
    const onNavigate = vi.fn();
    const navigate = renderFrame({ activePage: 'approvals', onNavigate });
    await userEvent.click(sidebarItem('Approvals'));
    expect(onNavigate).toHaveBeenCalledWith('approvals');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('uses the shared page finder and profile controls', async () => {
    const { topBar } = renderFrame();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Find a page' }), 'purchase');
    await userEvent.click(screen.getByRole('button', { name: 'Purchase Requests' }));
    expect(topBar.openPage).toHaveBeenCalledWith('Purchase Requests');
    await userEvent.click(screen.getByRole('button', { name: 'Open user profile' }));
    expect(screen.queryByRole('button', { name: 'View profile' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeVisible();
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
