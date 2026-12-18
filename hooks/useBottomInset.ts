import { Platform } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

// Ekranın altındaki güvenli boşluk. Android'de klavye açıkken bu değer klavyeyi de içeriyor (ölçüldü: 24 → 336);
// pencere zaten klavye kadar küçüldüğü için içerik iki kez yukarı itiliyordu. Android'de açılıştaki (klavyesiz) değer kullanılır.
export function useBottomInset() {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'android' ? (initialWindowMetrics?.insets.bottom ?? insets.bottom) : insets.bottom;
}
