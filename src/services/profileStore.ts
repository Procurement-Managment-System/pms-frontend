export type UserProfile = {
  username: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  department: string;
  campus: string;
  role: string;
  photoUrl?: string;
};

const PROFILE_STORAGE_KEY = 'gh-profile';
const PROFILE_CHANGE_EVENT = 'greenhill:profile-changed';

export const emptyUserProfile: UserProfile = {
  username: '',
  fullName: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: '',
  campus: '',
  role: '',
  photoUrl: '',
};

export function readUserProfile(): UserProfile {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(PROFILE_STORAGE_KEY) ?? 'null');
    if (!value || typeof value !== 'object') return emptyUserProfile;
    const saved = value as Partial<UserProfile> & { mobile?: string };
    return {
      ...emptyUserProfile,
      ...saved,
      phone: saved.phone || saved.mobile || '',
    };
  } catch {
    return emptyUserProfile;
  }
}

export function saveUserProfile(profile: Partial<UserProfile>) {
  const current = readUserProfile();
  const next = { ...current, ...profile };
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
  return next;
}

export function subscribeToUserProfile(onChange: () => void) {
  window.addEventListener(PROFILE_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(PROFILE_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function getProfileDisplayName(profile: UserProfile) {
  return profile.fullName.trim() || profile.username.trim() || profile.email.trim() || 'Department Head';
}

export function getProfileInitials(profile: UserProfile) {
  const name = getProfileDisplayName(profile);
  if (name === 'Department Head') return 'DH';
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length > 1
    ? `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
}
