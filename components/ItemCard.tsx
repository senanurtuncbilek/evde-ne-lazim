import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Magnet, magnetColor } from '@/components/Magnet';
import { colors, pressedOpacity, radius, type } from '@/constants/theme';
import { byLabel, initialOf, Item, ItemAction, Member } from '@/lib/items';

type ItemCardProps = {
  item: Item;
  me: string;
  members: Member[];
  onAction: (action: ItemAction) => void;
  onEdit: () => void; // Alınacak ürünün adına dokununca: düzelt ya da sil
  disabled?: boolean; // internet yokken butonlar kapalı
};

export function ItemCard({ item, me, members, onAction, onEdit, disabled }: ItemCardProps) {
  const label = byLabel(item, me, members);

  if (item.status === 'todo') {
    return (
      <View style={[styles.row, styles.todo]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, düzenle`}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onEdit}
          style={({ pressed }) => [styles.editable, pressed && styles.pressed]}>
          <Text style={styles.name}>{item.name}</Text>
          <Feather name="edit-2" size={14} color={colors.muted} />
        </Pressable>
        <Button label="Ben alırım" variant="soft" accessibilityLabel={`${item.name} için ben alırım`} disabled={disabled} onPress={() => onAction('claim')} />
      </View>
    );
  }

  if (item.status === 'doing') {
    const by = members.find((m) => m.user_id === item.by_user);
    return (
      <View style={[styles.row, styles.note]}>
        <View style={styles.assignee}>
          <Magnet size={30} color={magnetColor(item.by_user, members)} initial={by && initialOf(by.name)} />
          <View style={styles.product}>
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.person}>{label}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Button
            label="Vazgeç"
            variant="textMuted"
            size="text"
            accessibilityLabel={`${item.name} için vazgeç`}
            disabled={disabled}
            onPress={() => onAction('cancel')}
          />
          <Button
            label="Aldım"
            variant="soft"
            accessibilityLabel={`${item.name} için aldım`}
            disabled={disabled}
            onPress={() => onAction('bought')}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, styles.note]}>
      <View style={styles.product}>
        <Text style={styles.doneName}>{item.name}</Text>
        <Text style={styles.person}>{label}</Text>
      </View>
      <Button
        label="Geri al"
        variant="text"
        size="text"
        accessibilityLabel={`${item.name} için geri al`}
        disabled={disabled}
        onPress={() => onAction('undo')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  todo: { minHeight: 53, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingVertical: 4 },
  note: { minHeight: 55, flexWrap: 'wrap', borderRadius: radius.button, backgroundColor: colors.paperSoft, paddingLeft: 11, paddingRight: 7, paddingVertical: 5 },
  assignee: { flex: 1, flexBasis: 125, flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  product: { flex: 1, minWidth: 0 },
  editable: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pressed: { opacity: pressedOpacity },
  name: { ...type.item, color: colors.navy, flexShrink: 1 },
  itemName: { ...type.item, color: colors.navy },
  person: { ...type.person, color: colors.muted },
  doneName: { ...type.itemDone, color: colors.muted, textDecorationLine: 'line-through' },
});
