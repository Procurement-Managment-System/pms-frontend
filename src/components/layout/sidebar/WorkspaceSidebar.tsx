import { useContext, useEffect, useId, useState } from 'react';
import { LuCircleHelp, LuLogOut, LuMoon, LuSettings } from 'react-icons/lu';
import { BrandLogo } from '../../brand/BrandLogo.tsx';
import { logout } from '../../../services/logout.ts';
import { useCurrentSessionUser } from '../../../access/CurrentSessionContext.ts';
import { roleProfiles, type PreviewRoleId } from '../../../access/roleProfiles.ts';
import { AccessContext } from '../../../access/context.ts';
import {
  getProfileDisplayName,
  readUserProfile,
  subscribeToUserProfile,
} from '../../../services/profileStore.ts';
import { NavGroupToggle, NavItem } from './NavItem.tsx';
import { SidebarCollapseControl } from './SidebarCollapseControl.tsx';
import { useSidebarCollapse } from './useSidebarCollapse.ts';
import { SidebarFrame } from './SidebarFrame.tsx';
import {
  CREATE_REQUISITION,
  destinationFor,
  isCurrentItem,
  PROCUREMENT_CONFIGURATION_PAGE,
  procurementConfigurationTab,
  referenceSidebarMenu,
} from './navGroups.ts';
import { budgetHolderBudgetSections } from '../../../config/navigation.ts';
import type { SidebarProps } from './types.ts';

const PANEL =
  'app-sidebar reference-sidebar fixed inset-y-0 left-0 z-30 grid grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-shell transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0';

