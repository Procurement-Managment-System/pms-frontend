import { useState } from 'react';
import { roleProfiles, type PreviewRoleId } from './roleProfiles.ts';

const STORAGE_KEY = 'greenhill-dev-role-preview';

function initialRole(): PreviewRoleId {
  if (!import.meta.env.DEV || typeof window === 'undefined') return 'system-admin';
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY) as PreviewRoleId | null;
    return value && value in roleProfiles ? value : 'system-admin';
  } catch {
    return 'system-admin';
  }
}

/** Development-only persona selection; it does not authenticate or authorize API calls. */
export function useRolePreview() {
  const [roleId, setRoleId] = useState<PreviewRoleId>(initialRole);

  function selectRole(nextRole: PreviewRoleId) {
    setRoleId(nextRole);
    if (!import.meta.env.DEV) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, nextRole);
    } catch {
      // The selection still applies for this page session if storage is unavailable.
    }
  }

  return {
    enabled: import.meta.env.DEV,
    profile: roleProfiles[roleId],
    selectRole,
  };
}
