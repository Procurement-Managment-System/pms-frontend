import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import { useEffect, useState } from 'react';
import {
  LuChevronDown,
  LuCircleDollarSign,
  LuLayoutDashboard,
  LuLogOut,
  LuMoon,
  LuSettings,
  LuWallet,
} from 'react-icons/lu';
import { LuFilePlus } from 'react-icons/lu';
import {
  navigation,
  requestNavigation,
  toggleNavigationGroup,
  type NavigationGroup,
} from '../../config/navigation.ts';
import type { NavigationItem } from '../../config/navigation.ts';
import type { Navigate } from '../../types';
import { getProfileDisplayName, readUserProfile, subscribeToUserProfile } from '../../services/profileStore.ts';
interface SidebarProps {
  page: string;
  dark: boolean;
  sidebar: boolean;
  navigate: Navigate;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  items?: NavigationItem[];
  requestItems?: NavigationItem[];
  showDashboard?: boolean;
  primaryGroupLabel?: string;
  singleWorkspaceGroup?: boolean;
  executiveStyle?: boolean;
  financeStyle?: boolean;
  activeModuleStyle?: boolean;
  budgetHolderStyle?: boolean;
  profileName?: string;
  profileInitials?: string;
  profileRole?: string;
  showCreateRequisition: boolean;
  onCreateRequisition: () => void;
  onNeedHelp: () => void;
}

