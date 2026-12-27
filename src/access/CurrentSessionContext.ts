import { createContext, useContext } from 'react';
import type { AccessProfile } from './roleProfiles.ts';

export interface CurrentSessionUser {
  id: string;
  email: string;
  name: string;
  photo_url?: string;
  /** Role names, for display. Access is decided from `permissions` and `workspaces`. */
  roles: string[];
  /** The PMS permission codes the person holds (see `access/permissions.ts`). */
  permissions?: string[];
  /** The workspaces the backend assigns from those permissions, landing workspace first. */
  workspaces?: string[];
}

export const CurrentSessionContext = createContext<CurrentSessionUser | null>(null);

export function useCurrentSessionUser() {
  return useContext(CurrentSessionContext);
}

export const SessionWorkspaceContext = createContext<{
  profiles: AccessProfile[];
  select: (profileId: AccessProfile['id']) => void;
} | null>(null);
