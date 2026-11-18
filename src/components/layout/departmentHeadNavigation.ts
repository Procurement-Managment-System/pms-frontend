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
