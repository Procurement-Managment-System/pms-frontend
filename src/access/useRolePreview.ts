import { useState } from 'react';
import { roleProfiles, type PreviewRoleId } from './roleProfiles.ts';
import { getPreviewUserId, setPreviewUserId } from './previewIdentity.ts';

const STORAGE_KEY = 'greenhill-dev-role-preview';

// Production role preview is an explicit UI-only opt-in for private demos.
// Backend identity preview remains restricted to Vite development mode.
const PREVIEW_ENABLED =
  Boolean(import.meta.env.DEV) || import.meta.env.VITE_ENABLE_ROLE_PREVIEW === 'true';

const REVIEWER_USER_ID = (
  import.meta.env.VITE_REVIEWER_USER_ID ?? import.meta.env.VITE_DEPT_HEAD_USER_ID ?? ''
).trim();

function applyIdentity(roleId: PreviewRoleId) {
  if (roleId !== 'reviewer') {
    setPreviewUserId('');
    return;
  }

  // Keep the Reviewer selected from the preview menu across page reloads.
  // Use the configured default only when no preview identity has been chosen.
  if (!import.meta.env.DEV) {
    setPreviewUserId('');
    return;
  }
  if (!getPreviewUserId() && REVIEWER_USER_ID) setPreviewUserId(REVIEWER_USER_ID);
}

function initialRole(): PreviewRoleId {
  if (typeof window === 'undefined') return 'system-admin';

  if (!PREVIEW_ENABLED) {
    setPreviewUserId('');

    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore unavailable session storage.
    }

    return 'system-admin';
  }

  const applyRoleIdentity = (roleId: PreviewRoleId) => {
    applyIdentity(roleId);
    return roleId;
  };

  const requestedRole = new URLSearchParams(window.location.search).get('previewRole');
  const canonicalRequestedRole = requestedRole === 'department-head' ? 'reviewer' : requestedRole;
  const matchedRole = Object.values(roleProfiles).find(
    (profile) => profile.id === canonicalRequestedRole,
  )?.id;
  if (matchedRole) return applyRoleIdentity(matchedRole);

  try {
    const storedRole = window.sessionStorage.getItem(STORAGE_KEY);
    const value = storedRole === 'department-head' ? 'reviewer' : storedRole as PreviewRoleId | null;
    return applyRoleIdentity(value && value in roleProfiles ? value : 'system-admin');
  } catch {
    applyIdentity('system-admin');
    return 'system-admin';
  }
}

/** Selects a dev/test persona; backend identity preview must also be explicitly enabled. */
export function useRolePreview() {
  const [roleId, setRoleId] = useState<PreviewRoleId>(initialRole);

  function selectRole(nextRole: PreviewRoleId) {
    setRoleId(nextRole);
    applyIdentity(nextRole);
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
