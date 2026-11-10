import type { ComponentProps, ReactNode } from 'react';
import { Sidebar } from './Sidebar.tsx';
import { Header } from './Header.tsx';
import { useAccess } from '../../access/useAccess.ts';
import { usesNonApproverLayout } from '../../access/roleProfiles.ts';

interface AppShellProps {
  dark: boolean;
  sidebar: ComponentProps<typeof Sidebar>;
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
      data-workspace-role={profile.id}
      className={`app app-shell ${sharedLayout ? 'non-approver-shell' : ''} grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`}
    >
      <Sidebar
        {...sidebar}
        {...(sharedLayout
          ? {
              executiveStyle: false,
              budgetHolderStyle: false,
              financeStyle: false,
              activeModuleStyle: false,
              items: sidebar.items?.filter((item) => item.label !== 'Dashboard'),
            }
          : {})}
      />
      <div className="app-shell-content min-w-0">
        <Header {...header} />
        {children}
      </div>
      {overlays}
    </div>
  );
}
