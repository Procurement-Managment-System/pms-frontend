import type { ReactNode } from 'react';
import type { NavigationItem } from '../../../config/navigation.ts';
import type { Navigate } from '../../../types';

/** Compatibility hints for callers; both now render the same grouped sidebar. */
export type SidebarLook = 'workspace' | 'operations';

export interface SidebarProps {
  /** Legacy compatibility flag; all sidebars now use the shared reference design. */
  referenceNavigation?: boolean;
  showUserDirectory?: boolean;
  look?: SidebarLook;
  /** The signed-in role's access profile id (for example `store-manager`). Decides the grouping. */
  role?: string;
  page: string;
  dark: boolean;
  /** Whether the sidebar is open on small screens. */
  sidebar: boolean;
  navigate: Navigate;
  setSidebar: (open: boolean) => void;
  toggleTheme: () => void;
  items?: NavigationItem[];
  requestItems?: NavigationItem[];
  showDashboard?: boolean;
  /** Fallback name when there is no signed-in or saved name. */
  profileName?: string;
  /** The role shown under the account name. */
  profileRole?: string;
  showCreateRequisition: boolean;
  onCreateRequisition: () => void;
  onNeedHelp: () => void;
  /** Extra content at the top of the account menu (the role preview). */
  preview?: ReactNode;
  /** Counts shown next to items, keyed by item label. */
  badges?: Record<string, number>;
}

export interface SidebarGroup {
  title: string;
  items: NavigationItem[];
}
