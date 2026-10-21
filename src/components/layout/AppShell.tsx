import type { ComponentProps, ReactNode } from 'react';
import { Sidebar } from './Sidebar.tsx';
import { Header } from './Header.tsx';

interface AppShellProps {
  dark: boolean;
  sidebar: ComponentProps<typeof Sidebar>;
  header: ComponentProps<typeof Header>;
  children: ReactNode;
  overlays?: ReactNode;
}

/** Shared navigation and header shell for the standard user experience. */
export function AppShell({ dark, sidebar, header, children, overlays }: AppShellProps) {
  return (
    <div
      className={`app app-shell grid grid-cols-1 sm:grid-cols-[max-content_minmax(0,1fr)] ${dark ? 'dark' : 'light'}`}
    >
      <Sidebar {...sidebar} />
      <div className="min-w-0">
        <Header {...header} />
        {children}
      </div>
      {overlays}
    </div>
  );
}
