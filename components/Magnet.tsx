import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { magnetNeutral, magnetPalette, radius, shadow, type } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import type { Member } from '@/lib/items';

type MagnetColor = { bg: string; fg: string };

// Renk sunucuda saklanır (members.color_index), biri ayrılınca kaymaz. Eski önbellekte yoksa katılma sırası kullanılır.
export function magnetColor(userId: string | null, members: Member[]): MagnetColor {
  const index = members.findIndex((m) => m.user_id === userId);
  if (index < 0) return magnetNeutral;
  return magnetPalette[(members[index].color_index ?? index) % magnetPalette.length];
}

type MagnetProps = { color: MagnetColor; size: 26 | 30 | 32 | 36 | 40; initial?: string; children?: ReactNode };

// Bir kişiyi gösteren yuvarlak mıknatıs. Süs: ekran okuyucu okumaz, anlamı yanındaki isim taşır.
export function Magnet({ color, size, initial, children }: MagnetProps) {
  const small = size <= 30;
  const colors = useColors(); // kenar halkası kartın renginde: mıknatıs karta yapışık görünür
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
