import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, type DoorTheme, type } from '@/constants/theme';

// door: başlık kapının üstünde duruyorsa (notun üstünde değil) yazı kapının renklerini alır.
type GroupHeaderProps = { title: string; count: number; note?: string; style?: StyleProp<ViewStyle>; door?: DoorTheme };

// Grup başlığı: "Alınacak 3", "Aile üyeleri 2". İsteğe bağlı sağda kısa not ("24 saatte kalkar").
export function GroupHeader({ title, count, note, style, door }: GroupHeaderProps) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, door && { color: door.text }]} accessibilityRole="header">
          {title}
        </Text>
        <View style={styles.countBadge}>
          <Text style={styles.count}>{count}</Text>
        </View>
      </View>
      {note && <Text style={[styles.note, door && { color: door.muted }]}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  // flexWrap: büyük yazıda not alt satıra iner, kesilmez.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  title: { ...type.groupTitle, color: colors.navy },
  countBadge: { minWidth: 23, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.secondary },
  count: { ...type.count, color: colors.navy, textAlign: 'center' },
  note: { ...type.note, color: colors.muted },
});
