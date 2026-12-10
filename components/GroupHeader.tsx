import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, type } from '@/constants/theme';

type GroupHeaderProps = { title: string; count: number; note?: string; style?: StyleProp<ViewStyle> };

// Grup başlığı: "Alınacak 3", "Aile üyeleri 2". İsteğe bağlı sağda kısa not ("24 saatte kalkar").
export function GroupHeader({ title, count, note, style }: GroupHeaderProps) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.count}>{count}</Text>
      </View>
      {note && <Text style={styles.note}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  // flexWrap: büyük yazıda not alt satıra iner, kesilmez.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  title: { ...type.groupTitle, color: colors.navy },
  count: { ...type.count, color: colors.muted },
  note: { ...type.note, color: colors.muted },
});
