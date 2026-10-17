import { LuLayoutDashboard, LuLogOut, LuMoon, LuSettings,LuFilePlus } from 'react-icons/lu';
import { navigation } from '../../config/navigation';
import type { NavigationItem } from '../../config/navigation';
import type { Navigate } from '../../types';
import logo from '../../assets/greenhill-mark.svg';


interface SidebarProps {
  page: string;
  dark: boolean;
  sidebar: boolean;
  navigate: Navigate;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  items?: NavigationItem[];
  showCreateRequisition: boolean;
onCreateRequisition: () => void;
}

export function Sidebar({
  page,
  dark,
  sidebar,
  navigate,
  setSidebar,
  toggleTheme,
  items = navigation,
   showCreateRequisition,
  onCreateRequisition,
}: SidebarProps) {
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
        className={`fixed inset-y-0 left-0 z-30 w-[240px] overflow-hidden bg-shell px-3 py-3 transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <a className="brand" href="#" onClick={() => navigate('Dashboard')}>
          <img className="brand-logo" src={logo} alt="GreenHill PMS" />
          <div>
            <b>GreenHill PMS</b>
            <span>Smarter Procurement.</span>
          </div>
        </a>
        <nav>
          <button
            className={`nav-item ${page === 'Dashboard' ? 'selected' : ''}`}
            onClick={() => navigate('Dashboard')}
          >
            <LuLayoutDashboard size={20} aria-hidden="true" />
            Dashboard
          </button>
          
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
    <span className="whitespace-nowrap leading-5">
      Create Requisition
    </span>
  </button>
)}
          <p className="nav-label">ADMINISTRATION</p>
          {items.map(({ label: name, icon: NavIcon }) => {
            return (
              <button
                key={name}
                className={`nav-item ${page === name ? 'selected' : ''}`}
                onClick={() => navigate(name)}
              >
                <NavIcon size={20} aria-hidden="true" />
                <span className="whitespace-nowrap leading-5" title={name}>
                  {name}
                </span>
              </button>
            );
          })}
        </nav>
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
        {items.some((item) => item.label === 'Support & activity') && (
          <button className="shell-help" onClick={() => navigate('Support & activity')}>
            <strong>Need Help?</strong>
            <span>
              Contact our team to
              <br />
              get support
            </span>
          </button>
        )}
      </aside>
    </>
  );
}