export function Sidebar({
  page,
  dark,
  sidebar,
  navigate,
  setSidebar,
  toggleTheme,
  items = navigation,
  requestItems = requestNavigation,
  showDashboard = true,
  primaryGroupLabel = 'ADMINISTRATION',
  singleWorkspaceGroup = false,
  executiveStyle = false,
  financeStyle = false,
  activeModuleStyle = false,
  budgetHolderStyle = false,
  profileName = 'GreenHill user',
  showCreateRequisition,
  onCreateRequisition,
  onNeedHelp,
}: SidebarProps) {
  const isRequestPage =
    page === 'My Drafts' || requestItems.some((item) => item.label === page) ||
    requestNavigation.some((item) => item.label === page);
  const financeDashboardItems = items.filter(({ label }) =>
    ['Finance Dashboard', 'Approval queue', 'Request review', 'Audit trail'].includes(label),
  );
  const financeBudgetItems = items.filter(
    ({ label }) => !['Finance Dashboard', 'Approval queue', 'Request review', 'Audit trail'].includes(label),
  );
  const defaultGroup: NavigationGroup = financeStyle
    ? financeDashboardItems.some(({ label }) => label === page)
      ? 'finance-dashboard'
      : 'finance-budget'
    : isRequestPage
      ? 'requests'
      : 'administration';
  const [openGroupState, setOpenGroupState] = useState<{
    page: string;
    group: NavigationGroup | null;
  }>({ page, group: defaultGroup });
  const [budgetOpen, setBudgetOpen] = useState(page === 'Budget availability');
  const [activeBudgetMetric, setActiveBudgetMetric] = useState<string | null>(null);
  const [savedProfile, setSavedProfile] = useState(readUserProfile);
  useEffect(() => subscribeToUserProfile(() => setSavedProfile(readUserProfile())), []);
  const displayedProfileName = savedProfile.fullName || savedProfile.username
    ? getProfileDisplayName(savedProfile)
    : profileName;
  const openGroup = openGroupState.page === page ? openGroupState.group : defaultGroup;
  const toggleGroup = (group: NavigationGroup) =>
    setOpenGroupState({ page, group: toggleNavigationGroup(openGroup, group) });
  const openBudgetMetric = (id: string) => {
    setActiveBudgetMetric(id);
    setBudgetOpen(true);
    navigate('Budget availability');
    const scrollWhenReady = (attempt = 0) => {
      const target = document.getElementById(`budget-holder-${id}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else if (attempt < 40) window.setTimeout(() => scrollWhenReady(attempt + 1), 100);
    };
    window.setTimeout(() => scrollWhenReady(), 80);
  };

  return (
    <>
      {sidebar && (
        <button
          className="fixed inset-0 z-25 bg-black/50 sm:hidden"
          aria-label="Close navigation"
          onClick={() => setSidebar(false)}
        />
      )}
      <aside
        className={`app-sidebar ${executiveStyle ? 'app-sidebar--executive' : ''} ${activeModuleStyle ? 'app-sidebar--module-active' : ''} ${budgetHolderStyle ? 'app-sidebar--budget-holder' : ''} fixed inset-y-0 left-0 z-30 grid w-[240px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-shell px-3 py-3 transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="sidebar-heading">
          {executiveStyle ? (
            <>
              <a
                className="brand executive-brand"
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  navigate(items[0]?.label ?? page);
                }}
              >
                <BrandIdentity />
              </a>
              {!financeStyle && (
                <section className="executive-sidebar-profile" aria-label="Signed-in user">
                  <span className="executive-sidebar-user">
                    <small>{primaryGroupLabel === 'FINANCE' ? 'FINANCE' : 'EXECUTIVE'}</small>
                    <strong>{displayedProfileName}</strong>
                  </span>
                </section>
              )}
            </>
          ) : budgetHolderStyle ? (
            <>
              <a
                className="brand"
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  navigate('Dashboard');
                }}
              >
                <BrandIdentity />
              </a>
            </>
          ) : (
            <a
              className="brand"
              href="#"
              onClick={(event) => {
                event.preventDefault();
                navigate(showDashboard ? 'Dashboard' : (items[0]?.label ?? page));
              }}
            >
              <BrandIdentity />
            </a>
          )}
        </div>
        <nav className="sidebar-navigation">
          {budgetHolderStyle ? (
            <>
              <button
                type="button"
                className="nav-group-toggle"
                aria-expanded={openGroup === 'administration'}
                aria-controls="budget-holder-workspace-navigation"
                onClick={() => toggleGroup('administration')}
              >
                <span>MY WORKSPACE</span>
                <LuChevronDown className={openGroup === 'administration' ? 'is-expanded' : ''} size={16} aria-hidden="true" />
              </button>
              {openGroup === 'administration' && (
                <div id="budget-holder-workspace-navigation">
                  <p className="requester-workspace-heading">MAIN</p>
                  {showDashboard && (
                    <button type="button" className={`nav-item ${page === 'Dashboard' ? 'selected' : ''}`} onClick={() => navigate('Dashboard')}>
                      <LuLayoutDashboard size={20} aria-hidden="true" />
                      <span>Overview</span>
                    </button>
                  )}
                  {items.filter(({ label }) => label !== 'Reports').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={20} aria-hidden="true" />
                      <span className="whitespace-nowrap leading-5" title={label}>{label}</span>
                    </button>
                  ))}
                  <p className="requester-workspace-heading">FINANCE</p>
                  {items.filter(({ label }) => label === 'Reports').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={20} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="nav-group-toggle"
                    aria-expanded={budgetOpen}
                    aria-controls="budget-holder-budget-navigation"
                    onClick={() => setBudgetOpen((open) => !open)}
                  >
                    <span>BUDGET</span>
                    <LuChevronDown className={budgetOpen ? 'is-expanded' : ''} size={16} aria-hidden="true" />
                  </button>
                  {budgetOpen && (
                    <div id="budget-holder-budget-navigation">
                      <button type="button" className={`nav-item ${page === 'Budget availability' && activeBudgetMetric === null ? 'selected' : ''}`} onClick={() => { setActiveBudgetMetric(null); navigate('Budget availability'); }}>
                        <LuWallet size={20} aria-hidden="true" />
                        <span>Budget availability</span>
                      </button>
                      {[
                        { id: 'total-allocation', label: 'Allocated' },
                        { id: 'committed', label: 'Committed' },
                        { id: 'available', label: 'Available' },
                        { id: 'utilization', label: 'Utilization' },
                      ].map(({ id, label }) => (
                        <button type="button" key={id} className={`nav-item ${activeBudgetMetric === id ? 'selected' : ''}`} onClick={() => openBudgetMetric(id)}>
                          <LuCircleDollarSign size={20} aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {(showCreateRequisition || requestItems.length > 0) && (
                <>
                  <button type="button" className="nav-group-toggle" aria-expanded={openGroup === 'requests'} aria-controls="requests-navigation" onClick={() => toggleGroup('requests')}>
                    <span>REQUESTS</span>
                    <LuChevronDown className={openGroup === 'requests' ? 'is-expanded' : ''} size={16} aria-hidden="true" />
                  </button>
                  {openGroup === 'requests' && (
                    <div id="requests-navigation">
                      {showCreateRequisition && (
                        <button type="button" className="nav-item" onClick={() => { onCreateRequisition(); setSidebar(false); }}>
                          <LuFilePlus size={20} aria-hidden="true" />
                          <span>Create Requisition</span>
                        </button>
                      )}
                      {requestItems.map(({ label: name, icon: NavIcon }) => (
                        <button key={name} className={`nav-item ${page === (name === 'Drafts' ? 'My Drafts' : name) ? 'selected' : ''}`} onClick={() => navigate(name === 'Drafts' ? 'My Drafts' : name)}>
                          <NavIcon size={20} aria-hidden="true" />
                          <span>{name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          ) : financeStyle ? (
            <div>
              <button
                type="button"
                className="nav-group-toggle"
                aria-expanded={openGroup === 'finance-dashboard'}
                aria-controls="finance-dashboard-navigation"
                onClick={() => toggleGroup('finance-dashboard')}
              >
                <span>DASHBOARD</span>
                <LuChevronDown
                  className={openGroup === 'finance-dashboard' ? 'is-expanded' : ''}
                  size={16}
                  aria-hidden="true"
                />
              </button>
              {openGroup === 'finance-dashboard' && (
                <div id="finance-dashboard-navigation">
                  {financeDashboardItems.map(({ label, icon: NavIcon }) => (
                    <button
                      key={label}
                      type="button"
                      className={`nav-item ${page === label ? 'selected' : ''}`}
                      onClick={() => navigate(label)}
                    >
                      <NavIcon size={20} aria-hidden="true" />
                      <span className="whitespace-nowrap leading-5" title={label}>
                        {label === 'Finance Dashboard' ? 'Dashboard' : label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="nav-group-toggle"
                aria-expanded={openGroup === 'finance-budget'}
                aria-controls="finance-budget-navigation"
                onClick={() => toggleGroup('finance-budget')}
              >
                <span>BUDGET</span>
                <LuChevronDown
                  className={openGroup === 'finance-budget' ? 'is-expanded' : ''}
                  size={16}
                  aria-hidden="true"
                />
              </button>
              {openGroup === 'finance-budget' && (
                <div id="finance-budget-navigation">
                  {financeBudgetItems.map(({ label, icon: NavIcon }) => (
                    <button
                      key={label}
                      type="button"
                      className={`nav-item ${page === label ? 'selected' : ''}`}
                      onClick={() => navigate(label)}
                    >
                      <NavIcon size={20} aria-hidden="true" />
                      <span className="whitespace-nowrap leading-5" title={label}>
                        {label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : executiveStyle ? (
            <>
              <div className="executive-navigation">
                {items.map(({ label: name, icon: NavIcon }) => {
                  const isDashboard = name === 'Executive Dashboard' || name === 'Finance Dashboard';
                  const visibleName = isDashboard ? 'Dashboard' : name;

                  return (
                    <button
                      key={name}
                      type="button"
                      className={`nav-item ${page === name ? 'selected' : ''} ${isDashboard && page === name ? 'dashboard-selected' : ''}`}
                      onClick={() => navigate(name)}
                    >
                      <NavIcon size={20} aria-hidden="true" />
                      <span>{visibleName}</span>
                    </button>
                  );
                })}
              </div>
              {requestItems.length > 0 && (
                <>
                  <button type="button" className="nav-group-toggle" aria-expanded={openGroup === 'requests'} aria-controls="requests-navigation" onClick={() => toggleGroup('requests')}>
                    <span>REQUESTS</span>
                    <LuChevronDown className={openGroup === 'requests' ? 'is-expanded' : ''} size={16} aria-hidden="true" />
                  </button>
                  {openGroup === 'requests' && (
                    <div id="requests-navigation">
                      {requestItems.map(({ label: name, icon: NavIcon }) => (
                        <button key={name} type="button" className={`nav-item ${page === (name === 'Drafts' ? 'My Drafts' : name) ? 'selected' : ''}`} onClick={() => navigate(name === 'Drafts' ? 'My Drafts' : name)}>
                          <NavIcon size={20} aria-hidden="true" />
                          <span>{name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          ) : singleWorkspaceGroup ? (
            <div className="requester-workspace-navigation">
              <p className="requester-workspace-heading">{primaryGroupLabel}</p>
              {showDashboard && (
                <button
                  type="button"
                  className={`nav-item ${page === 'Dashboard' ? 'selected' : ''}`}
                  onClick={() => navigate('Dashboard')}
                >
                  <LuLayoutDashboard size={20} aria-hidden="true" />
                  <span>Dashboard</span>
                </button>
              )}
              {items.map(({ label: name, icon: NavIcon }) => (
                <button
                  key={name}
                  type="button"
                  className={`nav-item ${page === name ? 'selected' : ''}`}
                  onClick={() => navigate(name)}
                >
                  <NavIcon size={20} aria-hidden="true" />
                  <span className="whitespace-nowrap leading-5" title={name}>{name}</span>
                </button>
              ))}
              {requestItems.map(({ label: name, icon: NavIcon }) => (
                <button
                  key={name}
                  type="button"
                  className={`nav-item ${page === (name === 'Drafts' ? 'My Drafts' : name) ? 'selected' : ''}`}
                  onClick={() => navigate(name === 'Drafts' ? 'My Drafts' : name)}
                >
                  <NavIcon size={20} aria-hidden="true" />
                  <span className="whitespace-nowrap leading-5" title={name}>
                    {name}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <>
              {(showDashboard || items.length > 0) && (
                <>
                  <button
                    type="button"
                    className="nav-group-toggle"
                    aria-expanded={openGroup === 'administration'}
                    aria-controls="administration-navigation"
                    onClick={() => toggleGroup('administration')}
                  >
                    <span>{primaryGroupLabel}</span>
                    <LuChevronDown
                      className={openGroup === 'administration' ? 'is-expanded' : ''}
                      size={16}
                      aria-hidden="true"
                    />
                  </button>
                  {openGroup === 'administration' && (
                    <div id="administration-navigation">
                      {showDashboard && (
                        <button
                          type="button"
                          className={`nav-item ${page === 'Dashboard' ? 'selected' : ''}`}
                          onClick={() => navigate('Dashboard')}
                        >
                          <LuLayoutDashboard size={20} aria-hidden="true" />
                          <span>Dashboard</span>
                        </button>
                      )}
                      {items.map(({ label: name, icon: NavIcon }) => (
                        <button
                          type="button"
                          key={name}
                          className={`nav-item ${page === name ? 'selected' : ''}`}
                          onClick={() => navigate(name)}
                        >
                          <NavIcon size={20} aria-hidden="true" />
                          <span className="whitespace-nowrap leading-5" title={name}>
                            {name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
              {(showCreateRequisition || requestItems.length > 0) && (
                <>
                  <button
                    type="button"
                    className="nav-group-toggle"
                    aria-expanded={openGroup === 'requests'}
                    aria-controls="requests-navigation"
                    onClick={() => toggleGroup('requests')}
                  >
                    <span>REQUESTS</span>
                    <LuChevronDown
                      className={openGroup === 'requests' ? 'is-expanded' : ''}
                      size={16}
                      aria-hidden="true"
                    />
                  </button>
                  {openGroup === 'requests' && (
                    <div id="requests-navigation">
                      {showCreateRequisition && (
                        <button
                          type="button"
                          className="nav-item"
                          onClick={() => {
                            onCreateRequisition();
                            setSidebar(false);
                          }}
                        >
                          <LuFilePlus size={20} aria-hidden="true" />
                          <span className="whitespace-nowrap leading-5">Create Requisition</span>
                        </button>
                      )}
                      {requestItems.map(({ label: name, icon: NavIcon }) => (
                        <button
                          key={name}
                          className={`nav-item ${page === (name === 'Drafts' ? 'My Drafts' : name) ? 'selected' : ''}`}
                          onClick={() => navigate(name === 'Drafts' ? 'My Drafts' : name)}
                        >
                          <NavIcon size={20} aria-hidden="true" />
                          <span className="whitespace-nowrap leading-5" title={name}>
                            {name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-bottom">
            <button onClick={() => toggleTheme()} aria-pressed={dark}>
              <span className="flex items-center gap-3">
                <LuMoon size={20} aria-hidden="true" />
                Dark Mode
              </span>
              <span className={`toggle ${dark ? 'on' : ''}`}>
                <i />
              </span>
            </button>
            <button onClick={() => navigate('Personal settings')}>
              <span className="flex items-center gap-3">
                <LuSettings size={20} aria-hidden="true" />
                Personal settings
              </span>
            </button>
            <button onClick={() => navigate('Log out')}>
              <span className="flex items-center gap-3">
                <LuLogOut size={20} aria-hidden="true" />
                Log out
              </span>
            </button>
          </div>
          {executiveStyle && !financeStyle && (
            <div className="executive-sidebar-status" role="status">
              <span aria-hidden="true" />
              Workspace connected
            </div>
          )}
          {!executiveStyle && (
            <button
              className="shell-help"
              onClick={() => {
                onNeedHelp();
                setSidebar(false);
              }}
            >
              <strong>Need Help?</strong>
              <span>
                Contact our team to
                <br />
                get support
              </span>
            </button>
          )}
          {budgetHolderStyle && (
            <section className="budget-holder-sidebar-profile" aria-label="Signed-in user">
              <small>BUDGET HOLDER</small>
              <strong>{displayedProfileName}</strong>
            </section>
          )}
          {financeStyle && (
            <section className="executive-sidebar-profile" aria-label="Signed-in user">
              <span className="executive-sidebar-user">
                <small>{primaryGroupLabel}</small>
                <strong>{profileName}</strong>
              </span>
            </section>
          )}
        </div>
      </aside>
    </>
  );
}
