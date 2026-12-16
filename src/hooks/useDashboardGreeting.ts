import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { formatGreeting } from '../lib/format/index.ts';
import { useCurrentTime } from './useCurrentTime.ts';

export function useDashboardGreeting(fallbackName?: string) {
  const user = useCurrentSessionUser();
  const now = useCurrentTime();
  return formatGreeting(now, user?.name.trim() || fallbackName);
}
