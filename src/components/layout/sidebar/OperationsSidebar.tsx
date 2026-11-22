import { useEffect, useState } from 'react';
import { LuChevronDown, LuLifeBuoy, LuLogOut, LuMoon, LuSettings } from 'react-icons/lu';
import { BrandIdentity } from '../../brand/BrandIdentity.tsx';
import {
  getProfileDisplayName,
  getProfileInitials,
  readUserProfile,
  subscribeToUserProfile,
} from '../../../services/profileStore.ts';
import { logout } from '../../../services/logout.ts';
import { useCurrentSessionUser } from '../../../access/CurrentSessionContext.ts';
import { NavGroupToggle, NavItem } from './NavItem.tsx';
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
  const receivingLabels = ['Delivery Tracking', 'Receive Goods', 'Goods Received Notes', 'Goods Return Notes'];
  const receivingItems = items.filter((item) => receivingLabels.includes(item.label));
  const [receivingOpen, setReceivingOpen] = useState(() => receivingLabels.includes(page));
  useEffect(() => { if (receivingLabels.includes(page)) setReceivingOpen(true); }, [page]);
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
        {role === 'store-manager' ? <>
          <section><p className="operational-group-label">MAIN</p>{items.filter((item) => ['Dashboard','Inventory & Stock'].includes(item.label)).map(({ label, displayLabel, icon }) => <NavItem key={label} label={displayLabel || label} title={displayLabel || label} icon={icon} current={isCurrentItem(page,label)} onClick={() => { navigate(destinationFor(label)); setSidebar(false); }}/>)}</section>
          <section><p className="operational-group-label">OPERATIONS</p><NavGroupToggle title="Goods Receiving" controls="store-manager-goods-receiving" open={receivingOpen} onToggle={() => setReceivingOpen((open) => !open)}/><div id="store-manager-goods-receiving" className="store-manager-receiving-items" hidden={!receivingOpen}>{receivingItems.map(({ label, displayLabel, icon }) => <NavItem key={label} label={displayLabel || label} title={displayLabel || label} icon={icon} current={isCurrentItem(page,label)} onClick={() => { navigate(destinationFor(label)); setSidebar(false); }}/>)}</div></section>
          <section><p className="operational-group-label">MANAGE</p>{items.filter((item) => ['Purchase Orders','Reports & Analytics','Notifications'].includes(item.label)).map(({ label, displayLabel, icon }) => <NavItem key={label} label={displayLabel || label} title={displayLabel || label} icon={icon} current={isCurrentItem(page,label)} onClick={() => { navigate(destinationFor(label)); setSidebar(false); }}/>)}</section>
        </> : groups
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
        {role === 'store-manager' && <button className="nav-item" onClick={onNeedHelp} title="Help & Support"><LuLifeBuoy size={20}/><span>Help &amp; Support</span></button>}
        {role !== 'store-manager' && <button className="nav-item" onClick={() => navigate('Personal settings')} title="Settings">
          <LuSettings size={20} />
          <span>Settings</span>
        </button>}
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
