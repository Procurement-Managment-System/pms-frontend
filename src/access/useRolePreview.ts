import { useState } from 'react';
import { roleProfiles, type PreviewRoleId } from './roleProfiles.ts';
import { setPreviewUserId } from './previewIdentity.ts';

const STORAGE_KEY = 'greenhill-dev-role-preview';

// On in local dev, or on any deployment that sets VITE_ENABLE_ROLE_PREVIEW=true.
const PREVIEW_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_ROLE_PREVIEW === 'true';

function initialRole(): PreviewRoleId {
  if (!PREVIEW_ENABLED || typeof window === 'undefined') return 'system-admin';
  const requestedRole = new URLSearchParams(window.location.search).get('previewRole');
  const matchedRole = Object.values(roleProfiles).find(
    (profile) => profile.id === requestedRole,
  )?.id;
  if (matchedRole) return matchedRole;
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY) as PreviewRoleId | null;
    return value && value in roleProfiles ? value : 'system-admin';
  } catch {
    return 'system-admin';
  }
}

/** Persona selection for dev/test builds; it does not authenticate or authorize API calls. */
export function useRolePreview() {
  const [roleId, setRoleId] = useState<PreviewRoleId>(initialRole);

  function selectRole(nextRole: PreviewRoleId) {
    setRoleId(nextRole);
    if (nextRole !== 'department-head') setPreviewUserId('');
    if (!PREVIEW_ENABLED) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, nextRole);
    } catch {
      // The selection still applies for this page session if storage is unavailable.
    }
  }

  return {
    enabled: PREVIEW_ENABLED,
    profile: roleProfiles[roleId],
    selectRole,
  };
}
