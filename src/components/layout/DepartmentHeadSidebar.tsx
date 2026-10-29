import { useEffect, useState } from 'react';
import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuCircleHelp,
  LuClipboardList,
  LuLayoutDashboard,
  LuLogOut,
  LuShoppingCart,
  LuUserRound,
} from 'react-icons/lu';
import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import { getProfileDisplayName, getProfileInitials, readUserProfile, subscribeToUserProfile } from '../../services/profileStore.ts';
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

const navigationGroups = [
  {
    title: 'MAIN',
    items: [
      { page: 'overview', label: 'Overview', icon: LuLayoutDashboard },
      { page: 'approvals', label: 'Approvals', icon: LuCircleCheck },
      { page: 'requests', label: 'Requests', icon: LuClipboardList },
      { page: 'purchase-orders', label: 'Purchase Orders', icon: LuShoppingCart },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { page: 'budgets', label: 'Budgets', icon: LuCalendarDays },
      { page: 'reports', label: 'Reports', icon: LuChartColumn },
    ],
  },
  {
    title: 'SETTINGS',
    items: [
      { page: 'profile', label: 'Profile', icon: LuUserRound },
      { page: 'help', label: 'Help & Support', icon: LuCircleHelp },
    ],
  },
] as const;

export function DepartmentHeadSidebar({
  activePage,
  dark,
  toggleTheme,
  onNavigate,
  approvalCount,
  profileRole = 'Department Head',
  mobileOpen = false,
  onCloseMobile,
}: DepartmentHeadSidebarProps) {
  const [profile, setProfile] = useState(readUserProfile);
  const [savedApprovalCount, setSavedApprovalCount] = useState(readSavedApprovalCount);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);
  useEffect(() => {
    if (approvalCount === undefined) return;
    setSavedApprovalCount(approvalCount);
    window.sessionStorage.setItem(APPROVAL_COUNT_STORAGE_KEY, String(approvalCount));
  }, [approvalCount]);
  const profileName = getProfileDisplayName(profile);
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

  return (
    <>
      <aside
        className={`department-head-sidebar sticky top-0 z-30 flex h-dvh w-[200px] shrink-0 flex-col overflow-hidden border-r border-line bg-shell px-3 py-4 text-content transition-transform duration-200 max-[760px]:fixed max-[760px]:inset-y-0 max-[760px]:left-0 max-[760px]:w-[230px] ${mobileOpen ? 'mobile-open max-[760px]:translate-x-0' : 'max-[760px]:-translate-x-full'}`}
      >
        <div className="mb-4 flex min-h-10 items-center border-b border-line px-1 pb-3">
          <BrandIdentity />
        </div>
        <nav className="min-h-0 flex-1 overflow-y-hidden" aria-label="Department Head navigation">
          {navigationGroups.map((group) => (
            <div className="mb-3" key={group.title}>
              <p className="mb-1 px-2 text-[9px] font-semibold tracking-[0.08em] text-muted">{group.title}</p>
              <div className="grid gap-0.5">
              {group.items.map(({ page, label, icon: Icon }) => (
                <button
                  className={`purchase-nav-item flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[11px] transition-colors hover:bg-table focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${page === 'requests' ? 'whitespace-nowrap' : ''} ${activePage === page ? 'is-current bg-[var(--dh-nav-active)] font-semibold text-white hover:bg-[var(--dh-nav-active)]' : 'text-content'}`}
                  type="button"
                  key={page}
                  aria-current={activePage === page ? 'page' : undefined}
                  onClick={() => onNavigate(page)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                  {page === 'approvals' && displayedApprovalCount > 0 && (
                    <b className="department-head-nav-badge">{displayedApprovalCount}</b>
                  )}
                </button>
              ))}
              </div>
              {group.title === 'SETTINGS' && (
                <div className="mt-1">
                  <button
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[11px] font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-wait disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
                    type="button"
                    onClick={() => void signOut()}
                    disabled={signingOut}
                  >
                    <LuLogOut size={15} aria-hidden="true" />
                    <span>{signingOut ? 'Signing out…' : 'Log out'}</span>
                  </button>
                  {logoutError && <p className="mt-1 px-2 text-[10px] text-red-600" role="alert">{logoutError}</p>}
                </div>
              )}
              {group.title === 'FINANCE' && (
                <button
                  className="mt-2 flex min-h-9 w-full items-center justify-between border-t border-line px-2 pt-2 text-left text-[10px] text-content"
                  type="button"
                  aria-label={`Dark Mode. Switch to ${dark ? 'light' : 'dark'} mode`}
                  aria-pressed={dark}
                  onClick={toggleTheme}
                >
                  <span>Dark Mode</span>
                  <span className={`flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${dark ? 'justify-end bg-accent' : 'justify-start bg-subtle'}`} aria-hidden="true">
                    <i className="size-3 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              )}
            </div>
          ))}
        </nav>
        <div className="mt-3 border-t border-line pt-3">
          <div className="flex items-center gap-2.5 px-1" aria-label="Signed-in user">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-table text-[10px] font-semibold text-muted" aria-hidden="true">{getProfileInitials(profile)}</span>
            <span className="min-w-0"><strong className="block truncate text-[10px] font-semibold">{profileName}</strong><small className="mt-0.5 block truncate text-[9px] text-muted">{profileRole}</small></span>
          </div>
        </div>
      </aside>
      {mobileOpen && onCloseMobile && (
        <button type="button" className="fixed inset-0 z-20 bg-black/40 min-[761px]:hidden" aria-label="Close navigation" onClick={onCloseMobile} />
      )}
    </>
  );
}
