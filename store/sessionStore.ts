import Storage from 'expo-sqlite/kv-store';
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

// Üyelik telefona da yazılır: uygulama internetsiz açılınca son bilinen aileyle açılır (liste önbellekten gelir).
const MEMBER_KEY = 'cache:member';
function rememberMember(member: Member | null) {
  if (member) Storage.setItemSync(MEMBER_KEY, JSON.stringify(member));
  else Storage.removeItemSync(MEMBER_KEY);
}
function rememberedMember(): Member | null {
  const raw = Storage.getItemSync(MEMBER_KEY);
  return raw ? (JSON.parse(raw) as Member) : null;
}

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

export const useSessionStore = create<SessionStore>()((set, get) => ({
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
      rememberMember(member);
      set({ status: 'ready', userId, member });
    } catch {
      // Sunucuya ulaşılamadı: daha önce bir aileye girildiyse onunla devam et, yoksa hata ekranı.
      const member = rememberedMember();
      set(member ? { status: 'ready', userId: member.user_id, member } : { status: 'error' });
    }
  },

  createFamily: async (name) => {
    const userId = await ensureSignedIn();
    const { data, error } = await supabase.rpc('create_family', { member_name: name });
    // İlk deneme sunucuda başarılı olup cevabı yolda kaybolduysa kişi zaten üyedir: üyeliği sunucudan oku.
    if (error?.message === 'already_member') return get().load();
    if (error) throw error;
    const member = { user_id: userId, family_id: data.id, name: name.trim() };
    rememberMember(member);
    set({ userId, member });
  },

  joinFamily: async (code, name) => {
    const userId = await ensureSignedIn();
    const { data, error } = await supabase.rpc('join_family', { code, member_name: name });
    if (error?.message === 'already_member') return get().load();
    if (error) throw error;
    // Yanlış kodda sunucu hata yerine boş döner (yanlış deneme sayılsın diye; bkz. schema.sql).
    if (!data?.id) throw new Error('invalid_code');
    const member = { user_id: userId, family_id: data.id, name: name.trim() };
    rememberMember(member);
    set({ userId, member });
  },
}));
