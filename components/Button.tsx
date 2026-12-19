import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { disabledOpacity, pressedOpacity, radius, touch, type Palette, type } from '@/constants/theme';
import { useColors, useStyles } from '@/hooks/useColors';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'soft' | 'text' | 'textMuted';
  size?: 'lg' | 'md' | 'invite' | 'text';
  icon?: ComponentProps<typeof Feather>['name'];
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
};

// minHeight sayesinde düğmeler büyük metin ayarında içeriğe göre uzar.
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
  const colors = useColors();
  const variants = useStyles(makeVariants);
  const color = variant === 'primary' ? colors.onNavy : variant === 'textMuted' ? colors.muted : colors.navy;
  const font =
    variant === 'text' ? type.smallStrong : variant === 'textMuted' ? type.small : size === 'lg' ? type.buttonLg : type.button;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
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
      <Text style={[styles.label, font, { color }, variant === 'textMuted' && styles.underline, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { flexShrink: 1, textAlign: 'center' },
  underline: { textDecorationLine: 'underline' },
  pressed: { opacity: pressedOpacity },
  disabled: { opacity: disabledOpacity },
});

const sizes = StyleSheet.create({
  lg: { alignSelf: 'stretch', minHeight: touch.lg, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.field },
  md: { minHeight: touch.md, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.button },
  invite: { minHeight: touch.invite, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.field },
  text: { minHeight: touch.text, paddingHorizontal: 8, paddingVertical: 6 },
});

const makeVariants = (colors: Palette) =>
  StyleSheet.create({
  primary: { backgroundColor: colors.navy },
  secondary: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.fieldBorder },
  soft: { backgroundColor: colors.secondary },
  text: {},
  textMuted: {},
});
