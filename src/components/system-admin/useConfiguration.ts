import { createContext, useContext } from 'react';
import type { AdminWorkspace } from '../../api/settings/systemSettings.ts';

export interface ConfigurationContextValue {
  data: AdminWorkspace;
  loading: boolean;
  busy: boolean;
  error: string;
  financialYear: number | undefined;
  setFinancialYear: (id: number | undefined) => void;
  reload: () => void;
  mutate: (action: () => Promise<unknown>) => Promise<boolean>;
}

export const ConfigurationContext = createContext<ConfigurationContextValue | null>(null);

export function useConfiguration() {
  const context = useContext(ConfigurationContext);
  if (!context) throw new Error('The admin workspace requires its configuration provider.');
  return context;
}
