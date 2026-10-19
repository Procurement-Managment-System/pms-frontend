import { createContext, useContext, type ReactNode } from 'react';
import { can, type AccessCapability, type AccessProfile } from './roleProfiles';

interface AccessContextValue {
  profile: AccessProfile;
  isDevelopmentPreview: boolean;
}

const AccessContext = createContext<AccessContextValue | null>(null);

export function AccessProvider({
  value,
  children,
}: {
  value: AccessContextValue;
  children: ReactNode;
}) {
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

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
