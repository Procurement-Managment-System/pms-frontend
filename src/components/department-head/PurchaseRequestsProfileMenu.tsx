import { useState } from 'react';
import { LuCircleUserRound, LuX } from 'react-icons/lu';

export function PurchaseRequestsProfileMenu({ onOpenProfile }: { onOpenProfile: () => void }) {
  const [open, setOpen] = useState(false);
  return <div className="relative">
    <button className="flex items-center gap-2.5 rounded-md text-left hover:bg-table" type="button" aria-label="Open user profile" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-table text-muted"><LuCircleUserRound size={17} aria-hidden="true" /></span><span className="max-[760px]:hidden"><strong className="block text-[11px] font-semibold text-content">Department Head</strong></span>
    </button>
    {open && <section className="absolute right-0 top-[calc(100%+12px)] z-[60] w-64 rounded-xl border border-line bg-panel text-content shadow-xl" aria-label="User profile">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-semibold"><span>Department Head</span><button className="rounded p-1 text-muted hover:bg-table" type="button" onClick={() => setOpen(false)} aria-label="Close profile"><LuX size={16} /></button></div>
      <p className="px-4 py-3 text-xs text-muted">Department Head</p>
      <button type="button" className="w-full px-4 py-3 text-left text-xs hover:bg-table" onClick={() => { setOpen(false); onOpenProfile(); }}>View profile</button>
    </section>}
  </div>;
}
