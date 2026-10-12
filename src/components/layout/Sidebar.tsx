import { GraduationCap, LayoutDashboard, LogOut, Moon, Settings } from 'lucide-react';
import { navigation } from '../../config/navigation';
import type { Navigate } from '../../types';

interface SidebarProps {
  page: string;
  dark: boolean;
  sidebar: boolean;
  navigate: Navigate;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
}

export function Sidebar({ page, dark, sidebar, navigate, setSidebar, toggleTheme }: SidebarProps) {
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
        className={`fixed inset-y-0 left-0 z-30 w-max min-w-[240px] overflow-hidden bg-shell px-3.5 py-4 transition-transform sm:sticky sm:top-0 sm:h-screen sm:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <a className="brand" href="#" onClick={() => navigate('Dashboard')}>
          <div className="crest">
            <GraduationCap size={29} />
            <span>GHS</span>
          </div>
          <div>
            <b>GREENHILL</b>
            <strong>SCHOOLS</strong>
          </div>
        </a>
        <nav>
          <button
            className={`nav-item ${page === 'Dashboard' ? 'selected' : ''}`}
            onClick={() => navigate('Dashboard')}
          >
            <LayoutDashboard size={19} aria-hidden="true" />
            Dashboard
          </button>
          <p className="nav-label my-3 px-3 text-xs font-semibold tracking-wider">ADMINISTRATION</p>
          {navigation.map(({ label: name, icon: Icon }) => {
            return (
              <button
                key={name}
                className={`nav-item  min-h-10 w-full px-3 py2 text-sm${page === name ? 'selected' : ''}`}
                onClick={() => navigate(name)}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="whitespace-nowrap leading-5">{name}</span>
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom mt-auto shrink-0 pt-3">
          <button onClick={() => toggleTheme()} aria-pressed={dark}>
            <span className="flex items-center gap-3">
              <Moon size={19} aria-hidden="true" />
              Dark Mode
            </span>
            <span className={`toggle ${dark ? 'on' : ''}`}>
              <i />
            </span>
          </button>
          <button onClick={() => navigate('Personal settings')}>
            <span className="flex items-center gap-3">
              <Settings size={19} aria-hidden="true" />
              Personal settings
            </span>
          </button>
          <button onClick={() => navigate('Log out')}>
            <span className="flex items-center gap-3">
              <LogOut size={19} aria-hidden="true" />
              Log out
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
