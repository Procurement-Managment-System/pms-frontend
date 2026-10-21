import { createContext } from 'react';
import type { AccessProfile } from './roleProfiles.ts';

export interface AccessContextValue {
  profile: AccessProfile;
  isDevelopmentPreview: boolean;
}

export const AccessContext = createContext<AccessContextValue | null>(null);
