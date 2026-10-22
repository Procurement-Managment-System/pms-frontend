import {
  LuCalendarDays,
  LuChartColumn,
  LuCircleCheck,
  LuClipboardList,
  LuLayoutDashboard,
  LuShoppingCart,
  LuSun,
  LuUserRound,
} from 'react-icons/lu';
import { BrandLogo } from '../brand/BrandLogo.tsx';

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
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navigationGroups = [
  {
    title: 'MAIN',
    items: [
      { page: 'overview', label: 'Overview', icon: LuLayoutDashboard },
      { page: 'approvals', label: 'Approvals', icon: LuCircleCheck },
      { page: 'requests', label: 'Purchase Requests', icon: LuClipboardList },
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
      { page: 'help', label: 'Help & Support', icon: LuSun },
    ],
  },
] as const;

export function DepartmentHeadSidebar({
  activePage,
  dark,
  toggleTheme,
  onNavigate,
  approvalCount = 0,
  mobileOpen = false,
  onCloseMobile,
}: DepartmentHeadSidebarProps) {
  return (
    <>
      <aside
        className={`purchase-sidebar department-head-sidebar${mobileOpen ? ' mobile-open' : ''}`}
      >
        <div className="purchase-brand">
          <BrandLogo decorative />
          <span>
            <strong>GreenHill PMS</strong>
            <small>Smarter Procurement.</small>
          </span>
        </div>

        <nav aria-label="Department Head navigation">
          {navigationGroups.map((group) => (
            <div className="purchase-nav-group" key={group.title}>
              <p className="purchase-nav-label">{group.title}</p>
              {group.items.map(({ page, label, icon: Icon }) => (
                <button
                  className={`purchase-nav-item${activePage === page ? ' is-current' : ''}`}
                  type="button"
                  key={page}
                  aria-current={activePage === page ? 'page' : undefined}
                  onClick={() => onNavigate(page)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                  {page === 'approvals' && approvalCount > 0 && (
                    <b className="department-head-nav-badge">{approvalCount}</b>
                  )}
                </button>
              ))}
              {group.title === 'FINANCE' && (
                <button
                  className="purchase-theme-setting"
                  type="button"
                  aria-label={`Dark Mode. Switch to ${dark ? 'light' : 'dark'} mode`}
                  aria-pressed={dark}
                  onClick={toggleTheme}
                >
                  <span>Dark Mode</span>
                  <span
                    className={`purchase-mode-switch${dark ? ' is-on' : ''}`}
                    aria-hidden="true"
                  >
                    <i />
                  </span>
                </button>
              )}
            </div>
          ))}
        </nav>

        <div className="purchase-sidebar-footer">
          <div className="purchase-profile" aria-label="Signed-in user">
            <span className="purchase-avatar">AT</span>
            <span>
              <strong>Angella Tendo</strong>
              <small>Department Head</small>
            </span>
          </div>
        </div>
      </aside>
      {mobileOpen && onCloseMobile && (
        <button
          type="button"
          className="dh-nav-backdrop"
          aria-label="Close navigation"
          onClick={onCloseMobile}
        />
      )}
    </>
  );
}
