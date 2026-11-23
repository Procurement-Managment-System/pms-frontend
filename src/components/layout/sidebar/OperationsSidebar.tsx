import { WorkspaceSidebar } from './WorkspaceSidebar.tsx';
import type { SidebarProps } from './types.ts';

/** Compatibility entry point; every role now shares one sidebar implementation. */
export function OperationsSidebar(props: SidebarProps) {
  return <WorkspaceSidebar {...props} />;
}
