import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, type Palette } from '@/constants/theme';

// Seçili renk takımı. Kullanıcının seçimi store/settingsStore.ts'te telefona söylendiği için
// useColorScheme() zaten seçimi ("Telefona göre" ise telefonun ayarını) döndürür.
export function useColors(): Palette {
  return palettes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

// Stiller renk takımına göre bir kez kurulur; takım değişince yeniden.
export function useStyles<T>(make: (colors: Palette) => T): T {
  const colors = useColors();
  return useMemo(() => make(colors), [make, colors]);
}
