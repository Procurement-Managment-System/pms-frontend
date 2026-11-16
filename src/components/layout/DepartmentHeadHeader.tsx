import type { ReactNode } from 'react';
import { CatalogueCartButton } from '../procurement/CatalogueCart.tsx';
import { CreateRequestButton } from './CreateRequestButton.tsx';
import { LuMenu, LuSearch, LuSettings } from 'react-icons/lu';
import { PurchaseRequestsNotifications } from '../department-head/PurchaseRequestsNotifications.tsx';

const noAction = () => undefined;

export interface DepartmentHeadHeaderProps {
  showSearch?: boolean;
  showCreateRequest?: boolean;
  showSearchIcon?: boolean;
  alignControlsRight?: boolean;
  demoMode?: boolean;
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
  showCreateRequest = false,
  showSearchIcon = false,
  alignControlsRight = false,
  demoMode = false,
  searchValue,
  onSearch,
  onOpenMenu,
  onNotice = noAction,
  onOpenProfile = noAction,
  children,
}: DepartmentHeadHeaderProps) {
  return (
    <header className="department-head-header sticky top-0 z-20 flex h-14 min-w-0 items-center gap-3 border-b border-line bg-panel px-5 text-content max-[760px]:justify-between max-[760px]:px-3">
      {onOpenMenu && (
        <button
          className="sidebar-menu-button size-8 items-center justify-center rounded-md text-content hover:bg-table"
          type="button"
          aria-label="Open navigation"
          onClick={onOpenMenu}
        >
          <LuMenu size={19} aria-hidden="true" />
        </button>
      )}
      {showSearch && (
        <label className="mr-auto flex h-9 min-w-0 max-w-[560px] flex-1 items-center rounded-md border border-line bg-surface px-3 text-muted">
          <span className="sr-only">Search workspace</span>
          {showSearchIcon && <LuSearch className="mr-2 shrink-0" size={14} aria-hidden="true" />}
          <input
            className="h-full w-full min-w-0 bg-transparent text-xs text-content outline-none placeholder:text-subtle"
            type="search"
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={onSearch ? (event) => onSearch(event.target.value) : undefined}
          />
        </label>
      )}
      {showCreateRequest && <CreateRequestButton />}
      {children ?? (
        <div
          className={`department-head-header-actions flex shrink-0 items-center gap-3 ${alignControlsRight ? 'ml-auto' : ''}`}
        >
          <div className="relative flex shrink-0 items-center gap-3">
            <CatalogueCartButton onCheckout={() => window.location.assign('/department-head/create-request')} />
            <PurchaseRequestsNotifications onNotice={onNotice} enabled={!demoMode} />
            <button
              type="button"
              className="icon-button operations-settings-button"
              aria-label="Personal settings"
              onClick={onOpenProfile}
            >
              <LuSettings size={21} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
