import { ReviewerRolePreview } from '../reviewer/ReviewerRolePreview.tsx';
import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx.ts';
import './reviewerFrame.css';
import { ReviewerSidebar, type ReviewerNavPage } from './ReviewerSidebar.tsx';
import { Header } from './Header.tsx';
import { useAccess } from '../../access/useAccess.ts';
import {
  useReviewerNavigation,
  useReviewerTopBar,
  type ReviewerTopBarActions,
} from './reviewerNavigation.ts';

const NO_TOP_BAR_ACTIONS: ReviewerTopBarActions = {
  openPage: () => {},
  openRequest: () => {},
  openApprovalRequest: () => {},
  checkoutCart: () => {},
};

/**
 * - `page`: the usual Reviewer page (sidebar, then a column with the top bar and content).
 * - `full-height`: the page fills the window and only the content scrolls (Profile, Help & Support).
 * - `app`: the standard app frame (My Drafts).
 */
export type ReviewerFrameLayout = 'page' | 'full-height' | 'app';

/** The shared app shell around every Reviewer page, as for the other roles. */
const SHELL =
  'app app-shell operations-shell reviewer-app-shell reference-sidebar-shell reference-topbar-shell grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)]';

/**
 * The column beside the sidebar carries the Reviewer page styles (`outer`), and the
 * element inside it lays out the top bar above the scrolling page (`inner`), as before.
 */
const CONTENT: Record<ReviewerFrameLayout, { outer: string; inner: string }> = {
  page: { outer: 'purchase-screen reviewer-screen', inner: 'purchase-content' },
  'full-height': {
    outer:
      'reviewer-screen h-screen min-h-0 overflow-hidden bg-surface font-sans text-content',
    inner: 'grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden',
  },
  app: { outer: '', inner: 'purchase-content' },
};

interface ReviewerFrameProps {
  dark: boolean;
  toggleTheme: () => void;
  /** The sidebar item to highlight. Clicking it again does nothing, unless `onReselect` is set. */
  activePage: ReviewerNavPage;
  /** Detail pages: clicking the highlighted item goes back to its list. */
  onReselect?: () => void;
  activeRequestItem?: 'create' | 'categorization' | 'my-requests' | 'drafts';
  approvalCount?: number;
  /** Replaces the workspace's sidebar navigation, for pages that need their own. */
  onNavigate?: (page: ReviewerNavPage) => void;
  layout?: ReviewerFrameLayout;
  /** Extra classes on the outer element, usually a page name such as `reviewer-budget-page`. */
  className?: string;
  contentClassName?: string;
  mainClassName?: string;
  children: ReactNode;
}

/** The Reviewer page frame: sidebar, top bar and the page's content. */
export function ReviewerFrame({
  dark,
  toggleTheme,
  activePage,
  onReselect,
  activeRequestItem,
  approvalCount,
  onNavigate,
  layout = 'page',
  className,
  contentClassName,
  mainClassName,
  children,
}: ReviewerFrameProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { profile } = useAccess();
  const workspaceNavigate = useReviewerNavigation();
  const topBar = useReviewerTopBar() ?? NO_TOP_BAR_ACTIONS;
  const theme =
    layout === 'app' ? (dark ? 'dark' : 'light') : dark ? 'theme-dark dark' : 'theme-light';
  function navigate(page: ReviewerNavPage) {
    setMenuOpen(false);
    if (onNavigate) onNavigate(page);
    else if (page === activePage) onReselect?.();
    else workspaceNavigate?.(page);
  }
  return (
    <div className={cx(SHELL, dark ? 'dark' : 'light')}>
      <ReviewerSidebar
        activePage={activePage}
        activeRequestItem={activeRequestItem}
        approvalCount={approvalCount}
        profileRole={profile.label}
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={menuOpen}
        onCloseMobile={() => setMenuOpen(false)}
        onNavigate={navigate}
      />
      <div
        className={cx(
          'app-shell-content reviewer-shell-content min-w-0',
          CONTENT[layout].outer,
          className,
          layout !== 'app' && theme,
        )}
      >
        <div className={cx(CONTENT[layout].inner, contentClassName)}>
          <Header
            navigationDestinations={profile.pages.map((page) => ({
              label: page,
              destination: page,
            }))}
            data={null}
            navigate={topBar.openPage}
            openSidebar={() => setMenuOpen((open) => !open)}
            onOpenRequest={topBar.openRequest}
            onOpenApprovalRequest={topBar.openApprovalRequest}
            onOpenDelivery={topBar.openRequest}
            onOpenConfigurationChange={() => topBar.openPage('Notifications')}
            onCheckoutCart={topBar.checkoutCart}
            dark={dark}
            toggleTheme={toggleTheme}
            previewAction={<ReviewerRolePreview />}
          />
          <main className={cx('workspace-main', mainClassName)}>{children}</main>
        </div>
      </div>
    </div>
  );
}
