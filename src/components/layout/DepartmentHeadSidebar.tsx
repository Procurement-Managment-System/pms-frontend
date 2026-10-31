import { useEffect, useState } from 'react';
import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuChevronDown,
  LuLayoutDashboard,
  LuLogOut,
  LuMoon,
  LuSettings,
  LuShoppingCart,
} from 'react-icons/lu';
import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import { request } from '../../api/client.ts';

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
  { page: 'budgets', label: 'Budgets', icon: LuCalendarDays },
  { page: 'reports', label: 'Reports', icon: LuChartColumn },
  { page: 'profile', label: 'Profile', icon: LuSettings },
] as const;

const requestItems = [
  { page: 'approvals', label: 'Approvals', icon: LuCircleCheck },
  { page: 'requests', label: 'Purchase Requests', icon: LuClipboardList },
  { page: 'purchase-orders', label: 'Purchase Orders', icon: LuShoppingCart },
] as const;

export function DepartmentHeadSidebar({
  activePage,
  dark,
  toggleTheme,
  onNavigate,
  approvalCount,
  mobileOpen = false,
  onCloseMobile,
}: DepartmentHeadSidebarProps) {
  const [savedApprovalCount, setSavedApprovalCount] = useState(readSavedApprovalCount);
  const [requestsOpen, setRequestsOpen] = useState(
    () => requestItems.some((item) => item.page === activePage),
  );
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    if (approvalCount === undefined) return;
    setSavedApprovalCount(approvalCount);
    window.sessionStorage.setItem(APPROVAL_COUNT_STORAGE_KEY, String(approvalCount));
  }, [approvalCount]);

  const displayedApprovalCount = approvalCount ?? savedApprovalCount;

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

  return (
    <>
      <aside
        className={`app-sidebar department-head-sidebar sticky top-0 z-30 grid h-dvh w-[162px] shrink-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden border-r border-line bg-shell px-3 py-3 text-content transition-transform max-[760px]:fixed max-[760px]:inset-y-0 max-[760px]:left-0 max-[760px]:w-[230px] ${mobileOpen ? 'mobile-open max-[760px]:translate-x-0' : 'max-[760px]:-translate-x-full'}`}
      >
        <div className="sidebar-heading">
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
        <nav className="sidebar-navigation" aria-label="Department Head navigation">
          <button
            type="button"
            className="nav-group-toggle"
            aria-expanded="true"
            aria-controls="department-head-primary-navigation"
          >
            <span>WORKSPACE</span>
          </button>
          <div id="department-head-primary-navigation">
            {primaryItems.map(({ page, label, icon: Icon }) => (
              <button
                className={`nav-item ${activePage === page ? 'selected' : ''}`}
                type="button"
                key={page}
                aria-current={activePage === page ? 'page' : undefined}
                onClick={() => navigate(page)}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="nav-group-toggle"
            aria-expanded={requestsOpen}
            aria-controls="department-head-requests-navigation"
            onClick={() => setRequestsOpen((open) => !open)}
          >
            <span>REQUESTS</span>
            <LuChevronDown className={requestsOpen ? 'is-expanded' : ''} size={16} aria-hidden="true" />
          </button>
          {requestsOpen && (
            <div id="department-head-requests-navigation">
              {requestItems.map(({ page, label, icon: Icon }) => (
                <button
                  className={`nav-item ${activePage === page ? 'selected' : ''}`}
                  type="button"
                  key={page}
                  aria-current={activePage === page ? 'page' : undefined}
                  onClick={() => navigate(page)}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                  {page === 'approvals' && displayedApprovalCount > 0 && (
                    <b className="department-head-nav-badge">{displayedApprovalCount}</b>
                  )}
                </button>
              ))}
            </div>
          )}
        </nav>
        <div className="sidebar-footer grid grid-rows-[auto_auto] content-end gap-3">
          <div className="sidebar-bottom mt-0 shrink-0 border-t border-line px-2 pt-2">
            <button className="flex w-full items-center justify-between py-2 text-left text-sm" onClick={toggleTheme} aria-pressed={dark}>
              <span className="flex items-center gap-3">
                <LuMoon size={20} aria-hidden="true" />
                Dark Mode
              </span>
              <span className={`toggle ${dark ? 'on' : ''}`}><i /></span>
            </button>
            <button className="flex w-full items-center py-2 text-left text-sm" onClick={() => navigate('profile')}>
              <span className="flex items-center gap-3">
                <LuSettings size={20} aria-hidden="true" />
                Personal settings
              </span>
            </button>
            <button className="flex w-full items-center py-2 text-left text-sm disabled:opacity-60" onClick={() => void signOut()} disabled={signingOut}>
              <span className="flex items-center gap-3">
                <LuLogOut size={20} aria-hidden="true" />
                {signingOut ? 'Signing out…' : 'Log out'}
              </span>
            </button>
            {logoutError && <p className="px-2 text-xs text-red-600" role="alert">{logoutError}</p>}
          </div>
          <button className="shell-help" onClick={() => navigate('help')}>
            <strong>Need Help?</strong>
            <span>Contact our team to<br />get support</span>
          </button>
        </div>
      </aside>
      {mobileOpen && onCloseMobile && (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/40 min-[761px]:hidden"
          aria-label="Close navigation"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
}
