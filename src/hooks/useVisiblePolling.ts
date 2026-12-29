import { useEffect, useRef } from 'react';

/** How often open pages refresh live lists such as notifications. */
export const LIVE_REFRESH_MS = 120_000;

/**
 * Calls `refresh` every `intervalMs` while the tab is visible. Hidden tabs do
 * not poll; when one becomes visible again it refreshes at once if a poll was
 * due, so returning to a tab still shows current data.
 */
export function useVisiblePolling(refresh: () => void, intervalMs = LIVE_REFRESH_MS, enabled = true) {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const run = () => { last = Date.now(); latest.current(); };
    const timer = window.setInterval(() => {
      if (!document.hidden) run();
    }, intervalMs);
    const onVisibility = () => {
      if (!document.hidden && Date.now() - last >= intervalMs) run();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, intervalMs]);
}
