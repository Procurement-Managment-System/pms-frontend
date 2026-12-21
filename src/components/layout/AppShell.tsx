import type { ComponentProps, ReactNode } from 'react';
import { OperationalPageAction } from './OperationalPageActionContext.ts';
import { Sidebar, type SidebarProps } from './sidebar/index.ts';
import { Header } from './Header.tsx';
import { useAccess } from '../../access/useAccess.ts';
import { usesNonApproverLayout } from '../../access/roleProfiles.ts';
import '../../styles/supplierStoreTheme.css';

interface AppShellProps {
  dark: boolean;
  sidebar: Omit<SidebarProps, 'look' | 'preview'>;
  header: ComponentProps<typeof Header>;
  children: ReactNode;
  overlays?: ReactNode;
}

/** Shared navigation and header shell for the standard user experience. */
export function AppShell({ dark, sidebar, header, children, overlays }: AppShellProps) {
  const { profile } = useAccess();
  const sharedLayout = usesNonApproverLayout(profile);
  const referenceNavigation =
    profile.id === 'general-user' ||
    (profile.id === 'system-admin' && sidebar.page === 'Dashboard');
  const destinations = [
    ...(sidebar.showDashboard ? [{ label: 'Dashboard', destination: 'Dashboard' }] : []),
    ...(sidebar.items ?? []).map(({ label, displayLabel }) => ({
      label: displayLabel || label,
      destination: label,
    })),
    ...(sidebar.requestItems ?? []).map(({ label, displayLabel }) => ({
      label: displayLabel || label,
      destination: label === 'Drafts' ? 'My Drafts' : label,
    })),
    ...(profile.pages.includes('Users & Permissions')
      ? [{ label: 'Users & permissions', destination: 'Users & Permissions' }]
      : []),
    // Catalogue is the first tab of Procurement configuration, so find it by its own name too.
    ...(profile.pages.includes('Procurement configuration')
      ? [{ label: 'Catalogue', destination: 'Procurement configuration' }]
      : []),
  ];
  return (
    <div
      className={`app app-shell reference-sidebar-shell reference-topbar-shell ${referenceNavigation ? 'reference-navigation' : ''} ${sharedLayout ? 'non-approver-shell' : 'operations-shell'} grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`}
      data-role={profile.id}
    >
      <Sidebar
        {...sidebar}
        role={profile.id}
        referenceNavigation={referenceNavigation}
        showUserDirectory={profile.pages.includes('Users & Permissions')}
        look={sharedLayout ? 'workspace' : 'operations'}
        preview={header.previewAction}
      />
      <div className="app-shell-content min-w-0">
        <Header
          {...header}
          dark={dark}
          toggleTheme={sidebar.toggleTheme}
          requesterDashboardSearch={profile.id === 'general-user' && sidebar.page === 'Dashboard'}
          navigationDestinations={destinations}
          action={
            profile.id === 'system-admin' && sidebar.page === 'Dashboard'
              ? undefined
              : header.action
          }
        />
        <OperationalPageAction.Provider
          value={
            !sharedLayout || (referenceNavigation && profile.id === 'system-admin')
              ? header.action
              : null
          }
        >
          {children}
        </OperationalPageAction.Provider>
      </div>
      {overlays}
    </div>
  );
}
