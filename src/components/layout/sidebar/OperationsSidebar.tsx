import { useEffect, useState } from 'react';
import { LuChevronDown, LuLogOut, LuMoon, LuSettings } from 'react-icons/lu';
import { BrandIdentity } from '../../brand/BrandIdentity.tsx';
import {
  getProfileDisplayName,
  getProfileInitials,
  readUserProfile,
  subscribeToUserProfile,
} from '../../../services/profileStore.ts';
import { logout } from '../../../services/logout.ts';
import { useCurrentSessionUser } from '../../../access/CurrentSessionContext.ts';
import { NavItem } from './NavItem.tsx';
import { SidebarCollapseControl, useSidebarCollapse } from './SidebarCollapseControl.tsx';
import { SidebarFrame } from './SidebarFrame.tsx';
import {
  CREATE_REQUISITION,
  destinationFor,
  isCurrentItem,
  operationsGroups,
} from './navGroups.ts';
import type { SidebarProps } from './types.ts';

/** Operations look: every role except System Admin, General User and Supplier. */
export function OperationsSidebar({
  role,
  page,
  dark,
  sidebar,
  navigate,
  setSidebar,
  toggleTheme,
  items = [],
  requestItems = [],
  showDashboard = false,
  profileName,
  profileRole,
  showCreateRequisition,
  onCreateRequisition,
  onNeedHelp,
  preview,
  badges = {},
}: SidebarProps) {
  const { collapsed, toggleCollapsed, sidebarRef } = useSidebarCollapse(sidebar, () =>
    setSidebar(false),
  );
  const groups = operationsGroups({
    role,
    items,
    requestItems,
    showDashboard,
    showCreateRequisition,
  });
  return (
    <SidebarFrame
      open={sidebar}
      onClose={() => setSidebar(false)}
      collapsed={collapsed}
      sidebarRef={sidebarRef}
      className="app-sidebar operational-sidebar"
    >
      <SidebarCollapseControl collapsed={collapsed} onToggle={toggleCollapsed} />
      <BrandIdentity />
      <nav className="operational-navigation" aria-label="Workspace navigation">
        {groups
          .filter((group) => group.items.length)
          .map((group) => (
            <section key={group.title}>
              <p className="operational-group-label">{group.title}</p>
              {group.items.map(({ label, displayLabel, icon }) => (
                <NavItem
                  key={label}
                  label={displayLabel || label}
                  title={displayLabel || label}
                  icon={icon}
                  count={badges[label]}
                  current={isCurrentItem(page, label)}
                  onClick={() => {
                    if (label === CREATE_REQUISITION) onCreateRequisition();
                    else navigate(destinationFor(label));
                    setSidebar(false);
                  }}
                />
              ))}
            </section>
          ))}
      </nav>
      <div className="operational-sidebar-footer">
        <button className="nav-item" onClick={() => navigate('Personal settings')} title="Settings">
          <LuSettings size={20} />
          <span>Settings</span>
        </button>
        <AccountMenu
          dark={dark}
          toggleTheme={toggleTheme}
          onNeedHelp={onNeedHelp}
          fallbackName={profileName}
          role={profileRole}
          preview={preview}
        />
      </div>
    </SidebarFrame>
  );
}

/** The signed-in account at the foot of the operations sidebar, with theme, help and log out. */
function AccountMenu({
  dark,
  toggleTheme,
  onNeedHelp,
  fallbackName,
  role,
  preview,
}: Pick<SidebarProps, 'dark' | 'toggleTheme' | 'onNeedHelp' | 'preview'> & {
  fallbackName?: string;
  role?: string;
}) {
  const [profile, setProfile] = useState(readUserProfile);
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);
  const sessionUser = useCurrentSessionUser();
  const account = sessionUser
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
  return (
    <details className="operational-account">
      <summary title="Account and appearance">
        <span className="operational-avatar">{getProfileInitials(account)}</span>
        <span className="operational-account-name">
          <strong>
            {account.fullName || account.username
              ? getProfileDisplayName(account)
              : fallbackName || 'User'}
          </strong>
          <small>{role}</small>
        </span>
        <LuChevronDown size={16} />
      </summary>
      <div className="operational-account-menu">
        {preview}
        <button onClick={toggleTheme}>
          <LuMoon size={18} />
          {dark ? 'Light mode' : 'Dark mode'}
        </button>
        <button onClick={onNeedHelp}>Help & support</button>
        <button type="button" disabled={loggingOut} onClick={() => void signOut()}>
          <LuLogOut size={18} />
          {loggingOut ? 'Logging out…' : 'Log out'}
        </button>
        {logoutError && <p role="alert">{logoutError}</p>}
      </div>
    </details>
  );
}
