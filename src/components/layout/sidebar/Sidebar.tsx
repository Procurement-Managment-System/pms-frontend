import { OperationsSidebar } from './OperationsSidebar.tsx';
import { WorkspaceSidebar } from './WorkspaceSidebar.tsx';
import type { SidebarProps } from './types.ts';

/**
 * The app's one sidebar, in two looks that share the frame, nav items, collapse control and
 * grouping rules (see ./navGroups.ts). The look follows the dashboard template:
 * `workspace` for System Admin, General User and Supplier; `operations` for everyone else.
 */
export function Sidebar({ look = 'workspace', ...props }: SidebarProps) {
  return look === 'operations' ? <OperationsSidebar {...props} /> : <WorkspaceSidebar {...props} />;
}
