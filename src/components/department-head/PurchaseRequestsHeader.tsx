import { LuMenu } from 'react-icons/lu';
import { useDepartmentHeadPreviewControl } from '../../access/DepartmentHeadPreviewContext.ts';
import { RolePreviewControl } from '../../access/RolePreviewControl.tsx';
import { useRolePreview } from '../../access/useRolePreview.ts';
import { PurchaseRequestsNotifications } from './PurchaseRequestsNotifications.tsx';
import { PurchaseRequestsProfileMenu } from './PurchaseRequestsProfileMenu.tsx';

export function PurchaseRequestsHeader({ onOpenMenu, onNotice, onOpenProfile, searchValue = '', onSearch }: { onOpenMenu: () => void; onNotice: (message: string) => void; onOpenProfile: () => void; searchValue?: string; onSearch?: (value: string) => void }) {
  const previewControl = useDepartmentHeadPreviewControl();
  const rolePreview = useRolePreview();
  const fallbackPreviewControl = rolePreview.enabled ? (
    <RolePreviewControl
      value={rolePreview.profile.id}
      onChange={(roleId) => {
        rolePreview.selectRole(roleId);
        window.location.assign('/');
      }}
      className="department-head-role-preview"
    />
  ) : null;
  return <header className="purchase-topbar">
    <button className="dh-menu-button purchase-bell" type="button" aria-label="Open navigation" onClick={onOpenMenu}><LuMenu size={20} /></button>
    {onSearch && <label className="purchase-global-search dh-top-search"><span className="sr-only">Search workspace</span><input type="search" value={searchValue} onChange={(event) => onSearch(event.target.value)} placeholder="Search by name, request ID, supplier..." /></label>}
    {previewControl ?? fallbackPreviewControl}
    <div className="dh-header-actions">
      <PurchaseRequestsNotifications onNotice={onNotice} />
      <PurchaseRequestsProfileMenu onOpenProfile={onOpenProfile} />
    </div>
  </header>;
}
