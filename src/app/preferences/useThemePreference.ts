import { useEffect, useState } from 'react';

/** Shared with e2e/support/mockApi.ts (setTheme), which starts tests in a given theme. */
export const THEME_STORAGE_KEY = 'greenhill.pms.theme';
const LIGHT_DEFAULT_MIGRATION_KEY = 'greenhill.pms.theme-default-light-v1';

function readInitialTheme() {
  try {
    // Migrate old installations to light mode only when no preference was saved.
    if (window.localStorage.getItem(LIGHT_DEFAULT_MIGRATION_KEY) !== 'done') {
      if (window.localStorage.getItem(THEME_STORAGE_KEY) === null)
        window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
      window.localStorage.setItem(LIGHT_DEFAULT_MIGRATION_KEY, 'done');
    }
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

/**
 * Light/dark theme, remembered in this browser. One implementation for the main app and the
 * Department Head workspace (previously each had its own copy).
 */
export function useThemePreference() {
  const [dark, setDark] = useState(readInitialTheme);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // The theme still applies for this visit.
    }
  }, [dark]);

  const toggleTheme = () => setDark((current) => !current);
  return { dark, toggleTheme };
}
