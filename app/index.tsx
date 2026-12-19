import { Feather } from '@expo/vector-icons';
import { useNetInfo } from '@react-native-community/netinfo';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ActivityIndicator, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddItemSheet } from '@/components/AddItemSheet';
import { Button } from '@/components/Button';
import { ErrorView } from '@/components/ErrorView';
import { GroupHeader } from '@/components/GroupHeader';
import { ItemCard } from '@/components/ItemCard';
import { layout, pressedOpacity, radius, type Palette, type } from '@/constants/theme';
import { useColors, useStyles } from '@/hooks/useColors';
import { STALE, useAddItem, useEditItem, useItemAction, useItems, useLiveFamily, useMembers } from '@/hooks/useFamilyData';
import { isDuplicate, isVisible, Item, ItemStatus, Member } from '@/lib/items';
import { registerForPush } from '@/lib/notifications';
import { useSessionStore } from '@/store/sessionStore';

// Rive'da hazırlanan 22 kare, altı sütunlu tek bir görsele yerleştirildi.
const MAGNET_FRAME = { width: 105, height: 97, columns: 6, rows: 4, count: 22 };
const magnetSprite = require('../assets/images/kapi-miknatisi.webp');

type ListSection = { status: ItemStatus; data: Item[] };

export default function ListScreen() {
  // Bu ekrana yalnızca aile üyeleri girebilir (_layout.tsx).
  const member = useSessionStore((s) => s.member) as Member;
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const reduceMotion = useReducedMotion();
  const frame = useSharedValue(0);
  const spritePosition = useAnimatedStyle(() => {
    const index = Math.floor(frame.value);
    return {
      transform: [
        { translateX: -(index % MAGNET_FRAME.columns) * MAGNET_FRAME.width },
        { translateY: -Math.floor(index / MAGNET_FRAME.columns) * MAGNET_FRAME.height },
      ],
    };
  });

  useLiveFamily(member.family_id);
  const itemsQuery = useItems(member.family_id);
  const membersQuery = useMembers(member.family_id);
  const addItem = useAddItem(member.family_id);
  const itemAction = useItemAction(member.family_id, member.user_id);
  const editItem = useEditItem(member.family_id);
  const offline = useNetInfo().isConnected === false; // henüz bilinmiyorsa (null) bağlı sayılır
  const reload = useSessionStore((s) => s.load);

  // Sunucudan gelen üye listesinde ben yoksam aileden çıkarılmışım: oturumu yeniden oku, Hoş geldin açılır.
  useEffect(() => {
    if (membersQuery.isFetchedAfterMount && !membersQuery.data?.some((m) => m.user_id === member.user_id)) reload();
  }, [membersQuery.isFetchedAfterMount, membersQuery.data, member.user_id, reload]);

  // Liste ilk açıldığında bildirim izni istenir. Olmazsa (izin yok, simülatör, Android'de Expo Go) uygulama çalışmaya devam eder.
  // Dil değişince adres yeniden kaydedilir: sunucu bildirimi o dilde yazar.
  useEffect(() => {
    registerForPush(i18n.language).catch((error) => console.warn('Bildirim kaydı yapılamadı:', error?.message ?? error));
  }, [i18n.language]);

  // 24 saat, listenin sunucudan geldiği andan sayılır (sunucu da o anda süzer).
  // Date.now() ekran her çizildiğinde farklı sonuç verirdi; React buna izin vermiyor.
  const now = itemsQuery.dataUpdatedAt;
  const items = (itemsQuery.data ?? []).filter((item) => isVisible(item, now));
  const members = membersQuery.data ?? [];
  const remaining = items.filter((item) => item.status === 'todo').length;
  // Alınacak ve Alıyorum eklenme sırasıyla gösterilir. Alındı'da en yeni üstte.
  const sections = (['todo', 'doing', 'done'] as const)
    .map((status) => {
      const data = items.filter((item) => item.status === status);
      if (status === 'done') data.sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''));
      return { status, data };
    })
    .filter((section) => section.data.length > 0);

  const playMagnet = () => {
    if (reduceMotion) return;
    cancelAnimation(frame);
    frame.value = 0;
    frame.value = withTiming(MAGNET_FRAME.count - 1, { duration: 700, easing: Easing.linear });
  };

  // Bağlantı gidince eldeki liste ekranda kalır (markette çekmese de okunur); sorunu bu şerit söyler.
  const problem = offline
    ? t('list.offline')
    : itemAction.error?.message === STALE || editItem.error?.message === STALE
      ? t('list.stale')
      : addItem.isError || itemAction.isError || editItem.isError
        ? t('common.saveFailed')
        : itemsQuery.isRefetchError || membersQuery.isRefetchError
          ? t('list.refreshFailed')
          : null;
  useEffect(() => {
    if (problem) AccessibilityInfo.announceForAccessibility(problem); // ekran okuyucu da duysun
  }, [problem]);

  const refresh = () => {
    addItem.reset(); // eski "Kaydedilemedi" yeni denemede silinir
    itemAction.reset();
    editItem.reset();
    itemsQuery.refetch();
    membersQuery.refetch();
  };

  const refreshControl = (
    <RefreshControl
      refreshing={itemsQuery.isRefetching || membersQuery.isRefetching}
      onRefresh={refresh}
      tintColor={colors.navy}
      colors={[colors.navy]}
    />
  );

  const goToFamily = () => router.push('/family');
  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.title} accessibilityRole="header" accessibilityLabel={t('list.titleA11y')}>
            {t('list.title')}
          </Text>
          <Text style={styles.heroCount}>{t('list.remaining', { count: remaining })}</Text>
        </View>
        <View style={styles.artwork} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.sprite, spritePosition]}>
            <Image source={magnetSprite} style={styles.sprite} contentFit="fill" allowDownscaling={false} />
          </Animated.View>
        </View>
      </View>
      {members.length === 1 && <InviteBanner onPress={goToFamily} />}
    </View>
  );

  let content;
  if (itemsQuery.isPending) {
    content = <ActivityIndicator style={styles.flex} color={colors.navy} />;
  } else if (itemsQuery.isError && !itemsQuery.data) {
    content = <ErrorView message={t('list.loadFailed')} onRetry={refresh} />;
  } else if (sections.length === 0) {
    content = (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.listContent, styles.emptyContent]}
        refreshControl={refreshControl}
        alwaysBounceVertical>
        {listHeader}
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t('list.emptyTitle')}</Text>
          <Text style={styles.emptyText}>{t('list.emptyText')}</Text>
        </View>
      </ScrollView>
    );
  } else {
    content = (
      <SectionList<Item, ListSection>
        sections={sections}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        renderItem={({ item, index, section }) => (
          <View
            style={section.status === 'todo'
              ? [styles.todoSurface, index === section.data.length - 1 && styles.todoBottom]
              : index > 0 && styles.noteGap}>
            <ItemCard
              item={item}
              me={member.user_id}
              members={members}
              disabled={offline}
              onEdit={() => {
                editItem.reset();
                setEditing(item);
              }}
              onAction={(action) => {
                addItem.reset(); // yeni bir işlem eski "Kaydedilemedi" uyarısını siler
                editItem.reset();
                itemAction.mutate({ id: item.id, action }, { onSuccess: playMagnet });
              }}
            />
          </View>
        )}
        renderSectionHeader={({ section }) => (
          <View style={[section !== sections[0] && styles.groupGap, section.status === 'todo' && styles.todoTop]}>
            <GroupHeader
              title={t(`list.${section.status}`)}
              count={section.data.length}
              note={section.status === 'done' ? t('list.doneNote') : undefined}
              style={styles.groupHeader}
            />
          </View>
        )}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        refreshControl={refreshControl}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + layout.headerTopExtra }]}>
        <View style={styles.brand}>
          <View style={styles.brandIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Feather name="file-text" size={16} color={colors.onNavy} />
          </View>
          <Text style={styles.brandText}>Eve Ne Lazım?</Text>
        </View>
        <Button
          label={t('list.family')}
          icon="users"
          variant="soft"
          style={styles.familyButton}
          accessibilityLabel={members.length ? t('list.familyA11y', { count: members.length }) : t('list.family')}
          onPress={goToFamily}
        />
      </View>

      {problem && (
        <View style={styles.problem}>
          <Feather name={offline ? 'wifi-off' : 'alert-circle'} size={16} color={colors.danger} />
          <Text style={styles.problemText}>{problem}</Text>
        </View>
      )}

      {content}

      <View style={[styles.footer, { paddingBottom: insets.bottom + layout.bottomExtra }]}>
        <Button label={t('list.addItem')} icon="plus" size="lg" disabled={offline} onPress={() => setAdding(true)} />
      </View>

      <AddItemSheet
        visible={adding}
        saving={addItem.isPending}
        failed={addItem.isError}
        onClose={() => {
          addItem.reset(); // pencere kapanınca hata listeye taşınmasın
          setAdding(false);
        }}
        onAdd={(name, close) => {
          if (isDuplicate(name, items)) return false;
          itemAction.reset();
          editItem.reset();
          // Pencere ancak kayıt başarılı olunca kapanır; olmazsa yazılan ad kaybolmaz.
          addItem.mutate(name, {
            onSuccess: () => {
              playMagnet();
              close();
            },
          });
          return true;
        }}
      />

      {editing && (
        <AddItemSheet
          visible
          initialName={editing.name}
          saving={editItem.isPending}
          failed={false}
          onClose={() => setEditing(null)}
          onAdd={(name, close) => {
            const trimmed = name.trim();
            if (trimmed === editing.name) {
              close();
              return true;
            }
            if (isDuplicate(trimmed, items.filter((item) => item.id !== editing.id))) return false;
            // Liste hemen değişir; kaydedilemezse eski ada döner ve şerit söyler.
            editItem.mutate({ id: editing.id, name: trimmed });
            close();
            return true;
          }}
          onDelete={() => {
            editItem.mutate({ id: editing.id, name: null });
            setEditing(null);
          }}
        />
      )}
    </View>
  );
}

