import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { type } from '@/constants/theme';
import { useDoor } from '@/hooks/useDoor';

type ErrorViewProps = { message: string; onRetry?: () => void }; // onRetry yoksa buton gösterilmez

// Sunucuya ulaşılamadığında gösterilir (ör. internet yok).
export function ErrorView({ message, onRetry }: ErrorViewProps) {
  const { t } = useTranslation();
  const door = useDoor();
  return (
    <View style={[styles.container, { backgroundColor: door.door }]}>
      <Text style={[styles.title, { color: door.text }]}>{t('error.title')}</Text>
      <Text style={[styles.message, { color: door.muted }]}>{message}</Text>
      {onRetry && <Button label={t('error.retry')} size="lg" onDoor onPress={onRetry} style={styles.button} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 40,
  },
  title: { ...type.emptyTitle, textAlign: 'center' },
  message: { ...type.body, textAlign: 'center' },
  button: { marginTop: 8 },
});
