import { useEffect, useState } from 'react';
import { LuX } from 'react-icons/lu';
import { getProfileDisplayName, getProfileInitials, readUserProfile, subscribeToUserProfile } from '../../services/profileStore.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';

export function PurchaseRequestsProfileMenu({ onOpenProfile }: { onOpenProfile: () => void }) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(readUserProfile);
  const sessionUser = useCurrentSessionUser();
  useEffect(() => subscribeToUserProfile(() => setProfile(readUserProfile())), []);
  const displayName = sessionUser?.name?.trim() || getProfileDisplayName(profile);
  const displayEmail = sessionUser?.email || profile.username || profile.email || profile.role || 'Profile details not set';
  const initials = sessionUser
    ? displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
    : getProfileInitials(profile);
  return <div className="relative">
    <button className="flex items-center gap-2.5 rounded-md text-left hover:bg-table" type="button" aria-label="Open user profile" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-table text-[10px] font-semibold text-muted" aria-hidden="true">{initials || 'DH'}</span><span className="max-[760px]:hidden"><strong className="block text-[11px] font-semibold text-content">{displayName}</strong></span>
    </button>
    {open && <section className="absolute right-0 top-[calc(100%+12px)] z-[60] w-64 rounded-xl border border-line bg-panel text-content shadow-xl" aria-label="User profile">
      <div className="flex items-center justify-between border-b border-line px-4 py-3 text-sm font-semibold"><span>{displayName}</span><button className="rounded p-1 text-muted hover:bg-table" type="button" onClick={() => setOpen(false)} aria-label="Close profile"><LuX size={16} /></button></div>
      <p className="px-4 py-3 text-xs text-muted">{displayEmail}</p>
      <button type="button" className="w-full px-4 py-3 text-left text-xs hover:bg-table" onClick={() => { setOpen(false); onOpenProfile(); }}>View profile</button>
    </section>}
  </div>;
}
