import Storage from 'expo-sqlite/kv-store';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type LanguageChoice = 'system' | 'tr' | 'en';

type SettingsStore = {
  theme: ThemeChoice;
  language: LanguageChoice;
  setTheme: (theme: ThemeChoice) => void;
  setLanguage: (language: LanguageChoice) => void;
};

// Görünüm ve dil seçimi telefonda saklanır (wattupp'taki themeStore/languageStore kalıbı).
// Depo senkron okunur: uygulama ilk karede doğru renk ve dille açılır.
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      theme: 'system',
      language: 'system',
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'settings',
      storage: createJSONStorage(() => ({
        getItem: (key) => Storage.getItemSync(key),
        setItem: (key, value) => Storage.setItemSync(key, value),
        removeItem: (key) => Storage.removeItemSync(key),
      })),
    }
  )
);

// Seçim telefona da söylenir: klavye ve sistem pencereleri aynı renge geçer, useColorScheme() seçimi döndürür.
const applyTheme = (theme: ThemeChoice) => Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
applyTheme(useSettingsStore.getState().theme);
useSettingsStore.subscribe((state) => applyTheme(state.theme));