function InviteBanner({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('list.inviteHint')}
      onPress={onPress}
      style={({ pressed }) => [styles.invite, pressed && styles.pressed]}>
      <View style={styles.inviteIcon}>
        <Feather name="user-plus" size={18} color={colors.navy} />
      </View>
      <View style={styles.inviteTexts}>
        <Text style={styles.inviteTitle}>{t('list.inviteTitle')}</Text>
        <Text style={styles.inviteText}>{t('list.inviteText')}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.navy} />
    </Pressable>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, width: '100%', maxWidth: 580, alignSelf: 'center', backgroundColor: colors.door },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: layout.screenX },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy },
  brandText: { ...type.brand, color: colors.navy, flexShrink: 1 },
  familyButton: { backgroundColor: colors.paperSoft, flexShrink: 1 },
  listContent: { paddingHorizontal: layout.screenX, paddingBottom: 12 },
  listHeader: { gap: 10, marginBottom: 12 },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 14, paddingBottom: 2 },
  heroCopy: { flex: 1, minWidth: 0, gap: 6 },
  title: { ...type.listTitle, color: colors.navy },
  heroCount: { ...type.person, color: colors.muted },
  artwork: { width: MAGNET_FRAME.width, height: MAGNET_FRAME.height, overflow: 'hidden' },
  sprite: { width: MAGNET_FRAME.width * MAGNET_FRAME.columns, height: MAGNET_FRAME.height * MAGNET_FRAME.rows },
  todoTop: { paddingHorizontal: 11, paddingTop: 9, borderTopLeftRadius: radius.note, borderTopRightRadius: radius.note, backgroundColor: colors.paper },
  todoSurface: { backgroundColor: colors.paper, paddingHorizontal: 11 },
  todoBottom: { borderBottomLeftRadius: radius.note, borderBottomRightRadius: radius.note, paddingBottom: 5 },
  groupHeader: { marginBottom: layout.headerToNotes },
  groupGap: { marginTop: layout.groupGap },
  noteGap: { marginTop: layout.noteGap },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: colors.paperSoft, borderRadius: radius.button, minHeight: 55, padding: 9 },
  inviteIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' },
  inviteTexts: { flex: 1, minWidth: 0 },
  inviteTitle: { ...type.label, color: colors.navy },
  inviteText: { ...type.note, color: colors.muted },
  problem: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: layout.screenX, marginTop: 10, padding: 10, borderRadius: radius.button, backgroundColor: colors.paper },
  problemText: { ...type.helper, color: colors.danger, flex: 1 },
  emptyContent: { flexGrow: 1 },
  empty: { flex: 1, minHeight: 150, justifyContent: 'center', gap: 5, paddingHorizontal: 12, paddingBottom: 20 },
  emptyTitle: { ...type.emptyTitle, color: colors.navy, textAlign: 'center' },
  emptyText: { ...type.helper, color: colors.muted, textAlign: 'center' },
  footer: { backgroundColor: colors.door, paddingHorizontal: layout.screenX, paddingTop: 8 },
  pressed: { opacity: pressedOpacity },
});
