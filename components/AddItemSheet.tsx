import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { layout, pressedOpacity, radius, touch, type Palette, type } from '@/constants/theme';
import { useColors, useStyles } from '@/hooks/useColors';
import { useBottomInset } from '@/hooks/useBottomInset';

// onAdd: zaten listedeyse false döner. Değilse kaydı başlatır ve kayıt başarılı olunca close'u çağırır.
type AddItemSheetProps = {
  visible: boolean;
  saving: boolean;
  failed: boolean;
  onClose: () => void;
  onAdd: (name: string, close: () => void) => boolean;
  initialName?: string; // düzenleme: ürünün şimdiki adı
  onDelete?: () => void; // verilirse pencere "düzenle" hâlinde açılır ve Sil butonu çıkar
};

// "Ürün ekle" alt penceresi: Modal + KeyboardAvoidingView, yazı alanı otomatik açılır.
export function AddItemSheet({ visible, saving, failed, onClose, onAdd, initialName = '', onDelete }: AddItemSheetProps) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useStyles(makeStyles);
  const bottomInset = useBottomInset();
  const editing = onDelete !== undefined;
  const [name, setName] = useState(initialName);
  const [focused, setFocused] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const canAdd = name.trim().length > 0;

  const close = () => {
    setName('');
    setDuplicate(false);
    setFocused(false);
    onClose();
  };

  const add = () => {
    if (!canAdd || saving) return;
    if (!onAdd(name, close)) setDuplicate(true);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessible={false} importantForAccessibility="no" style={styles.backdrop} onPress={close} />
        <View style={[styles.sheet, { paddingBottom: bottomInset + layout.bottomExtra }]} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">{editing ? t('sheet.editTitle') : t('sheet.addTitle')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={close}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Feather name="x" size={21} color={colors.navy} />
            </Pressable>
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>{t('sheet.name')}</Text>
            <TextInput
              autoFocus
              value={name}
              onChangeText={(text) => {
                setName(text);
                setDuplicate(false);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={add}
              placeholder={t('sheet.placeholder')}
              placeholderTextColor={colors.muted}
              maxLength={40}
              returnKeyType="done"
              accessibilityLabel={t('sheet.name')}
              style={[styles.input, focused && styles.inputFocused]}
            />
          </View>
          {duplicate && <Text style={styles.duplicate} accessibilityRole="alert" accessibilityLiveRegion="polite">{t('sheet.duplicate')}</Text>}
          {failed && (
            <Text style={styles.duplicate} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {t('common.saveFailed')}
            </Text>
          )}
          <Button
            label={editing ? (saving ? t('sheet.saving') : t('sheet.save')) : saving ? t('sheet.adding') : t('sheet.add')}
            size="lg"
            disabled={!canAdd || saving}
            onPress={add}
          />
          {editing && (
            <Button label={t('sheet.delete')} variant="text" disabled={saving} labelStyle={styles.delete} onPress={onDelete} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: layout.screenX,
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { ...type.sheetTitle, color: colors.navy, flexShrink: 1 },
  close: { width: touch.headerButton, height: touch.headerButton, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.secondary },
  pressed: { opacity: pressedOpacity },
  field: { gap: 6 },
  label: { ...type.label, color: colors.navy },
  input: {
    fontFamily: type.body.fontFamily, // lineHeight yok: iOS'ta tek satırlı alanda yazıyı aşağı kaydırıyor
    fontSize: type.body.fontSize,
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.field,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  inputFocused: { borderWidth: 2, borderColor: colors.navy },
  duplicate: { ...type.helper, color: colors.danger },
  delete: { color: colors.danger },
});
