import { StyleSheet, Text, View } from 'react-native';

import { STUDY_AVATARS, STUDY_BUILDINGS, type AppStudyCollection, type AppStudyKeepsake, type AppStudyOverview } from '../../api/contract';
import type { Look } from '../../blokken/sprites';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, PIXEL } from '../../theme/tokens';
import { PotView, flowersText } from './BlokBoeket';
import { canChooseLandmark, currentLandmark, LANDMARK_TITLE } from './BlokGroot';
import { AvatarImage, BuildingImage, DrawingImage, LandmarkImage } from './blokArt';
import { PICTURE, Tile, TileGrid } from './Tegel';

/** Wat er op een tegel staat zolang je zelf nog niets hebt. */
const EXAMPLE_BUILDING = 'hal';
const SHOWN_AVATARS = ['raket', 'kever', 'integraal'];

/**
 * Onder je eiland op Mijn Leuven (29 december 2026, voorstel 1 uit
 * https://claude.ai/artifact/Y9nr8bAqkzakj85pXY7HFj): je statistieken, je grote bouwwerk, je verzameling, de winkel, en
 * wat anderen achterlieten, als tegels zoals op het scherm van een groep. Tot dan stond alles onder elkaar en
 * scrolde je ruim drie schermen ver.
 */
export function LeuvenTiles({
  overview,
  collection,
  keepsakes,
  look,
}: {
  overview: AppStudyOverview;
  collection: AppStudyCollection | null;
  keepsakes: AppStudyKeepsake[];
  look: Look;
}) {
  const router = useTabRouter();
  const landmark = currentLandmark(overview);
  // Koos je er nog geen, dan staat er een die je kan bouwen, zoals hij wordt.
  const candidate = overview.landmarks?.find((entry) => !entry.completed);
  const shownLandmark = landmark ?? (candidate ? { ...candidate, completed: true } : null);
  const flowers = keepsakes.filter((note) => note.kind === 'bloem');
  const papers = keepsakes.filter((note) => note.kind !== 'bloem');
  const hasShop = overview.coins !== undefined;

  const known = new Set<string>(STUDY_BUILDINGS.map((entry) => entry.key));
  const newest = (collection?.buildings ?? [])
    .filter((entry) => entry.count > 0 && known.has(entry.key))
    .sort((a, b) => (b.firstAt ?? '').localeCompare(a.firstAt ?? ''))[0];
  const mine = overview.avatar && STUDY_AVATARS.some((entry) => entry.key === overview.avatar) ? [overview.avatar] : [];
  const avatars = [...mine, ...SHOWN_AVATARS.filter((key) => !mine.includes(key))].slice(0, 3);

  return (
    <TileGrid>
      <Tile
        title={t('Statistieken', 'Statistics')}
        label={t(`Statistieken, deze week ${formatSpan(overview.weekSeconds)}`, `Statistics, this week ${formatSpan(overview.weekSeconds)}`)}
        onPress={() => router.push('/blok-statistieken')}
      >
        {() => <WeekPicture week={overview.week} />}
      </Tile>
      {shownLandmark && (landmark || canChooseLandmark(overview)) ? (
        <Tile title={t('Bouwwerk', 'Landmark')} label={LANDMARK_TITLE} onPress={() => router.push('/bouwwerk')}>
          {(width) => (
            <View style={!landmark && styles.dim}>
              <LandmarkImage landmark={shownLandmark} look={{ ...look, night: false }} width={Math.min(width - 16, 132)} />
            </View>
          )}
        </Tile>
      ) : null}
      {hasShop ? (
        <Tile title={t('Verzameling', 'Collection')} onPress={() => router.push('/verzameling')}>
          {() => <BuildingImage building={newest?.key ?? EXAMPLE_BUILDING} width={112} />}
        </Tile>
      ) : null}
      {hasShop ? (
        <Tile
          title={t('Winkel', 'Shop')}
          label={t(`Winkel, je hebt ${overview.coins} bakstenen`, `Shop, you have ${overview.coins} bricks`)}
          onPress={() => router.push('/blok-winkel')}
        >
          {(width) => (
            <View style={styles.avatars}>
              {avatars.map((key) => (
                <AvatarImage key={key} avatar={key} size={Math.min(44, Math.floor((width - 28) / 3))} />
              ))}
            </View>
          )}
        </Tile>
      ) : null}
      {papers.length > 0 ? (
        <Tile title={t('Plakboek', 'Scrapbook')} onPress={() => router.push('/plakboek')}>
          {() => <PapersPicture papers={papers} />}
        </Tile>
      ) : null}
      {flowers.length > 0 ? (
        <Tile
          title={t('Boeket', 'Bouquet')}
          label={t(`Boeket, ${flowersText(flowers.length)}`, `Bouquet, ${flowersText(flowers.length)}`)}
          onPress={() => router.push('/boeket')}
        >
          {() => <PotView flowers={flowers} seed="boeket" width={88} />}
        </Tile>
      ) : null}
    </TileGrid>
  );
}

/** Je laatste zeven dagen als balken: geel waar je je doel haalde. */
function WeekPicture({ week }: { week: AppStudyOverview['week'] }) {
  const best = Math.max(1, ...week.map((day) => day.seconds));
  return (
    <View style={styles.week}>
      {week.map((day) => (
        <View key={day.date} style={styles.day}>
          <View style={[styles.bar, day.goalMet && styles.barMet, { height: `${Math.round((day.seconds / best) * 100)}%` }]} />
        </View>
      ))}
    </View>
  );
}

/** Je laatste twee tekeningen, of een briefje als er geen twee zijn. */
function PapersPicture({ papers }: { papers: AppStudyKeepsake[] }) {
  const drawings = papers.filter((note) => note.kind === 'tekening' && note.drawing).slice(0, 2);
  const note = papers.find((entry) => entry.text);
  return (
    <View style={styles.papers}>
      {drawings.map((entry, index) => (
        <View key={entry.id} style={index === 0 ? styles.leafLeft : styles.leafRight}>
          <DrawingImage drawing={entry.drawing!} size={68} radius={8} />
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
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.55 },
  avatars: { flexDirection: 'row', gap: 6 },
  week: { flexDirection: 'row', justifyContent: 'center', gap: '5%', width: '100%', maxWidth: 124, paddingHorizontal: 4, height: PICTURE - 44 },
  day: { flex: 1, maxWidth: 11, height: '100%', justifyContent: 'flex-end', borderRadius: 5, overflow: 'hidden', backgroundColor: COLORS.surface },
  bar: { borderRadius: 5, backgroundColor: COLORS.strong },
  barMet: { backgroundColor: COLORS.yellowDeep },
  papers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  leafLeft: { transform: [{ rotate: '-6deg' }, { translateX: 6 }] },
  leafRight: { transform: [{ rotate: '5deg' }, { translateX: -6 }, { translateY: 8 }] },
  paper: { width: 72, minHeight: 62, justifyContent: 'center', padding: 8, borderRadius: 6, backgroundColor: PIXEL.tiles.yellow },
  paperText: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 14, color: PIXEL.navy },
});
