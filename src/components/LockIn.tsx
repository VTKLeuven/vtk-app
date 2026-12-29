import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet } from 'react-native';

import { t } from '../i18n';

/**
 * Wie gepord werd en op de melding tikt, krijgt de kat (29 december 2026): het hele scherm,
 * en een tik (of terug op Android) brengt je bij Blokken.
 *
 * Een gewone laag en geen `Modal`: Blokken kan op dat moment zelf een blad openen, en twee
 * modals tegelijk laten op iOS de tab vastlopen. Het vlak heeft in elk thema het gebroken wit van het beeld, zodat je geen rand ziet.
 */
export function LockIn({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityViewIsModal
      accessibilityLabel={t('Een kat kijkt je aan: lock in bro', 'A cat stares at you: lock in bro')}
      accessibilityHint={t('Tik om verder te gaan naar Blokken', 'Tap to continue to Studying')}
      onPress={onClose}
      style={[StyleSheet.absoluteFill, styles.root]}
    >
      <StatusBar style="dark" />
      <Image source={require('../../assets/lock-in.png')} style={styles.image} contentFit="contain" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FCFAFD', zIndex: 20, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', maxWidth: 720, aspectRatio: 474 / 280 },
});
