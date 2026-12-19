import { Feather } from '@expo/vector-icons';
import { useNetInfo } from '@react-native-community/netinfo';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorView } from '@/components/ErrorView';
import { GroupHeader } from '@/components/GroupHeader';
import { Magnet, magnetColor } from '@/components/Magnet';
import { layout, pressedOpacity, radius, shadow, type Palette, type } from '@/constants/theme';
import { useColors, useStyles } from '@/hooks/useColors';
import { useInviteCode, useMembers, useRemoveMember } from '@/hooks/useFamilyData';
import { initialOf, Member } from '@/lib/items';
import { useSessionStore } from '@/store/sessionStore';
import { useSettingsStore } from '@/store/settingsStore';

// Aile ekranı: aile üyeleri, davet kodu (Kopyala / Paylaş), görünüm ve dil ayarı, aileden ayrılma.
export default function FamilyScreen() {
  // Bu ekrana sadece üye girebilir (_layout.tsx'teki Stack.Protected).
  const member = useSessionStore((s) => s.member) as Member;
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles(makeStyles);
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
      {t('common.saveFailed')}
    </Text>
  );

  const code = codeQuery.data;
  const members = membersQuery.data ?? [];

  // İnternet yokken react-query isteği bekletir (paused); ekran hiç açılmadıysa elde veri de yoktur.
  const waitingForNet = [codeQuery, membersQuery].some((q) => q.isPending && q.fetchStatus === 'paused');

  let content;
  if (waitingForNet) {
    content = <ErrorView message={t('family.offline')} />;
  } else if (codeQuery.isPending || membersQuery.isPending) {
    content = <ActivityIndicator style={styles.flex} color={colors.navy} />;
  } else if (!code || membersQuery.isError) {
    content = (
      <ErrorView
        message={t('family.loadFailed')}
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
          <GroupHeader title={t('family.members')} count={members.length} />
          <View style={styles.membersCard}>
            {members.map((m, index) => (
              <View key={m.user_id} style={[styles.memberRow, index < members.length - 1 && styles.memberDivider]}>
                <Magnet size={36} color={magnetColor(m.user_id, members)} initial={initialOf(m.name)} />
                <Text style={styles.memberName}>{m.name}</Text>
                {m.user_id === member.user_id ? (
                  <View style={styles.meTag}>
                    <Text style={styles.meTagText}>{t('family.me')}</Text>
                  </View>
                ) : (
                  confirming !== m.user_id && (
                    <Button
                      label={t('family.remove')}
                      variant="textMuted"
                      size="text"
                      accessibilityLabel={t('family.removeA11y', { name: m.name })}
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
                      {t('family.removeConfirm', { name: m.name })}
                    </Text>
                    <View style={styles.confirmButtons}>
                      <Button label={t('common.cancel')} variant="secondary" style={styles.flex} disabled={removeMember.isPending} onPress={() => setConfirming(null)} />
                      <Button
                        label={removeMember.isPending ? t('family.removing') : t('family.removeYes')}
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
            <Text style={styles.codeLabel} accessibilityRole="header">{t('family.inviteCode')}</Text>
          </View>
          {/* Ekran okuyucu kodu harf harf okusun: "K 7 M 2 Q X". */}
          <Text style={styles.code} selectable adjustsFontSizeToFit numberOfLines={1} accessibilityLabel={code.split('').join(' ')}>
            {code}
          </Text>
          <Text style={styles.codeHint}>{t('family.codeHint')}</Text>
          <View style={styles.codeButtons}>
            <Button
              label={copied ? t('family.copied') : t('family.copy')}
              icon={copied ? 'check' : 'copy'}
              variant="secondary"
              size="invite"
              style={styles.flex}
              onPress={async () => {
                await Clipboard.setStringAsync(code);
                setCopied(true);
                AccessibilityInfo.announceForAccessibility(t('family.copiedA11y'));
              }}
            />
            <Button
              label={t('family.share')}
              icon="share"
              size="invite"
              style={styles.flex}
              onPress={() => Share.share({ message: t('family.shareMessage', { code }) })}
            />
          </View>
        </View>

        <Settings />

        {confirming === member.user_id ? (
          <View style={styles.leave}>
            <Text style={styles.confirmText} accessibilityLiveRegion="polite">
              {members.length > 1 ? t('family.leaveConfirm') : t('family.leaveAlone')}
            </Text>
            <View style={styles.confirmButtons}>
              <Button label={t('common.cancel')} variant="secondary" style={styles.flex} disabled={removeMember.isPending} onPress={() => setConfirming(null)} />
              <Button
                label={removeMember.isPending ? t('family.leaving') : t('family.leaveYes')}
                style={styles.flex}
                disabled={offline || removeMember.isPending}
                onPress={() => removeMember.mutate(member.user_id, { onSuccess: () => reload() })}
              />
            </View>
            {removeMember.isError && failedText}
          </View>
        ) : (
          <Button
            label={t('family.leave')}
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
          accessibilityLabel={t('family.backA11y')}
          // Aile ekranı ilk ekran olarak açıldıysa (bağlantıyla, ileride bildirimle) geride liste yok: listeye geç.
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}>
          <Feather name="arrow-left" size={19} color={colors.navy} />
          <Text style={styles.backText}>{t('family.back')}</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {t('family.title')}
        </Text>
      </View>
      {content}
    </View>
  );
}

// Görünüm ve dil: üçer seçenek. Seçim telefonda saklanır, hemen uygulanır (store/settingsStore.ts).
function Settings() {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { theme, language, setTheme, setLanguage } = useSettingsStore();
  return (
    <View style={styles.settings}>
      <ChoiceRow
        title={t('settings.theme')}
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'system', label: t('settings.system') },
          { value: 'light', label: t('settings.light') },
          { value: 'dark', label: t('settings.dark') },
        ]}
      />
      {/* Dil adları her dilde kendi yazılışıyla durur: yanlış dili seçen de kendi dilini bulur. */}
      <ChoiceRow
        title={t('settings.language')}
        value={language}
        onChange={setLanguage}
        options={[
          { value: 'system', label: t('settings.system') },
          { value: 'tr', label: 'Türkçe' },
          { value: 'en', label: 'English' },
        ]}
      />
    </View>
  );
}

type ChoiceRowProps<T extends string> = {
  title: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
};

function ChoiceRow<T extends string>({ title, value, onChange, options }: ChoiceRowProps<T>) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.choiceGroup} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <Text style={styles.choiceTitle} accessibilityRole="header">{title}</Text>
      <View style={styles.choices}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && styles.pressed]}>
              <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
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
  error: { ...type.helper, color: colors.danger },
  leaveLabel: { color: colors.danger },
  leave: { gap: 10, padding: 15, backgroundColor: colors.paper, borderRadius: radius.note },
  settings: { gap: 14, padding: 15, backgroundColor: colors.paper, borderRadius: radius.note, boxShadow: shadow.note },
  choiceGroup: { gap: 8 },
  choiceTitle: { ...type.label, color: colors.navy },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: { flexGrow: 1, minHeight: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, backgroundColor: colors.secondary },
  choiceSelected: { backgroundColor: colors.navy },
  choiceLabel: { ...type.button, color: colors.navy, textAlign: 'center' },
  choiceLabelSelected: { color: colors.onNavy },
  pressed: { opacity: pressedOpacity },
});
