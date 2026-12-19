import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { colors, disabledOpacity, pressedOpacity, radius, touch, type } from '@/constants/theme';
import { useDoor } from '@/hooks/useDoor';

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
  onDoor?: boolean; // buton notun değil kapının üstünde: koyu modda kapının renklerini alır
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
  onDoor = false,
}: ButtonProps) {
  const door = useDoor();
  const color =
    variant === 'primary'
      ? onDoor ? door.buttonText : colors.onNavy
      : variant === 'textMuted'
        ? onDoor ? door.muted : colors.muted
        : onDoor && variant === 'text' ? door.text : colors.navy;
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
        onDoor && variant === 'primary' && { backgroundColor: door.buttonBg },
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

const variants = StyleSheet.create({
  primary: { backgroundColor: colors.navy },
  secondary: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.fieldBorder },
  soft: { backgroundColor: colors.secondary },
  text: {},
  textMuted: {},
});
