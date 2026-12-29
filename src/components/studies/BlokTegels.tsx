import { Pressable, StyleSheet, Text, View } from 'react-native';

import { STUDY_AVATARS, STUDY_BUILDINGS, type AppStudyCollection, type AppStudyKeepsake, type AppStudyOverview } from '../../api/contract';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { PotView, flowersText } from './BlokBoeket';
import { AvatarImage, BuildingImage, Coins, DrawingImage, ProgressBar } from './blokArt';

/** Wat er op de tegel staat zolang je nog niets bouwde. */
const EXAMPLES = ['hal', 'cba', 'park'];
const SHOWN_AVATARS = ['raket', 'kever', 'integraal'];

/**
 * De verzameling en de winkel, naast elkaar (december 2026): op Blokken als twee
 * lage tegels, op Mijn Leuven groot, met wat je al bouwde en enkele avatars. Een
 * server zonder muntjes heeft ze allebei niet.
 */
export function ShowcaseTiles({
  overview,
  collection,
  large = false,
}: {
  overview: AppStudyOverview;
  collection: AppStudyCollection | null;
  large?: boolean;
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
  const medals = collection?.achievements ?? [];
  const medalsDone = medals.filter((entry) => entry.achievedAt).length;

  const mine = overview.avatar && STUDY_AVATARS.some((entry) => entry.key === overview.avatar) ? [overview.avatar] : [];
  const avatars = [...mine, ...SHOWN_AVATARS.filter((key) => !mine.includes(key))].slice(0, 3);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Verzameling, ${count} gebouwen`, `Collection, ${count} buildings`)}
        onPress={() => router.push('/verzameling')}
        style={({ pressed }) => [styles.tile, large ? styles.tall : styles.low, pressed && styles.pressed]}
      >
        {large ? (
          <View style={styles.stage}>
            <BuildingImage building={buildings[0]} width={104} />
          </View>
        ) : (
          <BuildingImage building={buildings[0]} width={40} />
        )}
        <View style={large ? styles.largeText : styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {t('Verzameling', 'Collection')}
          </Text>
          <Text style={styles.line} numberOfLines={1}>
            {large && collection ? t(`${count} gebouwen`, `${count} buildings`) : count}
          </Text>
          {large ? (
            <>
              <ProgressBar share={built.length / total} />
              {medals.length > 0 ? (
                <Text style={styles.line} numberOfLines={1}>
                  {t(`${medalsDone} van ${medals.length} prestaties`, `${medalsDone} of ${medals.length} achievements`)}
                </Text>
              ) : null}
            </>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Winkel, je hebt ${overview.coins} bakstenen`, `Shop, you have ${overview.coins} bricks`)}
        onPress={() => router.push('/blok-winkel')}
        style={({ pressed }) => [styles.tile, large ? styles.tall : styles.low, pressed && styles.pressed]}
      >
        {large ? (
          <View style={styles.stage}>
            <View style={styles.avatars}>
              {avatars.map((key) => (
                <AvatarImage key={key} avatar={key} size={44} />
              ))}
            </View>
          </View>
        ) : (
          <AvatarImage avatar={avatars[0]} size={36} />
        )}
        <View style={large ? styles.largeText : styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            {t('Winkel', 'Shop')}
          </Text>
          {large ? (
            <Text style={styles.line} numberOfLines={1}>
              {t("Avatars en thema's", 'Avatars and themes')}
            </Text>
          ) : null}
          <Coins amount={overview.coins} size={20} />
        </View>
      </Pressable>
    </View>
  );
}

/**
 * Je plakboek en je boeket (29 december 2026): alles wat anderen ooit op je eiland achterlieten.
 * Een tegel staat er pas als er iets in zit.
 */
export function KeepsakeTiles({ notes }: { notes: AppStudyKeepsake[] }) {
  const router = useTabRouter();
  const flowers = notes.filter((note) => note.kind === 'bloem');
  const papers = notes.filter((note) => note.kind !== 'bloem');
  const drawings = papers.filter((note) => note.kind === 'tekening' && note.drawing);
  const words = papers.length - drawings.length;
  if (notes.length === 0) return null;
  const paperText = [
    drawings.length > 0 ? (drawings.length === 1 ? t('1 tekening', '1 drawing') : t(`${drawings.length} tekeningen`, `${drawings.length} drawings`)) : null,
    words > 0 ? (words === 1 ? t('1 briefje', '1 note') : t(`${words} briefjes`, `${words} notes`)) : null,
  ]
    .filter(Boolean)
    .join(', ');
  const note = papers.find((entry) => entry.text);
  return (
    <View style={styles.row}>
      {papers.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`Plakboek, ${paperText}`, `Scrapbook, ${paperText}`)}
          onPress={() => router.push('/plakboek')}
          style={({ pressed }) => [styles.tile, styles.tall, pressed && styles.pressed]}
        >
          <View style={styles.stage}>
            {drawings.slice(0, 2).map((entry, index) => (
              <View key={entry.id} style={index === 0 ? styles.leafLeft : styles.leafRight}>
                <DrawingImage drawing={entry.drawing!} size={70} radius={8} />
              </View>
            ))}
            {drawings.length < 2 && note ? (
              <View style={[styles.paper, drawings.length > 0 && styles.leafRight]}>
                <Text style={styles.paperText} numberOfLines={3}>
                  {note.text}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.largeText}>
            <Text style={styles.title} numberOfLines={1}>
              {t('Plakboek', 'Scrapbook')}
            </Text>
            <Text style={styles.line} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {paperText}
            </Text>
          </View>
        </Pressable>
      ) : null}
      {flowers.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`Boeket, ${flowersText(flowers.length)}`, `Bouquet, ${flowersText(flowers.length)}`)}
          onPress={() => router.push('/boeket')}
          style={({ pressed }) => [styles.tile, styles.tall, pressed && styles.pressed]}
        >
          <View style={styles.stage}>
            <PotView flowers={flowers} seed="boeket" width={96} />
          </View>
          <View style={styles.largeText}>
            <Text style={styles.title} numberOfLines={1}>
              {t('Boeket', 'Bouquet')}
            </Text>
            <Text style={styles.line} numberOfLines={1}>
              {flowersText(flowers.length)}
            </Text>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  leafLeft: { transform: [{ rotate: '-6deg' }, { translateX: 6 }] },
  leafRight: { transform: [{ rotate: '5deg' }, { translateX: -6 }, { translateY: 8 }] },
  paper: { width: 72, minHeight: 62, justifyContent: 'center', padding: 8, borderRadius: 6, backgroundColor: PIXEL.tiles.yellow },
  paperText: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 14, color: PIXEL.navy },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', gap: SPACING.md },
  tile: { flex: 1, minWidth: 0, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  low: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm },
  tall: { padding: 14, gap: SPACING.sm },
  stage: { height: 116, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.sm },
  largeText: { gap: 5 },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  line: { ...TYPE.small, color: COLORS.muted },
  pressed: { opacity: 0.6 },
});
