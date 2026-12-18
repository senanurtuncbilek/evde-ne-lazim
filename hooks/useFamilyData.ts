import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { DONE_VISIBILITY_MS, Item, ItemAction, Member, transitionFor } from '@/lib/items';
import { supabase } from '@/lib/supabase';

// Sunucudaki aile verisi. react-query sonucu hafızada tutar; değişiklikten sonra listeyi yeniden çeker.
const ITEMS_PAGE_SIZE = 500;

// Canlı güncelleme: ailenin ürün ya da üye tablosunda bir değişiklik olunca sunucu haber verir, liste yeniden çekilir.
// Supabase bu haberi aile kilitlerine (RLS) göre süzer: başka bir ailenin değişikliği buraya gelmez.
export function useLiveFamily(familyId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const filter = `family_id=eq.${familyId}`;
    const channel = supabase
      .channel(`family-${familyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter }, () =>
        queryClient.invalidateQueries({ queryKey: ['items', familyId] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter }, () =>
        queryClient.invalidateQueries({ queryKey: ['members', familyId] }))
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [familyId, queryClient]);
}

export function useItems(familyId: string) {
  return useQuery({
    queryKey: ['items', familyId],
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

      return items;
    },
  });
}

// staleTime: veri bu süre boyunca taze sayılır; ekran yeniden açılınca tekrar çekilmez (wattupp'taki kalıp).
// Aşağı çekip yenileme (refetch) ve değişiklik sonrası yenileme (invalidate) bu süreyi beklemez.
export function useMembers(familyId: string) {
  return useQuery({
    queryKey: ['members', familyId],
    staleTime: 30_000, // liste ve Aile ekranı aynı veriyi kullanıyor; her açılışta yeniden çekilmesin
    queryFn: async () => {
      const { data, error } = await supabase
        .from('members')
        .select('user_id, family_id, name')
        .eq('family_id', familyId)
        .order('created_at');
      if (error) throw error;
      return data as Member[];
    },
  });
}

export function useInviteCode(familyId: string) {
  return useQuery({
    queryKey: ['family', familyId],
    staleTime: Infinity, // davet kodu hiç değişmez
    queryFn: async () => {
      const { data, error } = await supabase
        .from('families')
        .select('invite_code')
        .eq('id', familyId)
        .single();
      if (error) throw error;
      return data.invite_code as string;
    },
  });
}

export function useAddItem(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await supabase.from('items').insert({ family_id: familyId, name: name.trim() });
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['items', familyId] }),
  });
}

export function useItemAction(familyId: string, me: string) {
  const queryClient = useQueryClient();
  const queryKey = ['items', familyId];
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: ItemAction }) => {
      const { from, patch } = transitionFor(action, me, new Date());
      // Ürün bu arada başkası tarafından değiştirildiyse hiçbir satır güncellenmez; liste yeniden çekilince görünür.
      const { error } = await supabase.from('items').update(patch).eq('id', id).eq('status', from);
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
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
}
