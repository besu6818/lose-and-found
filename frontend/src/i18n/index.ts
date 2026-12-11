import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import am from './locales/am';
import om from './locales/om';

export const SUPPORTED_LANGUAGES = ['en', 'am', 'om'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const STORAGE_KEY = 'lf_lang';

export function storedLanguage(): SupportedLanguage {
    const value = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED_LANGUAGES.includes(value as SupportedLanguage) ? (value as SupportedLanguage) : 'en';
}

void i18n.use(initReactI18next).init({
    resources: {
        en: { translation: en },
        am: { translation: am },
        om: { translation: om },
    },
    lng: storedLanguage(),
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
});

export function setLanguage(language: SupportedLanguage): void {
    localStorage.setItem(STORAGE_KEY, language);
    void i18n.changeLanguage(language);
}

export default i18n;
