import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { colors, magnetNeutral, magnetPalette, radius, shadow, type } from '@/constants/theme';
import type { Member } from '@/lib/items';

type MagnetColor = { bg: string; fg: string };

// ponytail: renk katılma sırasından (useMembers üyeleri katılma zamanına göre sıralı getiriyor).
// Tasarım rengin sunucuda saklanmasını istiyor; "aileden ayrıl" gelirse members'a color_index ekle ki renkler kaymasın.
export function magnetColor(userId: string | null, members: Member[]): MagnetColor {
  const index = members.findIndex((m) => m.user_id === userId);
  return index < 0 ? magnetNeutral : magnetPalette[index % magnetPalette.length];
}

type MagnetProps = { color: MagnetColor; size: 26 | 30 | 32 | 36 | 40; initial?: string; children?: ReactNode };

// Bir kişiyi gösteren yuvarlak mıknatıs. Süs: ekran okuyucu okumaz, anlamı yanındaki isim taşır.
export function Magnet({ color, size, initial, children }: MagnetProps) {
  const small = size <= 30;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: radius.round,
        borderWidth: small ? 2 : 3,
        borderColor: colors.paper,
        backgroundColor: color.bg,
        boxShadow: small ? shadow.magnet : shadow.magnetLg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {initial ? (
        // Daire sabit boyutta; büyük yazı ayarında harf taşmasın diye ölçeklenmez.
        <Text allowFontScaling={false} style={[size === 40 ? type.magnetInitialLg : type.magnetInitial, { color: color.fg }]}>
          {initial}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
