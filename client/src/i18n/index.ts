import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { hi } from './hi';
import { mr } from './mr';

export type SupportedLang = 'en' | 'hi' | 'mr';

const savedLang = (typeof window !== 'undefined'
  ? localStorage.getItem('waterwatch_lang')
  : null) as SupportedLang | null;

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    mr: { translation: mr },
  },
  lng: savedLang && ['en', 'hi', 'mr'].includes(savedLang) ? savedLang : 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: SupportedLang) {
  i18n.changeLanguage(lang);
  if (typeof window !== 'undefined') {
    localStorage.setItem('waterwatch_lang', lang);
    document.documentElement.lang = lang;
  }
}

export default i18n;
