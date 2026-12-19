import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';

import { DONE_VISIBILITY_MS, Item, ItemAction, Member, transitionFor } from '@/lib/items';
import { supabase } from '@/lib/supabase';

// Sunucudaki aile verisi. react-query sonucu hafızada tutar; değişiklikten sonra listeyi yeniden çeker.
const ITEMS_PAGE_SIZE = 500;

// Son gelen veri telefona da yazılır: uygulama çekmeyen bir yerde sıfırdan açılınca liste yine görünür.
// initialData ekranı hemen doldurur; internet varsa react-query arkasından yenisini çeker.
function saved<T>(key: string) {
  const read = () => {
    const raw = Storage.getItemSync(key);
    return raw ? (JSON.parse(raw) as { at: number; data: T }) : undefined;
  };
  return {
    initialData: () => read()?.data,
    initialDataUpdatedAt: () => read()?.at,
    save: (data: T) => {
      Storage.setItemSync(key, JSON.stringify({ at: Date.now(), data }));
      return data;
    },
  };
}

// Canlı güncelleme: ailenin ürün ya da üye tablosunda bir değişiklik olunca sunucu haber verir, liste yeniden çekilir.
// Supabase bu haberi aile kilitlerine (RLS) göre süzer: başka bir ailenin değişikliği buraya gelmez.
export function useLiveFamily(familyId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const filter = `family_id=eq.${familyId}`;
    const refetchAll = () => {
      queryClient.invalidateQueries({ queryKey: ['items', familyId] });
      queryClient.invalidateQueries({ queryKey: ['members', familyId] });
    };
    let firstJoin = true;
    const channel = supabase
      .channel(`family-${familyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter }, () =>
        queryClient.invalidateQueries({ queryKey: ['items', familyId] }))
      // Silme haberleri aileye göre süzülemiyor (Supabase sadece ürün kimliğini gönderir): kimlik bizim listemizdeyse yenile.
      // ponytail: her telefon bütün ailelerin silme haberini alır (sadece kimlik); çok kullanıcıda sunucu tarafı yayına geçilir.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'items' }, ({ old }) => {
        const items = queryClient.getQueryData<Item[]>(['items', familyId]);
        if (items?.some((item) => item.id === old.id)) queryClient.invalidateQueries({ queryKey: ['items', familyId] });
      })
      // Üye çıkarma da süzülmüyor: çıkan kişi bizim ailedeyse üyeler, ürünler ve (yenilenen) davet kodu yeniden çekilir.
      // Çıkarılan kişi kendisiyse liste ekranı bunu üyelerde kendini bulamayınca anlar (app/index.tsx).
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'members' }, ({ old }) => {
        const members = queryClient.getQueryData<Member[]>(['members', familyId]);
        if (!members?.some((m) => m.user_id === old.user_id)) return;
        refetchAll();
        queryClient.invalidateQueries({ queryKey: ['family', familyId] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter }, () =>
        queryClient.invalidateQueries({ queryKey: ['members', familyId] }))
      // Bağlantı kopup geri gelince kanal yeniden katılır; aradaki haberler kaçmış olabilir, liste yeniden çekilir.
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        if (!firstJoin) refetchAll();
        firstJoin = false;
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [familyId, queryClient]);
}

export function useItems(familyId: string) {
  const { save, ...initial } = saved<Item[]>(`cache:items:${familyId}`);
  return useQuery({
    queryKey: ['items', familyId],
    ...initial,
    queryFn: async ({ signal }) => {
      const cutoff = new Date(Date.now() - DONE_VISIBILITY_MS).toISOString();
      const items: Item[] = [];
      let total = Infinity;

      // İlk yanıttaki toplam sayı, sunucu istenenden kısa bir sayfa gönderse de devam etmemizi sağlar.
      while (items.length < total) {
        const offset = items.length;
        const { data, error, count } = await supabase
          .from('items')
          .select('*', offset === 0 ? { count: 'exact' } : undefined)
          .eq('family_id', familyId)
          .or(`status.neq.done,done_at.gt."${cutoff}"`)
          .order('created_at')
          .order('id')
          .range(offset, offset + ITEMS_PAGE_SIZE - 1)
          .abortSignal(signal);
        if (error) throw error;
        if (data.length === 0) break;
        items.push(...(data as Item[]));
        total = count ?? total;
      }

      return save(items);
    },
  });
}

// staleTime: veri bu süre boyunca taze sayılır; ekran yeniden açılınca tekrar çekilmez (wattupp'taki kalıp).
// Aşağı çekip yenileme (refetch) ve değişiklik sonrası yenileme (invalidate) bu süreyi beklemez.
export function useMembers(familyId: string) {
  const { save, ...initial } = saved<Member[]>(`cache:members:${familyId}`);
  return useQuery({
    queryKey: ['members', familyId],
    ...initial,
    staleTime: 30_000, // liste ve Aile ekranı aynı veriyi kullanıyor; her açılışta yeniden çekilmesin
    queryFn: async () => {
      const { data, error } = await supabase
        .from('members')
        .select('user_id, family_id, name, color_index')
        .eq('family_id', familyId)
        .order('created_at');
      if (error) throw error;
      return save(data as Member[]);
    },
  });
}

export function useInviteCode(familyId: string) {
  const { save, ...initial } = saved<string>(`cache:invite:${familyId}`);
  return useQuery({
    queryKey: ['family', familyId],
    ...initial,
    // Kod biri çıkarılınca değişir. Uygulama o sırada kapalıysa canlı haber gelmez; telefondaki kayıt eski kalır.
    // Bu yüzden 30 sn'den eskiyse Aile ekranı her açılışta yeniden çeker (üyelerle aynı kural).
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('families')
        .select('invite_code')
        .eq('id', familyId)
        .single();
      if (error) throw error;
      return save(data.invite_code as string);
    },
  });
}

// Üst üste dokunuşlarda liste, son işlem bitince bir kez yeniden çekilir. Erken çekilen liste,
// henüz kaydedilmemiş bir sonraki dokunuşun ekrandaki hâlini geri alırdı (react-query'nin önerdiği kalıp).
function refetchWhenLast(queryClient: ReturnType<typeof useQueryClient>, familyId: string) {
  const queryKey = ['items', familyId];
  if (queryClient.isMutating({ mutationKey: queryKey }) === 1) queryClient.invalidateQueries({ queryKey });
}

export function useAddItem(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['items', familyId],
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('items').insert({ family_id: familyId, name: name.trim() });
      if (error) throw error;
    },
    onSettled: () => refetchWhenLast(queryClient, familyId),
  });
}

export function useItemAction(familyId: string, me: string) {
  const queryClient = useQueryClient();
  const queryKey = ['items', familyId];
  return useMutation({
    mutationKey: queryKey,
    mutationFn: async ({ id, action }: { id: string; action: ItemAction }) => {
      const { from, patch } = transitionFor(action, me, new Date());
      // Ürün bu arada başkası tarafından değiştirildiyse hiçbir satır güncellenmez: kart eski yerine döner,
      // şerit "başkası değiştirdi" der (STALE). Sunucunun geçiş denetimi de aynı durumu bildirir.
      const { data, error } = await supabase.from('items').update(patch).eq('id', id).eq('status', from).select('id');
      if (error?.message === 'invalid_transition' || (!error && data.length === 0)) throw new Error(STALE);
      if (error) throw error;
    },
    // Kart sunucuyu beklemeden (her dokunuşta ~0,3–0,8 sn) hemen yeni bölümüne geçer.
    onMutate: async ({ id, action }) => {
      await queryClient.cancelQueries({ queryKey }); // yoldaki eski liste yeni hâlin üstüne yazmasın
      const previous = queryClient.getQueryData<Item[]>(queryKey);
      const { patch } = transitionFor(action, me, new Date());
      queryClient.setQueryData<Item[]>(queryKey, (items) =>
        items?.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
      return { previous };
    },
    // Kaydedilemediyse eski hâline döner. Sadece yeniden çekmeye güvenilmez: internet yoksa o da başarısız olur.
    onError: (_error, _variables, onMutateResult) => {
      queryClient.setQueryData(queryKey, onMutateResult?.previous);
    },
    onSettled: () => refetchWhenLast(queryClient, familyId),
  });
}

export const STALE = 'stale';

// Ürünün adını düzeltir (name) ya da siler (name: null). Sadece "Alınacak" ürünler; sunucu da aynı kuralı uygular.
export function useEditItem(familyId: string) {
  const queryClient = useQueryClient();
  const queryKey = ['items', familyId];
  return useMutation({
    mutationKey: queryKey,
    mutationFn: async ({ id, name }: { id: string; name: string | null }) => {
      const query = name === null ? supabase.from('items').delete() : supabase.from('items').update({ name });
      const { data, error } = await query.eq('id', id).eq('status', 'todo').select('id');
      // Bu arada biri "Ben alırım" dediyse ya da ürünü sildiyse hiçbir satır değişmez.
      if (error?.message === 'invalid_transition' || (!error && data.length === 0)) throw new Error(STALE);
      if (error) throw error;
    },
    onMutate: async ({ id, name }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Item[]>(queryKey);
      queryClient.setQueryData<Item[]>(queryKey, (items) =>
        name === null ? items?.filter((item) => item.id !== id) : items?.map((item) => (item.id === id ? { ...item, name } : item))
      );
      return { previous };
    },
    onError: (_error, _variables, onMutateResult) => {
      queryClient.setQueryData(queryKey, onMutateResult?.previous);
    },
    onSettled: () => refetchWhenLast(queryClient, familyId),
  });
}

// Başka bir üyeyi aileden çıkarır. Sunucu davet kodunu yeniler; çıkarılanın "Alıyorum"daki ürünleri Alınacak'a döner.
export function useRemoveMember(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.rpc('remove_member', { member_id: memberId });
      if (error) throw error;
    },
    onSettled: () => {
      for (const key of ['members', 'items', 'family']) queryClient.invalidateQueries({ queryKey: [key, familyId] });
    },
  });
}
