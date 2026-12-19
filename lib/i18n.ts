import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { en } from '@/locales/en';
import { tr } from '@/locales/tr';
import { useSettingsStore, type LanguageChoice } from '@/store/settingsStore';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof tr };
  }
}

// "Telefona göre": telefon Türkçeyse Türkçe, başka her dilde İngilizce.
function resolve(choice: LanguageChoice): 'tr' | 'en' {
  if (choice !== 'system') return choice;
  return getLocales()[0]?.languageCode === 'tr' ? 'tr' : 'en';
}

// wattupp'taki kalıp: i18next + react-i18next, metinler dil dosyalarında. Seçim değişince dil hemen değişir.
i18n.use(initReactI18next).init({
  resources: { tr: { translation: tr }, en: { translation: en } },
  lng: resolve(useSettingsStore.getState().language),
  fallbackLng: 'tr',
  initAsync: false,
  interpolation: { escapeValue: false }, // React zaten kaçışlıyor
});
useSettingsStore.subscribe((state) => {
  const language = resolve(state.language);
  if (i18n.language !== language) i18n.changeLanguage(language);
});

export default i18n;
