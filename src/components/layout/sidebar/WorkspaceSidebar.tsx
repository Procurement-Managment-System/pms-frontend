import { useId, useState, type ReactNode } from 'react';
import {
  LuCircleHelp,
  LuFilePlus,
  LuClipboardList,
  LuFilePenLine,
  LuLayoutDashboard,
  LuLogOut,
  LuMoon,
  LuSettings,
} from 'react-icons/lu';
import { BrandIdentity } from '../../brand/BrandIdentity.tsx';
import { BrandLogo } from '../../brand/BrandLogo.tsx';
import { logout } from '../../../services/logout.ts';
import {
  navigation,
  requestNavigation,
  toggleNavigationGroup,
  type NavigationGroup,
} from '../../../config/navigation.ts';
import { NavGroupToggle, NavItem } from './NavItem.tsx';
import { SidebarCollapseControl, useSidebarCollapse } from './SidebarCollapseControl.tsx';
import { SidebarFrame } from './SidebarFrame.tsx';
import {
  CREATE_REQUISITION,
  destinationFor,
  isCurrentItem,
  isRequestPage,
  supplierGroups,
  workspaceGroupTitle,
  adminGroups,
} from './navGroups.ts';
import type { SidebarProps } from './types.ts';

const PANEL =
  'app-sidebar fixed inset-y-0 left-0 z-30 grid w-[240px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-shell px-3 py-3 transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0';
const LABEL = 'whitespace-nowrap leading-5';

