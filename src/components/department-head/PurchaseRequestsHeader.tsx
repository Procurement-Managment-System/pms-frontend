import { LuMenu } from 'react-icons/lu';
import { DepartmentHeadRolePreview } from './DepartmentHeadRolePreview.tsx';
import { PurchaseRequestsNotifications } from './PurchaseRequestsNotifications.tsx';
import { PurchaseRequestsProfileMenu } from './PurchaseRequestsProfileMenu.tsx';

export function PurchaseRequestsHeader({
  onOpenMenu,
  onNotice,
  onOpenProfile,
  searchValue = '',
  onSearch,
}: {
  onOpenMenu: () => void;
  onNotice: (message: string) => void;
  onOpenProfile: () => void;
  searchValue?: string;
  onSearch?: (value: string) => void;
}) {
  return (
    <header className="purchase-topbar">
      <button
        className="dh-menu-button purchase-bell"
        type="button"
        aria-label="Open navigation"
        onClick={onOpenMenu}
      >
        <LuMenu size={20} />
      </button>
      {onSearch && (
        <label className="purchase-global-search dh-top-search">
          <span className="sr-only">Search workspace</span>
          <input
            type="search"
            value={searchValue}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search by name, request ID, supplier..."
          />
        </label>
      )}
      <DepartmentHeadRolePreview />
      <div className="dh-header-actions">
        <PurchaseRequestsNotifications onNotice={onNotice} />
        <PurchaseRequestsProfileMenu onOpenProfile={onOpenProfile} />
      </div>
    </header>
  );
}
