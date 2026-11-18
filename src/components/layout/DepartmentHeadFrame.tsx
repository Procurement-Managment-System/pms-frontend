import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import { DepartmentHeadHeader, type DepartmentHeadHeaderProps } from './DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from './DepartmentHeadSidebar.tsx';
import { useDepartmentHeadNavigation } from './departmentHeadNavigation.ts';

/**
 * - `page`: the usual Department Head page (sidebar, then a column with the top bar and content).
 * - `full-height`: the page fills the window and only the content scrolls (Profile, Help & Support).
 * - `app`: the standard app frame (My Drafts).
 */
export type DepartmentHeadFrameLayout = 'page' | 'full-height' | 'app';

const FRAME: Record<DepartmentHeadFrameLayout, { root: string; content: string }> = {
  page: { root: 'purchase-screen department-head-screen', content: 'purchase-content' },
  'full-height': {
    root: 'department-head-screen grid h-screen min-h-0 w-full grid-cols-[200px_minmax(0,1fr)] overflow-hidden bg-surface font-sans text-content max-[760px]:grid-cols-1',
    content: 'grid h-full min-h-0 min-w-0 grid-rows-[56px_minmax(0,1fr)] overflow-hidden',
  },
  app: {
    root: 'app app-shell operations-shell grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)]',
    content: 'purchase-content',
  },
};

interface DepartmentHeadFrameProps {
  dark: boolean;
  toggleTheme: () => void;
  /** The sidebar item to highlight. Clicking it again does nothing, unless `onReselect` is set. */
  activePage: DepartmentHeadNavPage;
  /** Detail pages: clicking the highlighted item goes back to its list. */
  onReselect?: () => void;
  activeRequestItem?: 'create' | 'categorization' | 'my-requests' | 'drafts';
  approvalCount?: number;
  hidePurchaseRequests?: boolean;
  /** Replaces the workspace's sidebar navigation, for pages that need their own. */
  onNavigate?: (page: DepartmentHeadNavPage) => void;
  /** Top bar settings. The frame supplies the menu button, and the settings button opens Profile by default. */
  header?: Omit<DepartmentHeadHeaderProps, 'onOpenMenu'>;
  layout?: DepartmentHeadFrameLayout;
  /** Extra classes on the outer element, usually a page name such as `dh-budget-page`. */
  className?: string;
  contentClassName?: string;
  mainClassName?: string;
  /**
   * Also add the `dark` class in dark mode, which Tailwind `dark:` styles need.
   * Only some pages set it today; PR 3d-3a makes it the default in its last step.
   */
  darkClass?: boolean;
  children: ReactNode;
}

/** The Department Head page frame: sidebar, top bar and the page's content. */
export function DepartmentHeadFrame({
  dark,
  toggleTheme,
  activePage,
  onReselect,
  activeRequestItem,
  approvalCount,
  hidePurchaseRequests,
  onNavigate,
  header,
  layout = 'page',
  className,
  contentClassName,
  mainClassName,
  darkClass = false,
  children,
}: DepartmentHeadFrameProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const workspaceNavigate = useDepartmentHeadNavigation();
  const theme =
    layout === 'app' ? (dark ? 'dark' : 'light') : dark ? cx('theme-dark', darkClass && 'dark') : 'theme-light';
  function navigate(page: DepartmentHeadNavPage) {
    setMenuOpen(false);
    if (onNavigate) onNavigate(page);
    else if (page === activePage) onReselect?.();
    else workspaceNavigate?.(page);
  }
  return (
    <div className={cx(FRAME[layout].root, className, theme)}>
      <DepartmentHeadSidebar
        activePage={activePage}
        activeRequestItem={activeRequestItem}
        approvalCount={approvalCount}
        hidePurchaseRequests={hidePurchaseRequests}
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={menuOpen}
        onCloseMobile={() => setMenuOpen(false)}
        onNavigate={navigate}
      />
      <div className={cx(FRAME[layout].content, contentClassName)}>
        <DepartmentHeadHeader
          onOpenProfile={() => navigate('profile')}
          {...header}
          onOpenMenu={() => setMenuOpen((open) => !open)}
        />
        <main className={mainClassName}>{children}</main>
      </div>
    </div>
  );
}
