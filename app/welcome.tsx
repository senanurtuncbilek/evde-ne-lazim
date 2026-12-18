import { Feather } from '@expo/vector-icons';
import { type ReactNode, useState } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Magnet } from '@/components/Magnet';
import { colors, layout, magnetNeutral, magnetPalette, radius, shadow, type } from '@/constants/theme';
import { useBottomInset } from '@/hooks/useBottomInset';
import { initialOf } from '@/lib/items';
import { useSessionStore } from '@/store/sessionStore';

// Sunucunun kod ürettiği harfler (supabase/schema.sql). Kod alanı başka karakteri kabul etmez.
// Not: tasarım L'yi de çıkarıyor; sunucu L üretebildiği için burada L kalıyor, yoksa o kodlar girilemez.
const NOT_IN_CODE = /[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g;

// Hoş geldin: adını yaz, aile kur ya da davet koduyla katıl. İkisi aynı ekran, "mode" ile değişir.
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const bottomInset = useBottomInset();
  const createFamily = useSessionStore((s) => s.createFamily);
  const joinFamily = useSessionStore((s) => s.joinFamily);

  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeNotFound, setCodeNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const canCreate = !busy && name.trim().length > 0;
  const canJoin = canCreate && code.length === 6;

  const submit = async (kind: 'create' | 'join') => {
    if (kind === 'create' ? !canCreate : !canJoin) return;
    setBusy(true);
    setCodeNotFound(false);
    setProblem(null);
    try {
      if (kind === 'create') await createFamily(name);
      else await joinFamily(code, name);
      // Başarılı olunca _layout.tsx kendiliğinden liste ekranına geçer.
    } catch (error) {
      // Supabase, Error örneği yerine message alanı olan bir nesne döndürebilir.
      const message =
        typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
          ? error.message
          : '';
      if (message === 'invalid_code') {
        setCodeNotFound(true);
        AccessibilityInfo.announceForAccessibility('Bu kodla bir aile bulunamadı.'); // ekran okuyucu da duysun
      } else {
        const text = message === 'too_many_attempts'
          ? 'Çok fazla yanlış kod denendi. Bir saat sonra tekrar dene.'
          : 'Bağlanamadık. İnternet bağlantını kontrol edip tekrar dene.';
        setProblem(text);
        AccessibilityInfo.announceForAccessibility(text);
      }
      setBusy(false);
    }
  };

  // Ad yazılınca mıknatıs önizlemesi: aileyi kuran ilk renk (mercan), katılanın rengi henüz belli değil (gri).
  const preview = name.trim() ? (
    <Magnet size={32} color={mode === 'create' ? magnetPalette[0] : magnetNeutral} initial={initialOf(name)} />
  ) : (
    <View style={styles.previewEmpty} />
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.screen}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + layout.welcomeTopExtra, paddingBottom: bottomInset + layout.bottomExtra },
        ]}>
        <AppMark />
        <Text style={styles.title} accessibilityRole="header">
          Eve Ne Lazım?
        </Text>
        <Text style={styles.subtitle}>Evin eksiklerini tek listede gör, aynı şeyi iki kişi almasın.</Text>

        <View style={styles.note}>
          <Field
            label="Adın"
            hint="Ailen seni bu adla ve kendi mıknatıs renginle görecek."
            trailing={preview}
            value={name}
            onChangeText={setName}
            placeholder="Örn. Ayşe"
            maxLength={20}
            autoCapitalize="words"
            textContentType="givenName"
          />

          {mode === 'join' && (
            <Field
              label="Davet kodu"
              hint="Kodu aileyi kuran kişiden iste."
              error={codeNotFound ? 'Bu kodla bir aile bulunamadı.' : undefined}
              autoFocus
              value={code}
              onChangeText={(text) => {
                setCode(text.toUpperCase().replace(NOT_IN_CODE, ''));
                setCodeNotFound(false);
              }}
              placeholder="6 karakter"
              maxLength={6}
              autoCapitalize="characters"
              autoCorrect={false}
              inputStyle={styles.codeInput}
            />
          )}
        </View>

        <View style={styles.flex} />

        <View style={styles.buttons}>
          {problem && <Text style={styles.error}>{problem}</Text>}
          {mode === 'create' ? (
            <>
              <Button label="Aile kur" size="lg" disabled={!canCreate} onPress={() => submit('create')} />
              <Button label="Davet koduyla katıl" variant="secondary" size="lg" onPress={() => setMode('join')} />
            </>
          ) : (
            <>
              <Button label="Aileye katıl" size="lg" disabled={!canJoin} onPress={() => submit('join')} />
              <Button
                label="Onun yerine aile kur"
                variant="text"
                size="text"
                disabled={!canCreate}
                onPress={() => submit('create')}
                labelStyle={type.label}
              />
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = TextInputProps & {
  label: string;
  hint: string;
  error?: string;
  trailing?: ReactNode;
  inputStyle?: StyleProp<TextStyle>;
};

// Etiketli yazı alanı (tasarım §5.6): odakta lacivert kenar; altında açıklama ya da hata.
function Field({ label, hint, error, trailing, inputStyle, ...input }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, trailing ? styles.inputWithTrailing : null, inputStyle, focused && styles.inputFocused]}
        />
        {trailing && (
          <View style={styles.trailing} pointerEvents="none">
            {trailing}
          </View>
        )}
      </View>
      <Text style={error ? styles.error : styles.hint}>{error ?? hint}</Text>
    </View>
  );
}

