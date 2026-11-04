import { BrandIdentity } from '../brand/BrandIdentity.tsx';
import { useEffect, useState } from 'react';
import {
  LuChevronRight,
  LuChevronDown,
  LuChartColumn,
  LuCircleHelp,
  LuLayoutDashboard,
  LuLogOut,
  LuMoon,
  LuPackageCheck,
  LuSettings,
  LuUsers,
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
  procurementOfficerStyle?: boolean;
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
  procurementOfficerStyle = false,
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
    ['Finance Dashboard', 'Approval queue', 'Purchase orders'].includes(label),
  );
  const financeBudgetItems = items.filter(
    ({ label }) => !['Finance Dashboard', 'Approval queue', 'Purchase orders'].includes(label),
  );
  const financeBudgetNavigation = [{ label: 'Budgets', icon: LuWallet }];
  const financeOperationalItems = financeBudgetItems.filter(({ label }) => !['Budget availability', 'Request review', 'Delegation'].includes(label));
  const defaultGroup: NavigationGroup = isRequestPage || page === 'Create Requisition'
    ? 'requests'
    : procurementOfficerStyle
      ? page === 'Purchase Orders' ? 'purchase-orders' : 'procurement-workspace'
      : financeStyle
      ? 'finance-dashboard'
      : 'administration';
  const [openGroupState, setOpenGroupState] = useState<{
    page: string;
    group: NavigationGroup | null;
  }>({ page, group: defaultGroup });
  const [savedProfile, setSavedProfile] = useState(readUserProfile);
  useEffect(() => subscribeToUserProfile(() => setSavedProfile(readUserProfile())), []);
  const displayedProfileName = savedProfile.fullName || savedProfile.username
    ? getProfileDisplayName(savedProfile)
    : profileName;
  const openGroup = openGroupState.page === page ? openGroupState.group : defaultGroup;
  const toggleGroup = (group: NavigationGroup) =>
    setOpenGroupState({ page, group: toggleNavigationGroup(openGroup, group) });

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
        className={`app-sidebar ${executiveStyle ? 'app-sidebar--executive' : ''} ${activeModuleStyle ? 'app-sidebar--module-active' : ''} ${budgetHolderStyle ? 'app-sidebar--budget-holder' : ''} ${financeStyle ? 'app-sidebar--finance' : ''} ${procurementOfficerStyle ? 'app-sidebar--procurement' : ''} fixed inset-y-0 left-0 z-30 grid w-[240px] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-shell px-3 py-3 transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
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
                  {items.filter(({ label }) => label === 'Approval queue').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={20} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                  {items.filter(({ label }) => label === 'Incoming requests').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={20} aria-hidden="true" />
                      <span>Requests</span>
                    </button>
                  ))}
                  {items.filter(({ label }) => label === 'Purchase orders').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={20} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                  <p className="requester-workspace-heading">FINANCE</p>
                  <button type="button" className={`nav-item ${page === 'Budget availability' ? 'selected' : ''}`} onClick={() => navigate('Budget availability')}>
                    <LuWallet size={14} aria-hidden="true" />
                    <span>Budget</span>
                  </button>
                  {items.filter(({ label }) => label === 'Reports').map(({ label, icon: NavIcon }) => (
                    <button type="button" key={label} className={`nav-item ${page === label ? 'selected' : ''}`} onClick={() => navigate(label)}>
                      <NavIcon size={14} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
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
                          <span>{name === 'Requests' ? 'My Requests' : name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          ) : procurementOfficerStyle ? (
            <>
              <div id="procurement-main-navigation">
                {[
                  { label: 'DASHBOARD', page: 'Dashboard' },
                  { label: 'REQUISITIONS', page: 'Requisitions' },
                  { label: 'SOURCING', page: 'Sourcing & RFQs' },
                  { label: 'EVALUATION', page: 'Bid Evaluation' },
                  { label: 'COMMITTEE', page: null },
                  { label: 'SUPPLIERS', page: 'Supplier Management' },
                ].map(({ label, page: destination }) => {
                  const NavIcon = destination
                    ? items.find((item) => item.label === destination)?.icon
                    : LuUsers;
                  return (
                    <button key={label} type="button" disabled={!destination} className={`procurement-nav-item ${destination && page === destination ? 'selected' : ''} ${destination ? '' : 'is-unavailable'}`} onClick={() => destination && navigate(destination)}>
                      {NavIcon && <NavIcon size={15} aria-hidden="true" />}
                      <span>{label}</span>
                      <LuChevronRight className="procurement-nav-caret" size={12} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className={`procurement-nav-item procurement-nav-group ${page === 'Purchase Orders' ? 'section-active' : ''}`}
                aria-expanded={openGroup === 'purchase-orders'}
                aria-controls="purchase-orders-navigation"
                onClick={() => toggleGroup('purchase-orders')}
              >
                {items.find((item) => item.label === 'Purchase Orders')?.icon({ size: 15, 'aria-hidden': true })}
                <span>PURCHASE ORDERS</span>
                <LuChevronDown className={openGroup === 'purchase-orders' ? 'is-expanded' : ''} size={16} aria-hidden="true" />
              </button>
              {openGroup === 'purchase-orders' && (
                <div id="purchase-orders-navigation" className="procurement-order-links">
                  <button type="button" className={`procurement-nav-item procurement-nav-subitem ${page === 'Purchase Orders' ? 'selected' : ''}`} onClick={() => navigate('Purchase Orders')}>
                    {items.find((item) => item.label === 'Purchase Orders')?.icon({ size: 14, 'aria-hidden': true })}
                    <span>Purchase Order Management</span>
                  </button>
                  <button type="button" className="procurement-nav-item procurement-nav-subitem" onClick={() => navigate('Purchase Orders')}>
                    <LuFilePlus size={14} aria-hidden="true" />
                    <span>Create Purchase Order</span>
                  </button>
                  <button type="button" className="procurement-nav-item procurement-nav-subitem" onClick={() => navigate('Purchase Orders')}>
                    <LuPackageCheck size={14} aria-hidden="true" />
                    <span>Purchase Order Tracking</span>
                  </button>
                </div>
              )}
              <div id="procurement-secondary-navigation">
                {[
                  { label: 'DELIVERIES', page: 'Deliveries', icon: items.find((item) => item.label === 'Deliveries')?.icon },
                  { label: 'CONTRACTS', page: 'Contracts', icon: items.find((item) => item.label === 'Contracts')?.icon },
                  { label: 'REPORTS', page: 'Reports', icon: LuChartColumn },
                  { label: 'SETTINGS', page: 'Personal settings', icon: LuSettings },
                ].map(({ label, page: destination, icon: NavIcon }) => (
                  <button key={label} type="button" className={`procurement-nav-item ${page === destination ? 'selected' : ''}`} onClick={() => navigate(destination)}>
                    {NavIcon && <NavIcon size={15} aria-hidden="true" />}
                    <span>{label}</span>
                    <LuChevronRight className="procurement-nav-caret" size={12} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </>
          ) : financeStyle ? (
            <>
              <button
                type="button"
                className="nav-group-toggle"
                aria-expanded={openGroup === 'finance-dashboard'}
                aria-controls="finance-dashboard-navigation"
                onClick={() => toggleGroup('finance-dashboard')}
              >
                <span>MY WORKSPACE</span>
                <LuChevronDown
                  className={openGroup === 'finance-dashboard' ? 'is-expanded' : ''}
                  size={16}
                  aria-hidden="true"
                />
              </button>
              {openGroup === 'finance-dashboard' && (
                <div id="finance-dashboard-navigation">
                  <p className="requester-workspace-heading">MAIN</p>
                  {financeDashboardItems.map(({ label, icon: NavIcon }) => (
                    <button
                      key={label}
                      type="button"
                      className={`nav-item ${page === label ? 'selected' : ''}`}
                      onClick={() => navigate(label)}
                    >
                      <NavIcon size={20} aria-hidden="true" />
                      <span className="whitespace-nowrap leading-5" title={label}>
                        {label === 'Finance Dashboard' ? 'Overview' : label}
                      </span>
                    </button>
                  ))}
                  <p className="requester-workspace-heading">FINANCE</p>
                  {financeBudgetNavigation.map(({ label, icon: NavIcon }) => (
                    <button
                      key={label}
                      type="button"
                      className={`nav-item ${page === 'Budget availability' ? 'selected' : ''}`}
                      onClick={() => navigate('Budget availability')}
                    >
                      <NavIcon size={14} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                  {financeOperationalItems.map(({ label, icon: NavIcon }) => (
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
                {budgetHolderStyle ? 'Profile' : 'Personal settings'}
              </span>
            </button>
            {(budgetHolderStyle || financeStyle) && (
              <button onClick={onNeedHelp}>
                <span className="flex items-center gap-3">
                  <LuCircleHelp size={20} aria-hidden="true" />
                  Help &amp; Support
                </span>
              </button>
            )}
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
          {!executiveStyle && !budgetHolderStyle && !financeStyle && (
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
            <section className="budget-holder-sidebar-profile" aria-label="Signed-in user">
              <small>FINANCE</small>
              <strong>{displayedProfileName}</strong>
            </section>
          )}
        </div>
      </aside>
    </>
  );
}
