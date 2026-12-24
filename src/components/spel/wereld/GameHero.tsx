import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../../i18n';
import { useHeadFrame, useScreenSize } from '../../../layout';
import { COLORS, PLAY, WORLDS } from '../../../theme/tokens';
import { Cover, COVER_RATIO, type CoverKey } from './Cover';

/**
 * De kop van een spel, voor en na het spelen: zijn omslag over de volle breedte met de
 * terugknop erop, en papier dat er met ronde hoeken over schuift. `badge` hangt op de rand.
 */
export function GameHero({ game, small = false, badge, children }: { game: CoverKey; small?: boolean; badge?: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const frame = useHeadFrame();
  const { width, height } = useScreenSize();
  const world = WORLDS[game];
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(world.bar);
    }, [world.bar]),
  );
  const tall = Math.min(width / COVER_RATIO, height * (small ? 0.27 : 0.42));
  return (
    <View>
      <View style={[styles.above, { backgroundColor: world.bg }, frame ? styles.none : null]} />
      <View style={[{ height: tall + insets.top * 0.6, backgroundColor: world.bg }, frame ? { ...frame, paddingTop: 0, overflow: 'hidden' } : null]}>
        <Cover game={game} style={StyleSheet.absoluteFill} />
        {badge ? <View style={[StyleSheet.absoluteFill, styles.shade]} /> : null}
        {router.canGoBack() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Terug', 'Back')}
            onPress={() => router.back()}
            hitSlop={8}
            style={({ pressed }) => [styles.back, { top: insets.top + 8 }, pressed && styles.pressed]}
          >
            <ChevronLeft color={PLAY.accent} size={24} strokeWidth={3} />
          </Pressable>
        ) : null}
      </View>
      <View style={[styles.sheet, frame ? styles.sheetWide : null]}>
        {badge ? <View style={styles.badge}>{badge}</View> : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Trek je het scherm omlaag, dan loopt de kleur van het spel door in plaats van geel.
  above: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1001 },
  none: { display: 'none' },
  shade: { backgroundColor: 'rgba(14, 26, 54, 0.4)' },
  back: { position: 'absolute', left: 16, width: 48, height: 48, borderRadius: 24, backgroundColor: PLAY.hud, alignItems: 'center', justifyContent: 'center', paddingRight: 2 },
  pressed: { opacity: 0.8 },
  sheet: { marginTop: -30, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: COLORS.paper, paddingHorizontal: 20, paddingTop: 24, gap: 14 },
  // Op een breed scherm is de omslag een kaart, zoals elke kop daar.
  sheetWide: { marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  badge: { alignItems: 'center', marginTop: -96, marginBottom: -4 },
});