// Marka işareti: buzdolabı kapısında not ve mercan mıknatıs. Süs; ekran okuyucu okumaz.
function AppMark() {
  return (
    <View style={styles.appMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.appMarkNote}>
        <View style={[styles.appMarkLine, styles.appMarkLineFirst]} />
        <View style={[styles.appMarkLine, { width: '70%' }]} />
        <View style={[styles.appMarkLine, { width: '85%' }]} />
      </View>
      <View style={styles.appMarkMagnet}>
        <Magnet size={32} color={magnetPalette[0]}>
          <Feather name="check" size={14} color={colors.onNavy} />
        </Magnet>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.door },
  container: { flexGrow: 1, width: '100%', maxWidth: 580, alignSelf: 'center', paddingHorizontal: layout.screenX },
  appMark: {
    width: 96,
    height: 96,
    borderRadius: radius.icon,
    backgroundColor: colors.doorDeep,
    boxShadow: shadow.appIcon,
  },
  appMarkNote: {
    position: 'absolute',
    left: 20,
    top: 24,
    width: 56,
    height: 60,
    gap: 7,
    paddingTop: 22,
    paddingHorizontal: 10,
    backgroundColor: colors.paper,
    borderRadius: 6,
    boxShadow: shadow.note,
    transform: [{ rotate: '-6deg' }],
  },
  appMarkLine: { height: 5, borderRadius: 3, backgroundColor: colors.noteLine },
  appMarkLineFirst: { backgroundColor: colors.navy },
  appMarkMagnet: { position: 'absolute', left: 32, top: 10 },
  title: { ...type.welcomeTitle, color: colors.navy, marginTop: 18 },
  subtitle: { ...type.body, color: colors.muted, marginTop: 8 },
  note: { gap: 14, marginTop: 18, padding: 14, borderRadius: radius.note, backgroundColor: colors.paper, boxShadow: shadow.note },
  field: { gap: 6 },
  label: { ...type.label, color: colors.ink },
  input: {
    fontFamily: type.body.fontFamily, // lineHeight yok: iOS'ta tek satırlı alanda yazıyı aşağı kaydırıyor
    fontSize: type.body.fontSize,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.field,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  inputWithTrailing: { paddingRight: 60 },
  inputFocused: { borderWidth: 2, borderColor: colors.navy },
  codeInput: {
    ...type.codeInput,
    height: 64,
    paddingLeft: 24, // harf aralığı yazıyı sola kaydırmasın, ortada dursun
    color: colors.navy,
    textAlign: 'center',
  },
  trailing: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  previewEmpty: {
    width: 32,
    height: 32,
    borderRadius: radius.round,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.fieldBorder,
  },
  hint: { ...type.helper, color: colors.muted },
  error: { ...type.helper, color: colors.rust },
  buttons: { gap: 8, marginTop: 18 },
});
