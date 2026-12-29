import { Pressable, StyleSheet, Text, View } from 'react-native';

import { STUDY_AVATARS, STUDY_BUILDINGS, type AppStudyCollection, type AppStudyOverview } from '../../api/contract';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { AvatarImage, BuildingImage, Coins } from './blokArt';

/** Wat er op de tegel staat zolang je nog niets bouwde. */
const EXAMPLES = ['hal', 'cba', 'park'];
const SHOWN_AVATARS = ['raket', 'kever', 'integraal'];

/**
 * De verzameling en de winkel op Blokken, als twee lage tegels naast elkaar (december 2026); op Mijn
 * Leuven staan ze tussen de andere tegels (`LeuvenTegels.tsx`). Een server zonder muntjes heeft ze niet.
 */
export function ShowcaseTiles({
  overview,
  collection,
}: {
  overview: AppStudyOverview;
  collection: AppStudyCollection | null;
}) {
  const router = useTabRouter();
  if (overview.coins === undefined) return null;

  const total = STUDY_BUILDINGS.length;
  const known = new Set<string>(STUDY_BUILDINGS.map((entry) => entry.key));
  const built = (collection?.buildings ?? [])
    .filter((entry) => entry.count > 0 && known.has(entry.key))
    .sort((a, b) => (b.firstAt ?? '').localeCompare(a.firstAt ?? ''));
  const buildings = [...built.map((entry) => entry.key), ...EXAMPLES.filter((key) => !built.some((entry) => entry.key === key))];
  const count = collection ? t(`${built.length} van ${total}`, `${built.length} of ${total}`) : t('Gebouwen', 'Buildings');

  const mine = overview.avatar && STUDY_AVATARS.some((entry) => entry.key === overview.avatar) ? [overview.avatar] : [];
  const avatars = [...mine, ...SHOWN_AVATARS.filter((key) => !mine.includes(key))].slice(0, 3);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Verzameling, ${count} gebouwen`, `Collection, ${count} buildings`)}
        onPress={() => router.push('/verzameling')}
        style={({ pressed }) => [styles.tile, styles.low, pressed && styles.pressed]}
      >
        <BuildingImage building={buildings[0]} width={40} />
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {t('Verzameling', 'Collection')}
          </Text>
          <Text style={styles.line} numberOfLines={1}>
            {count}
          </Text>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Winkel, je hebt ${overview.coins} bakstenen`, `Shop, you have ${overview.coins} bricks`)}
        onPress={() => router.push('/blok-winkel')}
        style={({ pressed }) => [styles.tile, styles.low, pressed && styles.pressed]}
      >
        <AvatarImage avatar={avatars[0]} size={36} />
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {t('Winkel', 'Shop')}
          </Text>
          <Coins amount={overview.coins} size={20} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', gap: SPACING.md },
  tile: { flex: 1, minWidth: 0, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  low: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  line: { ...TYPE.small, color: COLORS.muted },
  pressed: { opacity: 0.6 },
});
