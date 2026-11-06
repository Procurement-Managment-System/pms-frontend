import { useEffect, useState } from 'react';
import { SidebarCollapseControl, useSidebarCollapse } from './SidebarCollapseControl.tsx';
import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuChevronDown,
  LuCircleHelp,
  LuFilePlus,
  LuFileText,
  LuLayoutDashboard,
  LuLogOut,
  LuMoon,
  LuSettings,
  LuShoppingCart,
} from 'react-icons/lu';
import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import { request } from '../../api/client.ts';
import {
  getProfileDisplayName,
  readUserProfile,
  subscribeToUserProfile,
} from '../../services/profileStore.ts';
import '../../styles/department-head/sidebar.css';

export type DepartmentHeadNavPage =
  | 'overview'
  | 'approvals'
  | 'requests'
  | 'purchase-orders'
  | 'budgets'
  | 'reports'
  | 'profile'
  | 'help';

interface DepartmentHeadSidebarProps {
  activePage: DepartmentHeadNavPage;
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
  approvalCount?: number;
  activeRequestItem?: 'create' | 'categorization' | 'my-requests' | 'drafts';
  profileRole?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const APPROVAL_COUNT_STORAGE_KEY = 'greenhill.department-head.pending-approvals';

function readSavedApprovalCount() {
  const count = Number(window.sessionStorage.getItem(APPROVAL_COUNT_STORAGE_KEY));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

const primaryItems = [
  { page: 'overview', label: 'Overview', icon: LuLayoutDashboard },
  { page: 'approvals', label: 'Approvals', icon: LuCircleCheck },
  { page: 'requests', label: 'Requests', icon: LuClipboardList },
  { page: 'purchase-orders', label: 'Purchase Orders', icon: LuShoppingCart },
] as const;

const financeItems = [
  { page: 'budgets', label: 'Budgets', icon: LuCalendarDays },
  { page: 'reports', label: 'Reports', icon: LuChartColumn },
] as const;

const requestItems = [
  { key: 'create', page: 'requests', label: 'Create Requisition', icon: LuFilePlus },
  { key: 'categorization', page: 'requests', label: 'Item Categorization', icon: LuClipboardList },
  { key: 'my-requests', page: 'requests', label: 'My Requests', icon: LuShoppingCart },
  { key: 'drafts', page: 'requests', label: 'Drafts', icon: LuFileText },
] as const;

export function DepartmentHeadSidebar({
  activePage,
  dark,
  toggleTheme,
  onNavigate,
  approvalCount,
  activeRequestItem = 'my-requests',
  mobileOpen = false,
  onCloseMobile,
}: DepartmentHeadSidebarProps) {
  const { collapsed, toggleCollapsed, sidebarRef } = useSidebarCollapse(mobileOpen, onCloseMobile);
  const [savedApprovalCount, setSavedApprovalCount] = useState(readSavedApprovalCount);
  const [profile, setProfile] = useState(readUserProfile);
  const [workspaceOpen, setWorkspaceOpen] = useState(activePage !== 'requests');
  const [requestsOpen, setRequestsOpen] = useState(
    () => activePage === 'requests',
  );
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    if (approvalCount === undefined) return;
    setSavedApprovalCount(approvalCount);
    window.sessionStorage.setItem(APPROVAL_COUNT_STORAGE_KEY, String(approvalCount));
  }, [approvalCount]);
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);

  const displayedApprovalCount = approvalCount ?? savedApprovalCount;
  const profileName = getProfileDisplayName(profile);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      await request('/auth/logout/', { method: 'POST' });
      window.location.assign(
        import.meta.env.VITE_AUTH_PORTAL_URL?.trim() ||
          'https://greenhill-auth-frontend2.onrender.com',
      );
    } catch (reason) {
      setLogoutError(reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.');
      setSigningOut(false);
    }
  }

  function navigate(page: DepartmentHeadNavPage) {
    onNavigate(page);
    onCloseMobile?.();
  }

  function openWorkspaceView(path: string, view?: string) {
    const url = new URL(window.location.href);
    url.pathname = path;
    url.search = '';
    if (view) url.searchParams.set('view', view);
    window.history.pushState({ departmentHeadView: view ?? path }, '', `${url.pathname}${url.search}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    onCloseMobile?.();
  }

  return (
    <>
      <aside
        id="workspace-sidebar"
        ref={sidebarRef}
        data-collapsed={collapsed}
        data-mobile-open={mobileOpen}
        className={`app-sidebar department-head-sidebar sticky top-0 z-30 grid h-dvh w-[162px] shrink-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border-r border-line bg-shell px-3 py-3 text-content transition-transform max-[760px]:fixed max-[760px]:inset-y-0 max-[760px]:left-0 max-[760px]:w-[230px] ${mobileOpen ? 'mobile-open max-[760px]:translate-x-0' : 'max-[760px]:-translate-x-full'}`}
      >
        <div className="sidebar-heading">
          <SidebarCollapseControl collapsed={collapsed} onToggle={toggleCollapsed} />
          <a
            className="brand"
            href="/department-head"
            onClick={(event) => {
              event.preventDefault();
              navigate('overview');
            }}
          >
            <BrandIdentity />
          </a>
        </div>
        <nav className="sidebar-navigation min-h-0 overflow-hidden" aria-label="Department Head navigation">
          <button
            type="button"
            className="nav-group-toggle"
            aria-expanded={workspaceOpen}
            aria-controls="department-head-workspace-navigation"
            onClick={() => {
              setWorkspaceOpen((open) => !open);
              setRequestsOpen(false);
            }}
          >
            <span>MY WORKSPACE</span>
            <LuChevronDown className={workspaceOpen ? 'is-expanded' : ''} size={15} aria-hidden="true" />
          </button>
          {(workspaceOpen || collapsed) && (
            <div id="department-head-workspace-navigation">
              <p className="requester-workspace-heading">MAIN</p>
              {primaryItems.map(({ page, label, icon: Icon }) => (
                <button
                  className={`nav-item ${activePage === page ? 'selected' : ''}`}
                  type="button"
                  key={label}
                  aria-current={activePage === page ? 'page' : undefined}
                  onClick={() => navigate(page)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                  {page === 'approvals' && displayedApprovalCount > 0 && (
                    <b className="department-head-nav-badge">{displayedApprovalCount}</b>
                  )}
                </button>
              ))}
              <p className="requester-workspace-heading">FINANCE</p>
              {financeItems.map(({ page, label, icon: Icon }) => (
                <button
                  className={`nav-item ${activePage === page ? 'selected' : ''}`}
                  type="button"
                  key={page}
                  aria-current={activePage === page ? 'page' : undefined}
                  onClick={() => navigate(page)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className="nav-group-toggle"
            aria-expanded={requestsOpen}
            aria-controls="department-head-requests-navigation"
            onClick={() => {
              setRequestsOpen((open) => !open);
              setWorkspaceOpen(false);
            }}
          >
            <span>REQUESTS</span>
            <LuChevronDown className={requestsOpen ? 'is-expanded' : ''} size={16} aria-hidden="true" />
          </button>
          {(requestsOpen || collapsed) && (
            <div id="department-head-requests-navigation">
              {requestItems.map(({ key, page, label, icon: Icon }) => (
                <button
                  className={`nav-item ${key === activeRequestItem && activePage === page ? 'selected' : ''}`}
                  type="button"
                  key={key}
                  aria-current={key === activeRequestItem && activePage === page ? 'page' : undefined}
                  onClick={() => {
                    if (key === 'create') openWorkspaceView('/department-head', 'create');
                    else if (key === 'categorization') openWorkspaceView('/department-head/item-categorization');
                    else if (key === 'drafts') openWorkspaceView('/department-head/drafts');
                    else navigate(page);
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </nav>
        <div className="sidebar-footer grid grid-rows-[auto_auto] content-end gap-2">
          <div className="sidebar-bottom mt-0 shrink-0 border-t border-line px-2 pt-2">
            <button className="flex w-full items-center justify-between py-2 text-left text-sm" onClick={toggleTheme} aria-pressed={dark}>
              <span className="flex items-center gap-3">
                <LuMoon size={14} aria-hidden="true" />
                Dark Mode
              </span>
              <span className={`toggle ${dark ? 'on' : ''}`}><i /></span>
            </button>
            <button className="flex w-full items-center py-2 text-left text-sm" onClick={() => navigate('profile')}>
              <span className="flex items-center gap-3">
                <LuSettings size={14} aria-hidden="true" />
                Profile
              </span>
            </button>
            <button className="flex w-full items-center py-2 text-left text-sm" onClick={() => navigate('help')}>
              <span className="flex items-center gap-3">
                <LuCircleHelp size={14} aria-hidden="true" />
                Help &amp; Support
              </span>
            </button>
            <button className="flex w-full items-center py-2 text-left text-sm disabled:opacity-60" onClick={() => void signOut()} disabled={signingOut}>
              <span className="flex items-center gap-3">
                <LuLogOut size={14} aria-hidden="true" />
                {signingOut ? 'Signing out…' : 'Log out'}
              </span>
            </button>
            {logoutError && <p className="px-2 text-xs text-red-600" role="alert">{logoutError}</p>}
          </div>
          <section className="budget-holder-sidebar-profile" aria-label="Signed-in user">
            <small>DEPARTMENT HEAD</small>
            <strong>{profileName}</strong>
          </section>
        </div>
      </aside>
      {mobileOpen && onCloseMobile && (
        <button
          type="button"
          className="sidebar-backdrop fixed inset-0 z-20 bg-black/40"
          aria-label="Close navigation"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
}
