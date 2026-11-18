import { useEffect, useState } from 'react';

export type Language = 'en' | 'lg' | 'sw';

const LANGUAGE_STORAGE_KEY = 'gh-language';

/** Interface language (English, Luganda, Swahili), remembered in this browser. */
export function useLanguagePreference() {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return saved === 'lg' || saved === 'sw' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Language remains available for this session.
    }
  }, [language]);

  return { language, setLanguage };
}
