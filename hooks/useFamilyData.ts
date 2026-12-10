import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { Item, ItemAction, Member, transitionFor } from '@/lib/items';
import { supabase } from '@/lib/supabase';

// Sunucudaki aile verisi. react-query sonucu hafızada tutar; değişiklikten sonra listeyi yeniden çeker.

function showSaveError() {
  Alert.alert('Kaydedilemedi', 'İnternet bağlantını kontrol edip tekrar dene.');
}

export function useItems(familyId: string) {
  return useQuery({
    queryKey: ['items', familyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('items')
        .select('*')
        .eq('family_id', familyId)
        .order('created_at');
      if (error) throw error;
      return data as Item[];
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
