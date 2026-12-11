import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { DONE_VISIBILITY_MS, Item, ItemAction, Member, transitionFor } from '@/lib/items';
import { supabase } from '@/lib/supabase';

// Sunucudaki aile verisi. react-query sonucu hafızada tutar; değişiklikten sonra listeyi yeniden çeker.
const ITEMS_PAGE_SIZE = 500;

function showSaveError() {
  Alert.alert('Kaydedilemedi', 'İnternet bağlantını kontrol edip tekrar dene.');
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

export function useMembers(familyId: string) {
  return useQuery({
    queryKey: ['members', familyId],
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
    onError: showSaveError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['items', familyId] }),
  });
}

export function useItemAction(familyId: string, me: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: ItemAction }) => {
      const { from, patch } = transitionFor(action, me, new Date());
      // Ürün bu arada başkası tarafından değiştirildiyse hiçbir satır güncellenmez; liste yeniden çekilince görünür.
      const { error } = await supabase.from('items').update(patch).eq('id', id).eq('status', from);
      if (error) throw error;
    },
    onError: showSaveError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['items', familyId] }),
  });
}
