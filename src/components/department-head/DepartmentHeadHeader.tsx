import type { ReactNode } from 'react';
import { LuBell, LuMenu } from 'react-icons/lu';
import { DepartmentHeadRolePreview } from './DepartmentHeadRolePreview.tsx';

interface DepartmentHeadHeaderProps {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearch?: (value: string) => void;
  onOpenMenu?: () => void;
  children?: ReactNode;
}

/** Shared Department Head top bar. Pages can supply search behavior and page-specific actions. */
export function DepartmentHeadHeader({
  searchPlaceholder = 'Search by name, request ID, supplier...',
  searchValue,
  onSearch,
  onOpenMenu,
  children,
}: DepartmentHeadHeaderProps) {
  return (
    <header className="purchase-topbar">
      {onOpenMenu && (
        <button className="department-head-menu-button" type="button" aria-label="Open navigation" onClick={onOpenMenu}>
          <LuMenu size={19} aria-hidden="true" />
        </button>
      )}
      <label className="purchase-global-search">
        <span className="sr-only">Search workspace</span>
        <input
          type="search"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={onSearch ? (event) => onSearch(event.target.value) : undefined}
        />
      </label>
      {children ?? (
        <>
          <DepartmentHeadRolePreview />
          <button className="purchase-bell" type="button" aria-label="Notifications">
            <LuBell size={17} />
          </button>
          <div className="purchase-top-profile">
            <span className="purchase-avatar">AT</span>
            <span>
              <strong>Angella Tendo</strong>
              <small>Department Head</small>
            </span>
          </div>
        </>
      )}
    </header>
  );
}
