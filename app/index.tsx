import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddItemSheet } from '@/components/AddItemSheet';
import { ErrorView } from '@/components/ErrorView';
import { GroupHeader } from '@/components/GroupHeader';
import { ItemCard } from '@/components/ItemCard';
import { Magnet, magnetColor } from '@/components/Magnet';
import { colors, layout, pressedOpacity, radius, shadow, touch, type } from '@/constants/theme';
import { useAddItem, useItemAction, useItems, useMembers } from '@/hooks/useFamilyData';
import { isDuplicate, isVisible, Item, ItemStatus, Member } from '@/lib/items';
import { useSessionStore } from '@/store/sessionStore';

const SECTION_TITLES: Record<ItemStatus, string> = {
  todo: 'Alınacak',
  doing: 'Alıyorum',
  done: 'Alındı',
};

// Liste ekranı: 3 bölüm (boş bölüm gizlenir), sağ altta + butonu.
export default function ListScreen() {
  // Bu ekrana sadece üye girebilir (_layout.tsx'teki Stack.Protected).
  const member = useSessionStore((s) => s.member) as Member;
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(false);

  const itemsQuery = useItems(member.family_id);
  const membersQuery = useMembers(member.family_id);
  const addItem = useAddItem(member.family_id);
  const itemAction = useItemAction(member.family_id, member.user_id);

  const now = Date.now();
  const items = (itemsQuery.data ?? []).filter((item) => isVisible(item, now));
  const members = membersQuery.data ?? [];
  // Sıralama: sunucu eklenme sırasıyla getirir. Alındı'da en yeni üstte.
  // ponytail: tasarım Alıyorum'u üstlenme anına göre sıralıyor; claimed_at sütunu yok, şimdilik eklenme sırası.
  const sections = (['todo', 'doing', 'done'] as const)
    .map((status) => {
      const data = items.filter((item) => item.status === status);
      if (status === 'done') data.sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
      return { status, data };
    })
    .filter((section) => section.data.length > 0);

  const refresh = () => {
    itemsQuery.refetch();
    membersQuery.refetch();
  };

  // Canlı güncelleme 3. aşamada; o zamana kadar listeyi aşağı çekerek yenile.
  const refreshControl = (
    <RefreshControl
      refreshing={itemsQuery.isRefetching || membersQuery.isRefetching}
      onRefresh={refresh}
      tintColor={colors.navy}
    />
  );

  let content;
  if (itemsQuery.isPending) {
    content = <ActivityIndicator style={styles.flex} color={colors.navy} />;
  } else if (itemsQuery.isError && !itemsQuery.data) {
    content = <ErrorView message="Liste yüklenemedi. İnternet bağlantını kontrol et." onRetry={refresh} />;
  } else if (sections.length === 0) {
    content = (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.empty}
        refreshControl={refreshControl}
        alwaysBounceVertical>
        <EmptyState color={magnetColor(member.user_id, members)} />
      </ScrollView>
    );
  } else {
    content = (
      <SectionList<Item, { status: ItemStatus; data: Item[] }>
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index, section }) => (
          // Notlar arası 10; Alıyorum'da 12, çünkü mıknatıs notun üstüne taşar.
          <View style={index > 0 && { marginTop: section.status === 'doing' ? layout.noteGapMagnet : layout.noteGap }}>
            <ItemCard
              item={item}
              me={member.user_id}
              members={members}
              onAction={(action) => itemAction.mutate({ id: item.id, action })}
            />
          </View>
        )}
        renderSectionHeader={({ section }) => (
          <GroupHeader
            title={SECTION_TITLES[section.status]}
            count={section.data.length}
            note={section.status === 'done' ? '24 saatte kalkar' : undefined}
            style={[styles.groupHeader, section !== sections[0] && styles.groupGap]}
          />
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.listContent, { paddingBottom: layout.listEnd + insets.bottom }]}
        refreshControl={refreshControl}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + layout.headerTopExtra }]}>
        <Text style={styles.title} accessibilityRole="header">
          Evde Ne Lazım?
        </Text>
        {/* Tasarım dışı (Sena'nın isteği): tasarımdaki mıknatıs yığını yerine kişiler ikonu. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Aile, ${members.length} kişi`}
          onPress={() => router.push('/family')}
          style={({ pressed }) => [styles.familyButton, pressed && styles.pressed]}>
          <Feather name="users" size={22} color={colors.navy} />
        </Pressable>
      </View>

      {/* Tasarım dışı (Sena'nın isteği): ailede tek kişiyken davet kodunun yerini göster; biri katılınca kaybolur. */}
      {members.length === 1 && <InviteBanner />}

      {content}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ürün ekle"
        onPress={() => setAdding(true)}
        style={({ pressed }) => [styles.fab, { bottom: insets.bottom + layout.bottomExtra }, pressed && styles.pressed]}>
        <Feather name="plus" size={28} color={colors.onNavy} />
      </Pressable>

      <AddItemSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onAdd={(name) => {
          if (isDuplicate(name, items)) return false;
          addItem.mutate(name);
          return true;
        }}
      />
    </View>
  );
}

