import { Feather } from '@expo/vector-icons';
import { useNetInfo } from '@react-native-community/netinfo';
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
import { useInviteCode, useMembers, useRemoveMember } from '@/hooks/useFamilyData';
import { initialOf, Member } from '@/lib/items';
import { useSessionStore } from '@/store/sessionStore';

// Aile ekranı: davet kodu (Kopyala / Paylaş) ve aile üyeleri.
export default function FamilyScreen() {
  // Bu ekrana sadece üye girebilir (_layout.tsx'teki Stack.Protected).
  const member = useSessionStore((s) => s.member) as Member;
  const insets = useSafeAreaInsets();
  const codeQuery = useInviteCode(member.family_id);
  const membersQuery = useMembers(member.family_id);
  const removeMember = useRemoveMember(member.family_id);
  const offline = useNetInfo().isConnected === false;
  const [confirming, setConfirming] = useState<string | null>(null); // çıkarılması (ya da kendisi için ayrılması) sorulan üye
  const reload = useSessionStore((s) => s.load);

  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000); // tasarım: 2 sn "Kopyalandı"
    return () => clearTimeout(timer);
  }, [copied]);

  const failedText = (
    <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
      Kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.
    </Text>
  );

  const code = codeQuery.data;
  const members = membersQuery.data ?? [];

  // İnternet yokken react-query isteği bekletir (paused); ekran hiç açılmadıysa elde veri de yoktur.
  const waitingForNet = [codeQuery, membersQuery].some((q) => q.isPending && q.fetchStatus === 'paused');

  let content;
  if (waitingForNet) {
    content = <ErrorView message="İnternet yok. Aile bilgisi bağlantı gelince görünür." />;
  } else if (codeQuery.isPending || membersQuery.isPending) {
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
        <View style={styles.membersSection}>
          <GroupHeader title="Aile üyeleri" count={members.length} />
          <View style={styles.membersCard}>
            {members.map((m, index) => (
              <View key={m.user_id} style={[styles.memberRow, index < members.length - 1 && styles.memberDivider]}>
                <Magnet size={36} color={magnetColor(m.user_id, members)} initial={initialOf(m.name)} />
                <Text style={styles.memberName}>{m.name}</Text>
                {m.user_id === member.user_id ? (
                  <View style={styles.meTag}>
                    <Text style={styles.meTagText}>Sen</Text>
                  </View>
                ) : (
                  confirming !== m.user_id && (
                    <Button
                      label="Çıkar"
                      variant="textMuted"
                      size="text"
                      accessibilityLabel={`${m.name} aileden çıkar`}
                      disabled={offline || removeMember.isPending}
                      onPress={() => {
                        removeMember.reset();
                        setConfirming(m.user_id);
                      }}
                    />
                  )
                )}
                {confirming === m.user_id && m.user_id !== member.user_id && (
                  <View style={styles.confirm}>
                    <Text style={styles.confirmText} accessibilityLiveRegion="polite">
                      {m.name} aileden çıkarılsın mı? Listeyi artık göremez, davet kodu da yenilenir.
                    </Text>
                    <View style={styles.confirmButtons}>
                      <Button label="Vazgeç" variant="secondary" style={styles.flex} disabled={removeMember.isPending} onPress={() => setConfirming(null)} />
                      <Button
                        label={removeMember.isPending ? 'Çıkarılıyor…' : 'Evet, çıkar'}
                        style={styles.flex}
                        disabled={offline || removeMember.isPending}
                        onPress={() => removeMember.mutate(m.user_id, { onSuccess: () => setConfirming(null) })}
                      />
                    </View>
                  </View>
                )}
              </View>
            ))}
          </View>
          {removeMember.isError && confirming !== member.user_id && failedText}
        </View>

        <View style={styles.inviteCard}>
          <View style={styles.codeHeading}>
            <View style={styles.codeIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Feather name="key" size={17} color={colors.navy} />
            </View>
            <Text style={styles.codeLabel} accessibilityRole="header">Davet kodu</Text>
          </View>
          {/* Ekran okuyucu kodu harf harf okusun: "K 7 M 2 Q X". */}
          <Text style={styles.code} selectable adjustsFontSizeToFit numberOfLines={1} accessibilityLabel={code.split('').join(' ')}>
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
              onPress={() => Share.share({ message: `Eve Ne Lazım? uygulamasında ailemize katıl. Davet kodu: ${code}` })}
            />
          </View>
        </View>

        {confirming === member.user_id ? (
          <View style={styles.leave}>
            <Text style={styles.confirmText} accessibilityLiveRegion="polite">
              {members.length > 1
                ? 'Aileden ayrılırsan listeyi artık göremezsin. Geri dönmek için yeni davet kodu gerekir.'
                : 'Ailede senden başka kimse yok. Ayrılırsan liste de silinir.'}
            </Text>
            <View style={styles.confirmButtons}>
              <Button label="Vazgeç" variant="secondary" style={styles.flex} disabled={removeMember.isPending} onPress={() => setConfirming(null)} />
              <Button
                label={removeMember.isPending ? 'Ayrılıyor…' : 'Evet, ayrıl'}
                style={styles.flex}
                disabled={offline || removeMember.isPending}
                onPress={() => removeMember.mutate(member.user_id, { onSuccess: () => reload() })}
              />
            </View>
            {removeMember.isError && failedText}
          </View>
        ) : (
          <Button
            label="Aileden ayrıl"
            variant="text"
            disabled={offline || removeMember.isPending}
            labelStyle={styles.leaveLabel}
            onPress={() => {
              removeMember.reset();
              setConfirming(member.user_id);
            }}
          />
        )}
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
          <Feather name="arrow-left" size={19} color={colors.navy} />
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
  screen: { flex: 1, width: '100%', maxWidth: 580, alignSelf: 'center', backgroundColor: colors.door },
  header: { alignItems: 'flex-start', gap: 10, paddingHorizontal: layout.screenX, paddingBottom: 6 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 12, borderRadius: radius.button, backgroundColor: colors.paperSoft },
  backText: { ...type.label, color: colors.navy },
  title: { ...type.screenTitle, color: colors.navy },
  content: { gap: 14, paddingHorizontal: layout.screenX, paddingTop: 12 },
  inviteCard: {
    gap: 8,
    padding: 15,
    backgroundColor: colors.secondary,
    borderRadius: radius.note,
  },
  codeHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  codeIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  codeLabel: { ...type.label, color: colors.navy, flexShrink: 1 },
  code: { ...type.inviteCode, fontSize: 38, lineHeight: 44, color: colors.navy },
  codeHint: { ...type.helper, color: colors.muted },
  codeButtons: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 4 },
  membersSection: { gap: 10 },
  membersCard: { backgroundColor: colors.paper, borderRadius: radius.note, boxShadow: shadow.note },
  memberRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 14,
    minHeight: 59,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  memberDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  memberName: { ...type.member, color: colors.ink, flex: 1, minWidth: 0 },
  meTag: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.round, backgroundColor: colors.secondary },
  meTagText: { ...type.tag, color: colors.navy },
  confirm: { flexBasis: '100%', gap: 10 },
  confirmText: { ...type.helper, color: colors.ink },
  confirmButtons: { flexDirection: 'row', gap: 8 },
  error: { ...type.helper, color: colors.rust },
  leave: { gap: 10, padding: 15, backgroundColor: colors.paper, borderRadius: radius.note },
  leaveLabel: { color: colors.rust },
  pressed: { opacity: pressedOpacity },
});
