import type { ReactNode, RefObject } from 'react';

/** The sidebar's outer frame: the small-screen backdrop and the panel. Shared by both looks. */
export function SidebarFrame({
  open,
  onClose,
  collapsed,
  sidebarRef,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  sidebarRef: RefObject<HTMLElement | null>;
  className: string;
  children: ReactNode;
}) {
  return (
    <>
      {open && (
        <button
          className="sidebar-backdrop fixed inset-0 z-25 bg-black/50"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        id="workspace-sidebar"
        ref={sidebarRef}
        className={className}
        data-collapsed={collapsed}
        data-mobile-open={open}
      >
        {children}
      </aside>
    </>
  );
}
