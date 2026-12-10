import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, layout, radius, type } from '@/constants/theme';

// onAdd: ürün eklendiyse true, zaten listedeyse false döner (o zaman pencere açık kalır).
type AddItemSheetProps = { visible: boolean; onClose: () => void; onAdd: (name: string) => boolean };

// "Ürün ekle" alt penceresi: Modal + KeyboardAvoidingView, yazı alanı otomatik açılır.
export function AddItemSheet({ visible, onClose, onAdd }: AddItemSheetProps) {
  const [name, setName] = useState('');
  const [focused, setFocused] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const canAdd = name.trim().length > 0;

  const close = () => {
    setName('');
    setDuplicate(false);
    onClose();
  };

  const add = () => {
    if (!canAdd) return;
    if (onAdd(name)) close();
    else setDuplicate(true);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kapat" style={styles.backdrop} onPress={close} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.grabber} />
          <Text style={styles.title}>Ne lazım?</Text>
          <View style={styles.row}>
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
              placeholder="Örn. süt, ekmek"
              placeholderTextColor={colors.muted}
              maxLength={40}
              returnKeyType="done"
              accessibilityLabel="Ne lazım?"
              style={[styles.input, focused && styles.inputFocused]}
            />
            <Button
              label="Ekle"
              disabled={!canAdd}
              onPress={add}
              style={styles.addButton}
              labelStyle={type.buttonLg}
            />
          </View>
          {duplicate && <Text style={styles.duplicate}>Bu zaten listede.</Text>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: {
    gap: 12,
    paddingTop: 10,
    paddingHorizontal: layout.screenX,
    paddingBottom: 20,
    backgroundColor: colors.paper,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.grabber },
  title: { ...type.sheetTitle, color: colors.navy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    fontFamily: type.body.fontFamily, // lineHeight yok: iOS'ta tek satırlı alanda yazıyı aşağı kaydırıyor
    fontSize: type.body.fontSize,
    flex: 1,
    minWidth: 0,
    height: 56,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: radius.field,
    backgroundColor: colors.paper,
    color: colors.ink,
  },
  inputFocused: { borderWidth: 2, borderColor: colors.navy },
  addButton: { minHeight: 56, paddingHorizontal: 22, borderRadius: radius.field },
  duplicate: { ...type.helper, color: colors.muted },
});
