import { create } from 'zustand';

import { Member } from '@/lib/items';
import { supabase } from '@/lib/supabase';

type SessionStore = {
  status: 'loading' | 'ready' | 'error';
  userId: string | null;
  member: Member | null; // null → Hoş geldin ekranı
  load: () => Promise<void>;
  createFamily: (name: string) => Promise<void>;
  joinFamily: (code: string, name: string) => Promise<void>;
};

// Telefonda kayıtlı oturum varsa onu kullanır; yoksa e-postasız (anonim) giriş yapar.
async function ensureSignedIn(): Promise<string> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  // Oturum okunamadıysa yeni kullanıcı açma: eski üyelik sahipsiz kalırdı.
  if (sessionError) throw sessionError;
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!signIn.user) throw new Error('sign_in_failed');
  return signIn.user.id;
}

export const useSessionStore = create<SessionStore>()((set) => ({
  status: 'loading',
  userId: null,
  member: null,

  load: async () => {
    set({ status: 'loading' });
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      // Oturum okunamadıysa (ör. internet yok) üyeyi Hoş geldin'e düşürme; hata ekranı göster.
      if (sessionError) throw sessionError;
      const userId = data.session?.user.id ?? null;
      let member: Member | null = null;
      if (userId) {
        const { data: row, error } = await supabase
          .from('members')
          .select('user_id, family_id, name')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        member = row;
      }
      set({ status: 'ready', userId, member });
    } catch {
      set({ status: 'error' });
    }
  },

  createFamily: async (name) => {
    const userId = await ensureSignedIn();
    const { data, error } = await supabase.rpc('create_family', { member_name: name });
    if (error) throw error;
    set({ userId, member: { user_id: userId, family_id: data.id, name: name.trim() } });
  },

  joinFamily: async (code, name) => {
    const userId = await ensureSignedIn();
    const { data, error } = await supabase.rpc('join_family', { code, member_name: name });
    if (error) throw error;
    // Yanlış kodda sunucu hata yerine boş döner (yanlış deneme sayılsın diye; bkz. schema.sql).
    if (!data?.id) throw new Error('invalid_code');
    set({ userId, member: { user_id: userId, family_id: data.id, name: name.trim() } });
  },
}));
