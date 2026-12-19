import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { type Palette, type } from '@/constants/theme';
import { useStyles } from '@/hooks/useColors';

type ErrorViewProps = { message: string; onRetry?: () => void }; // onRetry yoksa buton gösterilmez

// Sunucuya ulaşılamadığında gösterilir (ör. internet yok).
export function ErrorView({ message, onRetry }: ErrorViewProps) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('error.title')}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry && <Button label={t('error.retry')} size="lg" onPress={onRetry} style={styles.button} />}
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
    backgroundColor: colors.door,
  },
  title: { ...type.emptyTitle, color: colors.navy, textAlign: 'center' },
  message: { ...type.body, color: colors.muted, textAlign: 'center' },
  button: { marginTop: 8 },
});
