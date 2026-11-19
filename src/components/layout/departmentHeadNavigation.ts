import { createContext, useContext } from 'react';
import type { DepartmentHeadNavPage } from './DepartmentHeadSidebar.tsx';

/**
 * How a Department Head sidebar destination opens. The workspace provides it once, so pages no
 * longer translate sidebar clicks into their own callbacks.
 */
export const DepartmentHeadNavigationContext = createContext<
  ((page: DepartmentHeadNavPage) => void) | null
>(null);

export function useDepartmentHeadNavigation() {
  return useContext(DepartmentHeadNavigationContext);
}

/** What the shared top bar needs from the Department Head workspace. */
export interface DepartmentHeadTopBarActions {
  /** Opens a page by its access-profile name, as the top bar's search and menus do. */
  openPage: (page: string) => void;
  openRequest: (id: number) => void;
  openApprovalRequest: (id: number) => void;
  checkoutCart: () => void;
}

export const DepartmentHeadTopBarContext = createContext<DepartmentHeadTopBarActions | null>(null);

export function useDepartmentHeadTopBar() {
  return useContext(DepartmentHeadTopBarContext);
}
