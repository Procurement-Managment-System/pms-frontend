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
  return (
    <div
      className={`app app-shell ${sharedLayout ? 'non-approver-shell' : 'operations-shell'} grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`}
      data-role={profile.id}
    >
      <Sidebar
        {...sidebar}
        look={sharedLayout ? 'workspace' : 'operations'}
        preview={header.previewAction}
      />
      <div className="app-shell-content min-w-0">
        <Header {...header} />
        <OperationalPageAction.Provider value={sharedLayout ? null : header.action}>
          {children}
        </OperationalPageAction.Provider>
      </div>
      {overlays}
    </div>
  );
}
