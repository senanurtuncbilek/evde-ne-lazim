import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorView } from '@/components/ErrorView';
import { GroupHeader } from '@/components/GroupHeader';
import { Magnet, magnetColor } from '@/components/Magnet';
import { colors, layout, pressedOpacity, radius, shadow, type } from '@/constants/theme';
import { useInviteCode, useMembers } from '@/hooks/useFamilyData';
import { initialOf, Member } from '@/lib/items';
import { useSessionStore } from '@/store/sessionStore';

// Aile ekranı: davet kodu (Kopyala / Paylaş) ve aile üyeleri.
export default function FamilyScreen() {
  // Bu ekrana sadece üye girebilir (_layout.tsx'teki Stack.Protected).
  const member = useSessionStore((s) => s.member) as Member;
  const insets = useSafeAreaInsets();
  const codeQuery = useInviteCode(member.family_id);
  const membersQuery = useMembers(member.family_id);

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000); // tasarım: 2 sn "Kopyalandı"
    return () => clearTimeout(timer);
  }, [copied]);

  const code = codeQuery.data;
  const members = membersQuery.data ?? [];

  let content;
  if (codeQuery.isPending || membersQuery.isPending) {
    content = <ActivityIndicator style={styles.flex} color={colors.navy} />;
  } else if (!code || membersQuery.isError) {
    content = (
      <ErrorView
        message="Aile bilgisi yüklenemedi. İnternet bağlantını kontrol et."
        onRetry={() => {
          codeQuery.refetch();
          membersQuery.refetch();
        }}
      />
    );
  } else {
    content = (
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.inviteCard}>
          <View style={styles.inviteMagnet}>
            <Magnet size={32} color={magnetColor(member.user_id, members)} />
          </View>
          <Text style={styles.codeLabel}>Davet kodu</Text>
          {/* Ekran okuyucu kodu harf harf okusun: "K 7 M 2 Q X". */}
          <Text style={styles.code} selectable accessibilityLabel={code.split('').join(' ')}>
            {code}
          </Text>
          <Text style={styles.codeHint}>Kodu aile üyelerine gönder. Uygulamada “Davet koduyla katıl” deyip girsinler.</Text>
          <View style={styles.codeButtons}>
            <Button
              label={copied ? 'Kopyalandı' : 'Kopyala'}
              icon={copied ? 'check' : 'copy'}
              variant="secondary"
              size="invite"
              style={styles.flex}
              onPress={async () => {
                await Clipboard.setStringAsync(code);
                setCopied(true);
                AccessibilityInfo.announceForAccessibility('Kod kopyalandı');
              }}
            />
            <Button
              label="Paylaş"
              icon="share"
              size="invite"
              style={styles.flex}
              onPress={() => Share.share({ message: `Evde Ne Lazım? uygulamasında ailemize katıl. Davet kodu: ${code}` })}
            />
          </View>
        </View>

        <View style={styles.membersSection}>
          <GroupHeader title="Aile üyeleri" count={members.length} />
          {/* Liste olduğu için eğik değil. */}
          <View style={styles.membersCard}>
            {members.map((m, index) => (
              <View key={m.user_id} style={[styles.memberRow, index < members.length - 1 && styles.memberDivider]}>
                <Magnet size={40} color={magnetColor(m.user_id, members)} initial={initialOf(m.name)} />
                <Text style={styles.memberName}>{m.name}</Text>
                {m.user_id === member.user_id && (
                  <View style={styles.meTag}>
                    <Text style={styles.meTagText}>Sen</Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + layout.headerTopExtra }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Listeye dön"
          // Aile ekranı ilk ekran olarak açıldıysa (bağlantıyla, ileride bildirimle) geride liste yok: listeye geç.
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}>
          <Feather name="chevron-left" size={26} color={colors.navy} />
          <Text style={styles.backText}>Liste</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Aile
        </Text>
      </View>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.door },
  // Tasarımda başlık altı 16 + liste üstü 8. Kartın mıknatısı 14 yukarı taşıyor ve ScrollView kenarından
  // taşanı keser; bu yüzden boşluğun çoğu ScrollView'un içine alındı (toplam yine 24).
  header: { alignItems: 'flex-start', gap: 4, paddingHorizontal: layout.screenX, paddingBottom: 2 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 44, paddingRight: 8, marginLeft: -6 },
  backText: { ...type.label, color: colors.navy },
  title: { ...type.screenTitle, color: colors.navy },
  content: { gap: 28, paddingHorizontal: layout.screenX, paddingTop: 22 },
  inviteCard: {
    alignItems: 'center',
    gap: 12,
    paddingTop: 28,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: colors.paper,
    borderRadius: radius.note,
    boxShadow: shadow.noteLg,
    transform: [{ rotate: '-0.4deg' }],
  },
  inviteMagnet: { position: 'absolute', top: -14, left: '50%', marginLeft: -16 },
  codeLabel: { ...type.person, color: colors.muted, textAlign: 'center' },
  code: { ...type.inviteCode, color: colors.navy, paddingLeft: 6, textAlign: 'center' }, // paddingLeft: harf aralığı sağa kaydırmasın
  codeHint: { ...type.caption, color: colors.muted, textAlign: 'center' },
  codeButtons: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', marginTop: 4 },
  membersSection: { gap: 10 },
  membersCard: { backgroundColor: colors.paper, borderRadius: radius.note, boxShadow: shadow.note },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 68,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  memberDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  memberName: { ...type.member, color: colors.ink, flex: 1, minWidth: 0 },
  meTag: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.round, backgroundColor: colors.navySoft },
  meTagText: { ...type.tag, color: colors.navy },
  pressed: { opacity: pressedOpacity },
});
