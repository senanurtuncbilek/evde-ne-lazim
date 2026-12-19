import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from './i18n';
import { supabase } from './supabase';

// Bildirim izni ister ve telefonun bildirim adresini (Expo push token) sunucuya kaydeder.
// Bildirimleri sunucu gönderir (supabase/schema.sql → notify_family). Uygulama açıkken bildirim
// gösterilmez; liste zaten canlı güncelleniyor.
export async function registerForPush(lang: string) {
  // Android 13+: izin penceresi ancak bir bildirim kanalı varsa çıkar.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: i18n.t('push.channel'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('save_push_token', { push_token: token, push_lang: lang === 'en' ? 'en' : 'tr' });
  if (error) throw error;
}
