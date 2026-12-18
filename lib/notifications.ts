import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';

// Bildirim izni ister ve telefonun bildirim adresini (Expo push token) sunucuya kaydeder.
// Bildirimleri sunucu gönderir (supabase/schema.sql → notify_family). Uygulama açıkken bildirim
// gösterilmez; liste zaten canlı güncelleniyor.
export async function registerForPush() {
  // Android 13+: izin penceresi ancak bir bildirim kanalı varsa çıkar.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Alışveriş listesi',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('save_push_token', { push_token: token });
  if (error) throw error;
}
