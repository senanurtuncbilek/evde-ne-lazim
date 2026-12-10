import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { colors, disabledOpacity, pressedOpacity, radius, touch, type } from '@/constants/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'text' | 'textMuted';
  size?: 'lg' | 'md' | 'invite' | 'text';
  icon?: ComponentProps<typeof Feather>['name'];
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
};

// Uygulamadaki bütün butonlar (tasarım §5.4). Yükseklik minHeight: büyük yazıda metin kesilmez.
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  accessibilityLabel,
  style,
  labelStyle,
}: ButtonProps) {
  const color = variant === 'primary' ? colors.onNavy : variant === 'textMuted' ? colors.muted : colors.navy;
  const font =
    variant === 'text' ? type.smallStrong : variant === 'textMuted' ? type.small : size === 'lg' ? type.buttonLg : type.button;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        sizes[size],
        variants[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {icon && <Feather name={icon} size={20} color={color} />}
      <Text style={[font, { color }, variant === 'textMuted' && styles.underline, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  underline: { textDecorationLine: 'underline' },
  pressed: { opacity: pressedOpacity },
  disabled: { opacity: disabledOpacity },
});

const sizes = StyleSheet.create({
  lg: { alignSelf: 'stretch', minHeight: touch.lg, borderRadius: radius.field },
  md: { minHeight: touch.md, paddingHorizontal: 18, borderRadius: radius.button },
  invite: { minHeight: touch.invite, borderRadius: radius.field },
  text: { minHeight: touch.text, paddingHorizontal: 10 },
});

const variants = StyleSheet.create({
  primary: { backgroundColor: colors.navy },
  secondary: { backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.navy },
  text: {},
  textMuted: {},
});
