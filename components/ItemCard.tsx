import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Magnet, magnetColor } from '@/components/Magnet';
import { colors, radius, shadow, tilts, type } from '@/constants/theme';
import { byLabel, initialOf, Item, ItemAction, Member } from '@/lib/items';

type ItemCardProps = {
  item: Item;
  me: string;
  members: Member[];
  onAction: (action: ItemAction) => void;
};

// Not eğimi id'den sabit seçilir: aynı ürün her seferinde aynı açıyla durur, liste değişince notlar zıplamaz.
function tiltFor(id: string) {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return tilts[sum % tilts.length];
}

// Kapıdaki not; görünüşü ürünün durumuna göre değişir (Alınacak / Alıyorum / Alındı).
export function ItemCard({ item, me, members, onAction }: ItemCardProps) {
  const label = byLabel(item, me, members); // "Mehmet alıyor", "Sen aldın"…
  const tilt = { transform: [{ rotate: `${tiltFor(item.id)}deg` }] };

  if (item.status === 'todo') {
    return (
      <View style={[styles.note, tilt, styles.todo]}>
        <Text style={styles.name}>{item.name}</Text>
        <Button label="Ben alırım" accessibilityLabel={`${item.name} için ben alırım`} onPress={() => onAction('claim')} />
      </View>
    );
  }

  if (item.status === 'doing') {
    const by = members.find((m) => m.user_id === item.by_user);
    return (
      <View style={[styles.note, tilt, styles.doing]}>
        <View style={styles.magnet}>
          <Magnet size={30} color={magnetColor(item.by_user, members)} initial={by && initialOf(by.name)} />
        </View>
        <View style={styles.doingTexts}>
          <Text style={styles.nameInColumn}>{item.name}</Text>
          <Text style={styles.person}>{label}</Text>
        </View>
        <Button
          label="Vazgeç"
          variant="textMuted"
          size="text"
          accessibilityLabel={`${item.name} için vazgeç`}
          onPress={() => onAction('cancel')}
        />
        <Button
          label="Aldım"
          accessibilityLabel={`${item.name} için aldım`}
          onPress={() => onAction('bought')}
          style={styles.boughtButton}
        />
      </View>
    );
  }

  return (
    <View style={styles.done}>
      <View style={styles.doneTexts}>
        <Text style={styles.doneName}>{item.name}</Text>
        <Text style={styles.doneBy}>{label}</Text>
      </View>
      <Button
        label="Geri al"
        variant="text"
        size="text"
        accessibilityLabel={`${item.name} için geri al`}
        onPress={() => onAction('undo')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.paper,
    borderRadius: radius.note,
    boxShadow: shadow.note,
  },
  todo: { gap: 12, minHeight: 64, paddingVertical: 8, paddingRight: 8, paddingLeft: 16 },
  doing: { gap: 6, minHeight: 76, paddingVertical: 10, paddingRight: 8, paddingLeft: 18 },
  magnet: { position: 'absolute', left: -6, top: -10 },
  name: { ...type.item, color: colors.ink, flex: 1, minWidth: 0 },
  doingTexts: { flex: 1, minWidth: 0, gap: 2 },
  nameInColumn: { ...type.item, color: colors.ink },
  person: { ...type.person, color: colors.muted },
  boughtButton: { paddingHorizontal: 16 },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 60,
    paddingVertical: 6,
    paddingRight: 6,
    paddingLeft: 16,
    backgroundColor: colors.paperDone,
    borderWidth: 1,
    borderColor: colors.lineDone,
    borderRadius: radius.note,
  },
  doneTexts: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  doneName: { ...type.itemDone, color: colors.inkDone, textDecorationLine: 'line-through' },
  doneBy: { ...type.helper, color: colors.inkDone },
});
