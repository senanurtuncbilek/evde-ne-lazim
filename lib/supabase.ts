import { createClient } from '@supabase/supabase-js';
import Storage from 'expo-sqlite/kv-store';
import { AppState } from 'react-native';

// Değerler .env.local'dan gelir (git'e girmez). Publishable anahtar herkese açık olacak şekilde tasarlanmıştır;
// asıl koruma veritabanındaki kilitlerdir (supabase/schema.sql).
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('.env.local içinde EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY olmalı.');
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    // SDK 53'te oturumu telefonda saklamanın yolu expo-sqlite/kv-store (SDK 53 dokümanı).
    storage: Storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Telefonda kütüphane uygulamanın önde olup olmadığını bilemez; oturumu sadece öndeyken yenilesin
// (supabase auth-js'in startAutoRefresh açıklamasındaki React Native örneği). Dosya bir kez yüklendiği için bir kez kaydolur.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
