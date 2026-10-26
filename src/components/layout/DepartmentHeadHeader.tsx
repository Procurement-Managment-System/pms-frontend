import type { ReactNode } from 'react';
import { LuMenu } from 'react-icons/lu';
import { DepartmentHeadRolePreview } from '../department-head/DepartmentHeadRolePreview.tsx';
import { PurchaseRequestsNotifications } from '../department-head/PurchaseRequestsNotifications.tsx';
import { PurchaseRequestsProfileMenu } from '../department-head/PurchaseRequestsProfileMenu.tsx';

const noAction = () => undefined;

export interface DepartmentHeadHeaderProps {
  showSearch?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearch?: (value: string) => void;
  onOpenMenu?: () => void;
  onNotice?: (message: string) => void;
  onOpenProfile?: () => void;
  children?: ReactNode;
}

/** Shared Department Head top bar with the same role, notification, and profile controls. */
export function DepartmentHeadHeader({
  searchPlaceholder = 'Search by name, request ID, supplier...',
  showSearch = true,
  searchValue,
  onSearch,
  onOpenMenu,
  onNotice = noAction,
  onOpenProfile = noAction,
  children,
}: DepartmentHeadHeaderProps) {
  return (
    <header className="purchase-topbar">
      {onOpenMenu && (
        <button className="dh-menu-button purchase-bell department-head-menu-button" type="button" aria-label="Open navigation" onClick={onOpenMenu}>
          <LuMenu size={19} aria-hidden="true" />
        </button>
      )}
      {showSearch && (
        <label className="purchase-global-search dh-top-search">
          <span className="sr-only">Search workspace</span>
          <input
            type="search"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={onSearch ? (event) => onSearch(event.target.value) : undefined}
          />
        </label>
      )}
      {children ?? (
        <>
          <DepartmentHeadRolePreview />
          <div className="dh-header-actions">
            <PurchaseRequestsNotifications onNotice={onNotice} />
            <PurchaseRequestsProfileMenu onOpenProfile={onOpenProfile} />
          </div>
        </>
      )}
    </header>
  );
}
