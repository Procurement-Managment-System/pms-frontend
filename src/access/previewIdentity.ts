export const PREVIEW_USER_STORAGE_KEY = 'greenhill-dev-preview-user';

export function getPreviewUserId() {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(PREVIEW_USER_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setPreviewUserId(userId: string) {
  try {
    if (userId) window.sessionStorage.setItem(PREVIEW_USER_STORAGE_KEY, userId);
    else window.sessionStorage.removeItem(PREVIEW_USER_STORAGE_KEY);
  } catch {
    // Preview remains available for this navigation even if storage is blocked.
  }
}