/** One grouped sidebar for every role. Callers supply only permitted destinations. */
export function WorkspaceSidebar({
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
  showCreateRequisition,
  onCreateRequisition,
  onNeedHelp,
  showUserDirectory = false,
  profileName,
  profileRole,
  preview,
  badges = {},
}: SidebarProps) {
  const { collapsed, compact, toggleCollapsed, sidebarRef } = useSidebarCollapse(sidebar, () =>
    setSidebar(false),
  );
  const access = useContext(AccessContext);
  const showPersonalSettings = access
    ? access.profile.pages.includes('Personal settings')
    : role
      ? roleProfiles[role as PreviewRoleId]?.pages.includes('Personal settings') === true
      : true;
  const { overview, groups } = referenceSidebarMenu({
    role,
    items,
    requestItems,
    showDashboard,
    showCreateRequisition,
    showUserDirectory,
  });
  const [procurementTab, setProcurementTab] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('greenhill-admin-area') || '{}');
      return procurementConfigurationTab(saved.tab || '') || 'Purchase rules';
    } catch {
      return 'Purchase rules';
    }
  });
  useEffect(() => {
    const syncProcurementTab = (event: Event) => {
      const detail = (event as CustomEvent<{ area?: string; tab?: string }>).detail;
      if (detail?.area === 'policies') {
        setProcurementTab(procurementConfigurationTab(detail.tab || '') || 'Purchase rules');
      }
    };
    window.addEventListener('greenhill:admin-area', syncProcurementTab);
    return () => window.removeEventListener('greenhill:admin-area', syncProcurementTab);
  }, []);
  const [budgetTab, setBudgetTab] = useState(() => {
    try {
      const saved = sessionStorage.getItem('greenhill-budget-holder-tab');
      return budgetHolderBudgetSections.some((item) => item.label === saved) ? saved! : 'Allocated Budget';
    } catch {
      return 'Allocated Budget';
    }
  });
  useEffect(() => {
    const syncBudgetTab = (event: Event) => {
      const tab = (event as CustomEvent<{ tab?: string }>).detail?.tab;
      if (budgetHolderBudgetSections.some((item) => item.label === tab)) setBudgetTab(tab!);
    };
    window.addEventListener('greenhill:budget-tab', syncBudgetTab);
    return () => window.removeEventListener('greenhill:budget-tab', syncBudgetTab);
  }, []);
  const activeGroup =
    groups.find((group) =>
      group.items.some(({ label }) => isCurrentItem(page, label, procurementTab, budgetTab)),
    )?.title ||
    (role === 'system-admin' && page === PROCUREMENT_CONFIGURATION_PAGE
      ? groups.find((group) => group.title === 'Procurement')?.title
      : undefined) ||
    groups[0]?.title ||
    null;
  const [section, setSection] = useState<{ page: string; title: string | null }>({
    page,
    title: activeGroup,
  });
  const openGroup = section.page === page ? section.title : activeGroup;
  const groupId = useId();
  const go = (label: string) => {
    navigate(destinationFor(label));
    setSidebar(false);
  };
  return (
    <SidebarFrame
      open={sidebar}
      onClose={() => setSidebar(false)}
      collapsed={collapsed}
      sidebarRef={sidebarRef}
      className={`${PANEL} ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
    >
      <div className="sidebar-heading">
        <SidebarCollapseControl
          collapsed={collapsed}
          compact={compact}
          onToggle={toggleCollapsed}
        />
        <a
          className="brand"
          href="#"
          aria-label="GreenHill home"
          onClick={(event) => {
            event.preventDefault();
            go(overview?.label || groups[0]?.items[0]?.label || page);
          }}
        >
          <span className="requester-brand">
            <BrandLogo decorative />
            <span>
              <strong>GreenHill</strong>
              <small>PROCUREMENT</small>
            </span>
          </span>
        </a>
      </div>
      <nav className="sidebar-navigation requester-navigation" aria-label="Workspace navigation">
        <p className="requester-workspace-heading">
          {role === 'system-admin' ? 'ADMINISTRATION' : 'MY WORKSPACE'}
        </p>
        {overview && (
          <NavItem
            label={overview.displayLabel || overview.label}
            icon={overview.icon}
            current={isCurrentItem(page, overview.label)}
            count={badges[overview.label]}
            onClick={() => go(overview.label)}
          />
        )}
        {groups.map((group, index) => {
          const open = collapsed || openGroup === group.title;
          const controls = `${groupId}-category-${index}`;
          return (
            <section key={group.title} className="reference-nav-section">
              {!collapsed && (
                <NavGroupToggle
                  title={group.title}
                  controls={controls}
                  open={open}
                  onToggle={() => setSection({ page, title: open ? null : group.title })}
                />
              )}
              <div id={controls} className="reference-nav-items" hidden={!open}>
                {group.items.map(({ label, displayLabel, icon }) => {
                  const tab = group.title === 'Procurement' ? procurementConfigurationTab(label) : undefined;
                  return (
                    <NavItem
                      key={label}
                      label={displayLabel || label}
                      icon={icon}
                      count={badges[label]}
                      current={isCurrentItem(page, label, procurementTab, budgetTab)}
                      onClick={() => {
                        if (label === CREATE_REQUISITION) {
                          onCreateRequisition();
                          setSidebar(false);
                        } else if (role === 'system-admin' && tab) {
                          setProcurementTab(tab);
                          const detail = { area: 'policies', tab };
                          try {
                            sessionStorage.setItem('greenhill-admin-area', JSON.stringify(detail));
                          } catch {
                            /* Navigation still selects the existing module tab. */
                          }
                          window.dispatchEvent(new CustomEvent('greenhill:admin-area', { detail }));
                          navigate(PROCUREMENT_CONFIGURATION_PAGE);
                          setSidebar(false);
                        } else go(label);
                      }}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </nav>
      <div className="sidebar-footer">
        <SidebarAccount
          dark={dark}
          toggleTheme={toggleTheme}
          onSettings={showPersonalSettings ? () => go('Personal settings') : undefined}
          profileName={profileName}
          profileRole={profileRole}
          preview={preview}
        />
        <button
          type="button"
          className="shell-help"
          title="Help & support"
          aria-label="Help & support"
          onClick={() => {
            onNeedHelp();
            setSidebar(false);
          }}
        >
          <LuCircleHelp className="collapsed-help-icon" size={20} aria-hidden="true" />
          <span>Help & support</span>
        </button>
      </div>
    </SidebarFrame>
  );
}

function SidebarAccount({
  dark,
  toggleTheme,
  onSettings,
  profileName,
  profileRole,
  preview,
}: Pick<SidebarProps, 'dark' | 'toggleTheme' | 'profileName' | 'profileRole' | 'preview'> & {
  onSettings?: () => void;
}) {
  const sessionUser = useCurrentSessionUser();
  const [profile, setProfile] = useState(readUserProfile);
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);
  const name =
    sessionUser?.name ||
    (onSettings && (profile.fullName || profile.username)
      ? getProfileDisplayName(profile)
      : profileName || 'User');
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  async function signOut() {
    if (loggingOut) return;
    setError('');
    setLoggingOut(true);
    try {
      await logout();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign out. Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }
  return (
    <>
      <details className="requester-sidebar-account">
        <summary title="Account and appearance" aria-label="Account & appearance">
          <LuSettings size={17} aria-hidden="true" />
          <span>Account & appearance</span>
        </summary>
        <div className="requester-account-actions">
          <div className="reference-account-identity">
            <strong>{name}</strong>
            {profileRole && <small>{profileRole}</small>}
          </div>
          {preview}
          <button
            type="button"
            className="sidebar-theme-toggle"
            onClick={toggleTheme}
            aria-pressed={dark}
          >
            <LuMoon size={17} aria-hidden="true" />
            {dark ? 'Light mode' : 'Dark mode'}
          </button>
          {onSettings && (
            <button type="button" onClick={onSettings}>
              <LuSettings size={17} aria-hidden="true" />
              Personal settings
            </button>
          )}
          <button type="button" disabled={loggingOut} onClick={() => void signOut()}>
            <LuLogOut size={17} aria-hidden="true" />
            {loggingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </details>
      {error && (
        <p role="alert" className="sidebar-action-error">
          {error}
        </p>
      )}
    </>
  );
}
