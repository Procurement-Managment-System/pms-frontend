import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  LuChevronDown,
  LuLogOut,
  LuMoon,
  LuSettings,
  LuFilePlus,
  LuLayoutDashboard,
} from 'react-icons/lu';
import { Sidebar } from './Sidebar.tsx';
import { SidebarCollapseControl, useSidebarCollapse } from './SidebarCollapseControl.tsx';
import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import {
  getProfileDisplayName,
  getProfileInitials,
  readUserProfile,
  subscribeToUserProfile,
} from '../../services/profileStore.ts';
import { logout } from '../../services/logout.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';

/** The operational frame is shared; navigation destinations remain owned by each role. */
export function OperationalSidebar({
  preview,
  badges = {},
  ...props
}: ComponentProps<typeof Sidebar> & { preview?: ReactNode; badges?: Record<string, number> }) {
  const { collapsed, toggleCollapsed, sidebarRef } = useSidebarCollapse(props.sidebar, () =>
    props.setSidebar(false),
  );
  const [profile, setProfile] = useState(readUserProfile);
  const sessionUser = useCurrentSessionUser();
  const accountProfile = sessionUser
    ? { ...profile, fullName: sessionUser.name, username: '', email: sessionUser.email }
    : profile;
  const [logoutError, setLogoutError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  async function signOut() {
    setLogoutError('');
    setLoggingOut(true);
    try {
      await logout();
    } catch (reason) {
      setLogoutError(
        reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.',
      );
    } finally {
      setLoggingOut(false);
    }
  }
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);
  const items = (props.items ?? []).map((item) =>
    !props.storeManagerStyle && /dashboard$/i.test(item.label)
      ? { ...item, displayLabel: 'Overview' }
      : item,
  );
  if (props.showDashboard && !items.some((item) => /dashboard|overview/i.test(item.label))) {
    items.unshift({ label: 'Dashboard', displayLabel: 'Overview', icon: LuLayoutDashboard });
  }
  const finance = items.filter(
    (item) =>
      /budget|report|financial/i.test(item.label) ||
      (props.executiveStyle && item.label === 'Audit trail') ||
      (props.budgetHolderStyle && item.label === 'Audit Trail'),
  );
  const vendors = items.filter((item) => /supplier|vendor|comparison/i.test(item.label));
  const main = items.filter((item) => !finance.includes(item) && !vendors.includes(item));
  const requestItems = (props.requestItems ?? []).map((item) =>
    item.label === 'Requests' ? { ...item, displayLabel: 'My Requests' } : item,
  );
  const storeManagerMain = items.filter(({ label }) =>
    ['Dashboard', 'Inventory & Stock', 'Delivery & Inspection'].includes(label),
  );
  const storeManagerManagement = items.filter(({ label }) =>
    [
      'Goods Receipts',
      'Supplier Performance',
      'Returns & Damages',
      'Reports & Analytics',
    ].includes(label),
  );
  const storeManagerRequests = [
    ...(props.showCreateRequisition ? [{ label: 'Create Requisition', icon: LuFilePlus }] : []),
    ...items.filter(({ label }) => ['Item Categorization', 'Requests', 'Drafts'].includes(label)),
  ].map((item) =>
    item.label === 'Requests' ? { ...item, displayLabel: 'My Requests' } : item,
  );
  const groups = props.storeManagerStyle
    ? [
        { title: 'MAIN', items: storeManagerMain },
        { title: 'STORE MANAGEMENT', items: storeManagerManagement },
        { title: 'REQUESTS', items: storeManagerRequests },
      ]
    : [
    { title: 'MAIN', items: main },
    { title: 'VENDORS', items: vendors },
    { title: 'FINANCE', items: finance },
    {
      title: 'REQUESTS',
      items: props.showCreateRequisition
        ? [{ label: 'Create Requisition', icon: LuFilePlus }, ...requestItems]
        : requestItems,
    },
  ];
  return (
    <>
      {props.sidebar && (
        <button
          className="sidebar-backdrop fixed inset-0 z-25 bg-black/50"
          aria-label="Close navigation"
          onClick={() => props.setSidebar(false)}
        />
      )}
      <aside
        id="workspace-sidebar"
        ref={sidebarRef}
        className="app-sidebar operational-sidebar"
        data-collapsed={collapsed}
        data-mobile-open={props.sidebar}
      >
        <SidebarCollapseControl collapsed={collapsed} onToggle={toggleCollapsed} />
        <BrandIdentity />
        <nav className="operational-navigation" aria-label="Workspace navigation">
          {groups
            .filter((group) => group.items.length)
            .map((group) => (
              <section key={group.title}>
                <p className="operational-group-label">{group.title}</p>
                {group.items.map(({ label, displayLabel, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    title={displayLabel || label}
                    className={`nav-item ${props.page === (label === 'Drafts' ? 'My Drafts' : label) || (label === 'Contract Register' && props.page.startsWith('Contract ') && props.page !== 'Contract Overview') ? 'selected' : ''}`}
                    aria-current={
                      props.page === (label === 'Drafts' ? 'My Drafts' : label) ||
                      (label === 'Contract Register' &&
                        props.page.startsWith('Contract ') &&
                        props.page !== 'Contract Overview')
                        ? 'page'
                        : undefined
                    }
                    onClick={() => {
                      if (label === 'Create Requisition') props.onCreateRequisition();
                      else props.navigate(label === 'Drafts' ? 'My Drafts' : label);
                      props.setSidebar(false);
                    }}
                  >
                    <Icon size={20} />
                    <span>{displayLabel || label}</span>
                    {badges[label] > 0 && (
                      <small className="operational-nav-count">{badges[label]}</small>
                    )}
                  </button>
                ))}
              </section>
            ))}
        </nav>
        <div className="operational-sidebar-footer">
          <button
            className={`nav-item ${props.profileRole === 'Department Head' && (props.page === 'profile' || props.page === 'Personal settings') ? 'selected' : ''}`}
            aria-current={props.profileRole === 'Department Head' && (props.page === 'profile' || props.page === 'Personal settings') ? 'page' : undefined}
            onClick={() => props.navigate('Personal settings')}
            title="Settings"
          >
            <LuSettings size={20} />
            <span>Settings</span>
          </button>
          <details className="operational-account">
            <summary title="Account and appearance">
              <span className="operational-avatar">{getProfileInitials(accountProfile)}</span>
              <span className="operational-account-name">
                <strong>
                  {accountProfile.fullName || accountProfile.username
                    ? getProfileDisplayName(accountProfile)
                    : props.profileName || 'User'}
                </strong>
                <small>{props.profileRole}</small>
              </span>
              <LuChevronDown size={16} />
            </summary>
            <div className="operational-account-menu">
              {preview}
              <button onClick={props.toggleTheme}>
                <LuMoon size={18} />
                {props.dark ? 'Light mode' : 'Dark mode'}
              </button>
              <button onClick={props.onNeedHelp}>Help & support</button>
              <button type="button" disabled={loggingOut} onClick={() => void signOut()}>
                <LuLogOut size={18} />
                {loggingOut ? 'Logging out…' : 'Log out'}
              </button>
              {logoutError && <p role="alert">{logoutError}</p>}
            </div>
          </details>
        </div>
      </aside>
    </>
  );
}
