import { useEffect, useRef, useState } from 'react';
import { LuPanelLeftClose, LuPanelLeftOpen } from 'react-icons/lu';

const storageKey = 'greenhill.pms.sidebar-collapsed';
const changeEvent = 'greenhill:sidebar-collapse';
const compactQuery = '(max-width: 1023px)';
function readCollapsed() {
  try { return window.localStorage.getItem(storageKey) === 'true'; }
  catch { return false; }
}

/** One preference and control for standard and Department Head workspaces. */
export function useSidebarCollapse(mobileOpen = false, onCloseMobile?: () => void) {
  const [collapsed, setCollapsed] = useState(() =>
    readCollapsed() || (typeof window !== 'undefined' && window.matchMedia(compactQuery).matches),
  );
  const sidebarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.matchMedia(compactQuery);
    // Collapse navigation before the dashboard loses its desktop layout.
    // Resizing must not overwrite the user's saved desktop preference.
    const resized = () => setCollapsed(viewport.matches || readCollapsed());
    viewport.addEventListener('change', resized);
    return () => viewport.removeEventListener('change', resized);
  }, []);
  useEffect(() => {
    const changed = (event: Event) => setCollapsed((event as CustomEvent<boolean>).detail);
    const stored = () => setCollapsed(readCollapsed() || window.matchMedia(compactQuery).matches);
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
  useEffect(() => {
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const labelLinks = () => sidebar.querySelectorAll<HTMLElement>('.nav-item, .sidebar-bottom button, .shell-help').forEach((link) => {
      if (!link.title) link.title = link.textContent?.replace(/\s+/g, ' ').trim() || '';
    });
    labelLinks();
    const observer = new MutationObserver(labelLinks);
    observer.observe(sidebar, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try { window.localStorage.setItem(storageKey, String(next)); } catch { /* This session still works without storage. */ }
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: next }));
  }
  return { collapsed, toggleCollapsed, sidebarRef };
}

export function SidebarCollapseControl({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  return <button type="button" className="sidebar-collapse-control" onClick={onToggle}
    aria-label={label} title={label} aria-expanded={!collapsed} aria-controls="workspace-sidebar">
    {collapsed ? <LuPanelLeftOpen size={20} aria-hidden="true" /> : <LuPanelLeftClose size={20} aria-hidden="true" />}
  </button>;
}
