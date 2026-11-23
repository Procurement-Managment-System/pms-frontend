import { WorkspaceSidebar } from './WorkspaceSidebar.tsx';
import type { SidebarProps } from './types.ts';

/** All roles share the grouped sidebar; legacy `look` props remain compatible. */
export function Sidebar(props: SidebarProps) {
  return <WorkspaceSidebar {...props} />;
}
