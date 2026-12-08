import { create } from 'zustand';
import { SupportedLanguage, TRANSLATIONS, translateErrorMessage } from '../i18n/translations';

const LANG_STORAGE_KEY = 'mcaet_portal_language';

function readStoredLanguage(): SupportedLanguage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const val = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (val === 'hi' || val === 'en') {
        return val;
      }
    }
  } catch {
    // Ignore storage unavailability in non-browser/test environments
  }
  return 'en';
}

interface I18nState {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  toggleLanguage: () => void;
}

export const useI18nStore = create<I18nState>((set, get) => ({
  language: readStoredLanguage(),
  setLanguage: (lang: SupportedLanguage) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      }
    } catch {
      // Ignore
    }
    set({ language: lang });
  },
  toggleLanguage: () => {
    const next: SupportedLanguage = get().language === 'en' ? 'hi' : 'en';
    get().setLanguage(next);
  },
}));

export function translateKey(language: SupportedLanguage, key: string, fallback?: string): string {
  return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || fallback || key;
}

export function useT() {
  const language = useI18nStore(s => s.language);
  const setLanguage = useI18nStore(s => s.setLanguage);
  const toggleLanguage = useI18nStore(s => s.toggleLanguage);

  return {
    language,
    setLanguage,
    toggleLanguage,
    t: (key: string, fallback?: string) => translateKey(language, key, fallback),
    tErr: (msg: string) => translateErrorMessage(msg, language),
  };
}