/** Workspace look: System Admin, General User and Supplier. */
export function WorkspaceSidebar({
  role,
  page,
  dark,
  sidebar,
  navigate,
  setSidebar,
  toggleTheme,
  items: allItems = navigation,
  requestItems = requestNavigation,
  showDashboard = true,
  showCreateRequisition,
  onCreateRequisition,
  onNeedHelp,
  referenceNavigation = false,
  showUserDirectory = false,
}: SidebarProps) {
  const referenceStyle = referenceNavigation || role === 'general-user';
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const { collapsed, toggleCollapsed, sidebarRef } = useSidebarCollapse(sidebar, () =>
    setSidebar(false),
  );
  // The Dashboard link is added by this sidebar, so it is not repeated from the role's items.
  const items = allItems.filter((item) => item.label !== 'Dashboard');
  const adminSections = adminGroups({
    items,
    requestItems,
    showCreateRequisition,
    showUserDirectory,
  });
  const activeAdminSection =
    adminSections.find((group) => group.items.some(({ label }) => isCurrentItem(page, label)))
      ?.title ||
    adminSections[0]?.title ||
    null;
  const [adminSectionState, setAdminSectionState] = useState<{
    page: string;
    title: string | null;
  }>({ page, title: activeAdminSection });
  const openAdminSection =
    adminSectionState.page === page ? adminSectionState.title : activeAdminSection;
  const adminSectionId = useId();
  const defaultGroup: NavigationGroup = isRequestPage(page, [...requestItems, ...requestNavigation])
    ? 'requests'
    : 'administration';
  const [openGroupState, setOpenGroupState] = useState<{
    page: string;
    group: NavigationGroup | null;
  }>({
    page,
    group: defaultGroup,
  });
  const openGroup = openGroupState.page === page ? openGroupState.group : defaultGroup;
  const toggleGroup = (group: NavigationGroup) =>
    setOpenGroupState({ page, group: toggleNavigationGroup(openGroup, group) });
  const showGroup = (group: NavigationGroup) => openGroup === group || collapsed;
  const go = (label: string) => {
    navigate(destinationFor(label));
    setSidebar(false);
  };
  async function signOut() {
    if (loggingOut) return;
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
    <SidebarFrame
      open={sidebar}
      onClose={() => setSidebar(false)}
      collapsed={collapsed}
      sidebarRef={sidebarRef}
      className={`${PANEL} ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
    >
      <div className="sidebar-heading">
        <SidebarCollapseControl collapsed={collapsed} onToggle={toggleCollapsed} />
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault();
            navigate(showDashboard ? 'Dashboard' : (items[0]?.label ?? page));
          }}
        >
          {referenceStyle ? (
            <span className="requester-brand">
              <BrandLogo decorative />
              <span>
                <strong>GreenHill</strong>
                <small>PROCUREMENT</small>
              </span>
            </span>
          ) : (
            <BrandIdentity />
          )}
        </a>
      </div>
      <nav className="sidebar-navigation">
        {role === 'general-user' ? (
          <div className="requester-navigation">
            <p className="requester-workspace-heading">MY WORKSPACE</p>
            <NavItem
              label="Dashboard"
              icon={LuLayoutDashboard}
              current={page === 'Dashboard'}
              onClick={() => go('Dashboard')}
            />
            <NavItem
              label="My requests"
              icon={LuClipboardList}
              current={page === 'Requests'}
              onClick={() => go('Requests')}
            />
            <NavItem
              label="My drafts"
              icon={LuFilePenLine}
              current={page === 'My Drafts'}
              onClick={() => go('My Drafts')}
            />
            <NavItem
              label="Help & guidance"
              icon={LuCircleHelp}
              current={false}
              onClick={() => {
                onNeedHelp();
                setSidebar(false);
              }}
            />
          </div>
        ) : referenceStyle ? (
          <div className="requester-navigation">
            <p className="requester-workspace-heading">ADMINISTRATION</p>
            {showDashboard && (
              <NavItem
                label="Dashboard"
                icon={LuLayoutDashboard}
                current={page === 'Dashboard'}
                onClick={() => go('Dashboard')}
              />
            )}
            {adminSections.map((group, index) => {
              const open = collapsed || openAdminSection === group.title;
              const controls = `${adminSectionId}-category-${index}`;
              return (
                <section key={group.title} className="reference-nav-section">
                  {!collapsed && (
                    <NavGroupToggle
                      title={group.title}
                      controls={controls}
                      open={open}
                      onToggle={() =>
                        setAdminSectionState({ page, title: open ? null : group.title })
                      }
                    />
                  )}
                  <div id={controls} className="reference-nav-items" hidden={!open}>
                    {group.items.map(({ label, displayLabel, icon }) => (
                      <NavItem
                        key={label}
                        label={displayLabel || label}
                        icon={icon}
                        current={isCurrentItem(page, label)}
                        onClick={() => {
                          if (label === CREATE_REQUISITION) {
                            onCreateRequisition();
                            setSidebar(false);
                          } else go(label);
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : role === 'supplier' ? (
          <div className="supplier-sidebar-navigation">
            {supplierGroups(items, showDashboard).map((group, index) => (
              <SupplierGroup key={group.title} first={index === 0} title={group.title}>
                {group.items.map(({ label, icon }) => (
                  <NavItem
                    key={label}
                    label={label}
                    icon={icon}
                    current={isCurrentItem(page, label)}
                    onClick={() => go(label)}
                  />
                ))}
              </SupplierGroup>
            ))}
          </div>
        ) : (
          <>
            {(showDashboard || items.length > 0) && (
              <>
                <NavGroupToggle
                  title={workspaceGroupTitle(role)}
                  controls="administration-navigation"
                  open={openGroup === 'administration'}
                  onToggle={() => toggleGroup('administration')}
                />
                {showGroup('administration') && (
                  <div id="administration-navigation">
                    {showDashboard && (
                      <NavItem
                        label="Dashboard"
                        icon={LuLayoutDashboard}
                        current={page === 'Dashboard'}
                        onClick={() => go('Dashboard')}
                      />
                    )}
                    {items.map(({ label, icon }) => (
                      <NavItem
                        key={label}
                        label={label}
                        icon={icon}
                        labelClassName={LABEL}
                        labelTitle={label}
                        current={isCurrentItem(page, label)}
                        onClick={() => go(label)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
            {(showCreateRequisition || requestItems.length > 0) && (
              <>
                <NavGroupToggle
                  title="REQUESTS"
                  controls="requests-navigation"
                  open={openGroup === 'requests'}
                  onToggle={() => toggleGroup('requests')}
                />
                {showGroup('requests') && (
                  <div id="requests-navigation">
                    {showCreateRequisition && role !== 'general-user' && (
                      <NavItem
                        label={CREATE_REQUISITION}
                        icon={LuFilePlus}
                        labelClassName={LABEL}
                        current={false}
                        onClick={() => {
                          onCreateRequisition();
                          setSidebar(false);
                        }}
                      />
                    )}
                    {requestItems.map(({ label, displayLabel, icon }) => (
                      <NavItem
                        key={label}
                        label={displayLabel ?? label}
                        icon={icon}
                        labelClassName={LABEL}
                        labelTitle={label}
                        current={isCurrentItem(page, label)}
                        onClick={() => go(label)}
                      />
                    ))}
                    {role === 'general-user' && (
                      <NavItem
                        label="Help & guidance"
                        icon={LuCircleHelp}
                        labelClassName={LABEL}
                        current={false}
                        onClick={() => {
                          onNeedHelp();
                          setSidebar(false);
                        }}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </nav>
      <div className="sidebar-footer">
        {referenceStyle ? (
          <details className="requester-sidebar-account">
            <summary>
              <LuSettings size={17} aria-hidden="true" />
              <span>Account & appearance</span>
            </summary>
            <div className="requester-account-actions">
              <button type="button" onClick={toggleTheme} aria-pressed={dark}>
                <LuMoon size={17} aria-hidden="true" />
                {dark ? 'Light mode' : 'Dark mode'}
              </button>
              <button type="button" onClick={() => go('Personal settings')}>
                <LuSettings size={17} aria-hidden="true" />
                Personal settings
              </button>
              <button type="button" disabled={loggingOut} onClick={() => void signOut()}>
                <LuLogOut size={17} aria-hidden="true" />
                {loggingOut ? 'Logging out…' : 'Log out'}
              </button>
            </div>
          </details>
        ) : (
          <div className="sidebar-bottom">
            <button
              className="sidebar-theme-toggle"
              onClick={() => toggleTheme()}
              aria-pressed={dark}
            >
              <span className="flex items-center gap-3">
                <LuMoon size={20} aria-hidden="true" />
                Dark Mode
              </span>
              <span className={`toggle ${dark ? 'on' : ''}`}>
                <i />
              </span>
            </button>
            {role !== 'general-user' && (
              <button onClick={() => navigate('Personal settings')}>
                <span className="flex items-center gap-3">
                  <LuSettings size={20} aria-hidden="true" />
                  Personal settings
                </span>
              </button>
            )}
            <button type="button" disabled={loggingOut} onClick={() => void signOut()}>
              <span className="flex items-center gap-3">
                <LuLogOut size={20} aria-hidden="true" />
                {loggingOut ? 'Logging out…' : 'Log out'}
              </span>
            </button>
          </div>
        )}
        <button
          className="shell-help"
          onClick={() => {
            onNeedHelp();
            setSidebar(false);
          }}
        >
          <LuCircleHelp className="collapsed-help-icon" size={20} aria-hidden="true" />
          <strong>{referenceStyle ? 'Need a hand?' : 'Need Help?'}</strong>
          <span>
            {referenceStyle ? 'Get help with a request' : 'Contact our team to'}
            <br />
            {referenceStyle ? 'or contact procurement' : 'get support'}
          </span>
        </button>
        {logoutError && (
          <p className="sidebar-action-error" role="alert">
            {logoutError}
          </p>
        )}
      </div>
    </SidebarFrame>
  );
}

function SupplierGroup({
  first,
  title,
  children,
}: {
  first: boolean;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <p
        className={
          first
            ? 'requester-workspace-heading'
            : 'requester-workspace-heading supplier-manage-heading'
        }
      >
        {title}
      </p>
      {children}
    </>
  );
}
