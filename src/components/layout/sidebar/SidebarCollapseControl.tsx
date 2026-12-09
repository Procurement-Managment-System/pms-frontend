import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export function SidebarCollapseControl({
  collapsed,
  compact = false,
  onToggle,
}: {
  collapsed: boolean;
  compact?: boolean;
  onToggle: () => void;
}) {
  const label = compact ? 'Close sidebar' : collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return (
    <button
      type="button"
      className="sidebar-collapse-control"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-expanded={!collapsed}
      aria-controls="workspace-sidebar"
    >
      {collapsed ? (
        <LuChevronRight size={16} aria-hidden="true" />
      ) : (
        <LuChevronLeft size={16} aria-hidden="true" />
      )}
    </button>
  );
}
