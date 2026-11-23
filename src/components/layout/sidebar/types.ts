import type { ReactNode } from 'react';
import type { NavigationItem } from '../../../config/navigation.ts';
import type { Navigate } from '../../../types';

/**
 * The two sidebar looks:
 * - `workspace`: System Admin, General User and Supplier (dashboard template A).
 * - `operations`: every other role, including the Department Head (template B).
 */
export type SidebarLook = 'workspace' | 'operations';

export interface SidebarProps {
  /** Opt into the approved shared navigation design during gradual rollout. */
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
  /** Operations look: fallback name when there is no signed-in or saved name. */
  profileName?: string;
  /** Operations look: the role shown under the account name. */
  profileRole?: string;
  showCreateRequisition: boolean;
  onCreateRequisition: () => void;
  onNeedHelp: () => void;
  /** Operations look: extra content at the top of the account menu (the role preview). */
  preview?: ReactNode;
  /** Operations look: counts shown next to items, keyed by item label. */
  badges?: Record<string, number>;
}

export interface SidebarGroup {
  title: string;
  items: NavigationItem[];
}
