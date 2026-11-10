import { createContext, useContext } from 'react';

export interface CurrentSessionUser {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

export const CurrentSessionContext = createContext<CurrentSessionUser | null>(null);

export function useCurrentSessionUser() {
  return useContext(CurrentSessionContext);
}
