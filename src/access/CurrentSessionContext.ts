import { createContext, useContext } from 'react';
import type { AccessProfile } from './roleProfiles.ts';

export interface CurrentSessionUser {
  id: string;
  email: string;
  name: string;
  photo_url?: string;
  roles: string[];
  permissions?: string[];
}

export const CurrentSessionContext = createContext<CurrentSessionUser | null>(null);

export function useCurrentSessionUser() {
  return useContext(CurrentSessionContext);
}

export const SessionWorkspaceContext = createContext<{
  profiles: AccessProfile[];
  select: (profileId: AccessProfile['id']) => void;
} | null>(null);