function InviteBanner() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Davet kodunun olduğu Aile ekranını açar"
      onPress={() => router.push('/family')}
      style={({ pressed }) => [styles.invite, pressed && styles.pressed]}>
      <View style={styles.inviteIcon}>
        <Feather name="user-plus" size={22} color={colors.navy} />
      </View>
      <View style={styles.inviteTexts}>
        <Text style={styles.inviteTitle}>Aileni davet et</Text>
        <Text style={styles.inviteText}>Davet kodunu paylaş, listeyi birlikte tutun.</Text>
      </View>
      <Feather name="chevron-right" size={22} color={colors.navy} />
    </Pressable>
  );
}

// Boş liste: kapıda boş bir not, tepesinde senin mıknatısın.
function EmptyState({ color }: { color: { bg: string; fg: string } }) {
  return (
    <>
      <View style={styles.emptyNote} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.emptyLine} />
        <View style={styles.emptyLine} />
        <View style={styles.emptyLine} />
        <View style={styles.emptyMagnet}>
          <Magnet size={36} color={color} />
        </View>
      </View>
      <View style={styles.emptyTexts}>
        <Text style={styles.emptyTitle}>Kapı boş, eksik yok.</Text>
        <Text style={styles.emptyText}>Bir şey bitince sağ alttaki + ile not bırak.</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.door },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: layout.screenX,
    paddingBottom: 12,
  },
  title: { ...type.screenTitle, color: colors.navy, flex: 1 },
  familyButton: {
    width: touch.headerButton,
    height: touch.headerButton,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    marginHorizontal: layout.screenX,
    marginBottom: 12,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 14,
    backgroundColor: colors.paper,
    borderRadius: radius.note,
    boxShadow: shadow.note,
  },
  inviteIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.round,
    backgroundColor: colors.navySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteTexts: { flex: 1, minWidth: 0, gap: 2 },
  inviteTitle: { ...type.label, color: colors.navy },
  inviteText: { ...type.helper, color: colors.muted },
  listContent: { paddingHorizontal: layout.screenX, paddingTop: 6 },
  groupHeader: { marginBottom: layout.headerToNotes },
  groupGap: { marginTop: layout.groupGap },
  empty: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingHorizontal: 40,
    paddingBottom: 140, // + butonunun üstünde ortalı dursun
  },
  emptyNote: {
    width: 120,
    height: 132,
    gap: 12,
    paddingTop: 46,
    paddingHorizontal: 18,
    backgroundColor: colors.paper,
    borderRadius: radius.note,
    boxShadow: shadow.noteLg,
    transform: [{ rotate: '-4deg' }],
  },
  emptyLine: { height: 2, backgroundColor: colors.line },
  emptyMagnet: { position: 'absolute', top: -14, left: 42 },
  emptyTexts: { gap: 8 },
  emptyTitle: { ...type.emptyTitle, color: colors.navy, textAlign: 'center' },
  emptyText: { ...type.body, color: colors.muted, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: layout.screenX,
    width: touch.fab,
    height: touch.fab,
    borderRadius: radius.round,
    backgroundColor: colors.navy,
    boxShadow: shadow.fab,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: pressedOpacity },
});
