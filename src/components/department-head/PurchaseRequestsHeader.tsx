import { LuMenu } from 'react-icons/lu';
import { useDepartmentHeadPreviewControl } from '../../access/DepartmentHeadPreviewContext.ts';
import { PurchaseRequestsNotifications } from './PurchaseRequestsNotifications.tsx';
import { PurchaseRequestsProfileMenu } from './PurchaseRequestsProfileMenu.tsx';

export function PurchaseRequestsHeader({ onOpenMenu, onNotice, onOpenProfile }: { onOpenMenu: () => void; onNotice: (message: string) => void; onOpenProfile: () => void }) {
  const previewControl = useDepartmentHeadPreviewControl();
  return <header className="purchase-topbar">
    <button className="dh-menu-button purchase-bell" type="button" aria-label="Open navigation" onClick={onOpenMenu}><LuMenu size={20} /></button>
    {previewControl}
    <div className="dh-header-actions">
      <PurchaseRequestsNotifications onNotice={onNotice} />
      <PurchaseRequestsProfileMenu onOpenProfile={onOpenProfile} />
    </div>
  </header>;
}
