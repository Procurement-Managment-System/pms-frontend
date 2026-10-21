import { useState } from 'react';
import { LuX } from 'react-icons/lu';

export function PurchaseRequestsProfileMenu({ onOpenProfile }: { onOpenProfile: () => void }) {
  const [open, setOpen] = useState(false);
  return <div className="dh-profile-container">
    <button className="purchase-top-profile" type="button" aria-label="Open user profile" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span className="purchase-avatar">AT</span><span><strong>Angella Tendo</strong><small>Department Head</small></span>
    </button>
    {open && <section className="dh-dropdown" aria-label="User profile">
      <div className="dh-dropdown-title"><span>Angella Tendo</span><button type="button" onClick={() => setOpen(false)} aria-label="Close profile"><LuX size={16} /></button></div>
      <p className="dh-profile-description">Department Head</p>
      <button type="button" className="dh-profile-action" onClick={() => { setOpen(false); onOpenProfile(); }}>View profile</button>
    </section>}
  </div>;
}
