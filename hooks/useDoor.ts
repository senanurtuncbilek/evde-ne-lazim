import { useColorScheme } from 'react-native';

import { doorThemes } from '@/constants/theme';

// Kapının renkleri. Kullanıcının seçimi store/settingsStore.ts'te telefona söylendiği için
// useColorScheme() zaten seçimi ("Telefona göre" ise telefonun ayarını) döndürür.
export function useDoor() {
  return doorThemes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
