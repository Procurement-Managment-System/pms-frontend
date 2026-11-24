import { useEffect, useRef, useState } from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

const storageKey = 'greenhill.pms.sidebar-collapsed';
const changeEvent = 'greenhill:sidebar-collapse';
const compactQuery = '(max-width: 1023px)';
function readCollapsed() {
  try {
    return window.localStorage.getItem(storageKey) === 'true';
  } catch {
    return false;
  }
}

/** One preference and control for standard and Department Head workspaces. */
export function useSidebarCollapse(mobileOpen = false, onCloseMobile?: () => void) {
  const [desktopCollapsed, setDesktopCollapsed] = useState(readCollapsed);
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(compactQuery).matches,
  );
  // Opening a small-screen drawer must not change the saved desktop preference.
  const collapsed = compact ? !mobileOpen : desktopCollapsed;
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.matchMedia(compactQuery);
    const resized = () => setCompact(viewport.matches);
    viewport.addEventListener('change', resized);
    return () => viewport.removeEventListener('change', resized);
  }, []);
  useEffect(() => {
    const changed = (event: Event) => setDesktopCollapsed((event as CustomEvent<boolean>).detail);
    const stored = () => setDesktopCollapsed(readCollapsed());
    window.addEventListener(changeEvent, changed);
    window.addEventListener('storage', stored);
    return () => {
      window.removeEventListener(changeEvent, changed);
      window.removeEventListener('storage', stored);
    };
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen, onCloseMobile]);
  function toggleCollapsed() {
    if (compact) {
      onCloseMobile?.();
      return;
    }
    const next = !desktopCollapsed;
    setDesktopCollapsed(next);
    try {
      window.localStorage.setItem(storageKey, String(next));
    } catch {
      /* This session still works without storage. */
    }
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: next }));
  }
  return { collapsed, compact, toggleCollapsed, sidebarRef };
}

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
