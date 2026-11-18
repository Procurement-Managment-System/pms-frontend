import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DepartmentHeadFrame } from './DepartmentHeadFrame.tsx';
import { DepartmentHeadNavigationContext } from './departmentHeadNavigation.ts';

// The top bar's cart and notifications talk to the backend; they are not under test here.
vi.mock('../procurement/CatalogueCart.tsx', () => ({ CatalogueCartButton: () => null }));
vi.mock('../department-head/PurchaseRequestsNotifications.tsx', () => ({
  PurchaseRequestsNotifications: () => null,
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
  render(
    <DepartmentHeadNavigationContext.Provider value={navigate}>
      <DepartmentHeadFrame dark={false} toggleTheme={() => {}} activePage="budgets" {...props}>
        <h1>Page content</h1>
      </DepartmentHeadFrame>
    </DepartmentHeadNavigationContext.Provider>,
  );
  return navigate;
}

const sidebarItem = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}$`) });

describe('DepartmentHeadFrame', () => {
  it('draws the sidebar, top bar and page content', () => {
    renderFrame();
    expect(screen.getByRole('navigation', { name: 'Workspace navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open navigation' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Page content' }),
    );
  });

  it('opens other sidebar items through the workspace and ignores the current one', async () => {
    const navigate = renderFrame();
    await userEvent.click(sidebarItem('Reports'));
    expect(navigate).toHaveBeenCalledWith('reports');
    navigate.mockClear();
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

  it('opens Profile from the top bar settings button', async () => {
    const navigate = renderFrame();
    await userEvent.click(screen.getByRole('button', { name: 'Personal settings' }));
    expect(navigate).toHaveBeenCalledWith('profile');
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
