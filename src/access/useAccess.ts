import { useContext } from 'react';
import { can, type AccessCapability } from './roleProfiles.ts';
import { AccessContext } from './context.ts';

/** Shared access profile for screens; real authentication can replace its provider value later. */
export function useAccess() {
  const context = useContext(AccessContext);
  if (!context) throw new Error('useAccess must be used within AccessProvider.');

  return {
    ...context,
    canOpenPage: (page: string) => context.profile.pages.includes(page),
    hasCapability: (capability: AccessCapability) => can(context.profile, capability),
  };
}
