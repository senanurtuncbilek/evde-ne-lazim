import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { colors, type } from '@/constants/theme';

type ErrorViewProps = { message: string; onRetry?: () => void }; // onRetry yoksa buton gösterilmez

// Sunucuya ulaşılamadığında gösterilir (ör. internet yok).
export function ErrorView({ message, onRetry }: ErrorViewProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bağlanamadık</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry && <Button label="Tekrar dene" size="lg" onPress={onRetry} style={styles.button} />}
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
    backgroundColor: colors.door,
  },
  title: { ...type.emptyTitle, color: colors.navy, textAlign: 'center' },
  message: { ...type.body, color: colors.muted, textAlign: 'center' },
  button: { marginTop: 8 },
});
