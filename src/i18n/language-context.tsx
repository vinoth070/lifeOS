import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { translations, type TranslationDict } from './index';
import type { Language } from '../types/lifeos';

const LANG_CACHE_KEY = 'lifeos_preferred_language';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{
  children: React.ReactNode;
  externalLanguage?: Language;
  onLanguageChange?: (lang: Language) => void;
}> = ({ children, externalLanguage, onLanguageChange }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const cached = window.localStorage.getItem(LANG_CACHE_KEY);
      if (cached === 'ta' || cached === 'en') return cached;
    }
    return 'en';
  });

  useEffect(() => {
    if (externalLanguage && externalLanguage !== language) {
      setLanguageState(externalLanguage);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LANG_CACHE_KEY, externalLanguage);
      }
    }
  }, [externalLanguage]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
    }
  }, [language]);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANG_CACHE_KEY, next);
    }
    onLanguageChange?.(next);
  };

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: translations[language],
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
