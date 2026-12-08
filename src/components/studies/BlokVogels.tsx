import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyOverview } from '../../api/contract';
import { figureSprite, type FigureKey } from '../../blokken/sprites';
import { formatSpan, formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../../theme/tokens';
import { CardList } from '../ui';

/**
 * De vogels van een blokgroep (december 2026): de haan voor wie vandaag als eerste begon (vanaf
 * 6:00), de uil voor wie gisteren als laatste stopte, de specht voor wie vandaag het langst aan
 * één stuk zat en de zwaluw voor wie vandaag als eerste zijn eigen dagdoel haalde. Een studiedag
 * loopt van 4:00 tot 4:00, dus wie om 2:00 nog begint, telt met zijn einde op de avond ervoor.
 * De server beslist (`AppStudyBirds`); hier staat enkel wie het is.
 */

const DAY = { theme: 'gewoon', night: false };

type Bird = 'haan' | 'uil' | 'specht' | 'zwaluw';
/** In deze volgorde: wie er meer dan een heeft, draagt de eerste op zijn dak. */
const BIRDS: Bird[] = ['haan', 'zwaluw', 'specht', 'uil'];

function holderOf(birds: AppStudyGroup['birds'], bird: Bird) {
  if (!birds) return null;
  if (bird === 'haan') return birds.early;
  if (bird === 'uil') return birds.late;
  if (bird === 'specht') return birds.long ?? null;
  return birds.goal ?? null;
}

/** Welke vogel iemand nu draagt; de haan gaat voor als het dezelfde is. */
export function birdOf(group: AppStudyGroup, userId: string): FigureKey | null {
  return BIRDS.find((bird) => holderOf(group.birds, bird)?.userId === userId) ?? null;
}

/** Alle vogels die iemand nu draagt, in de volgorde van `BIRDS`. */
export function birdsOf(group: AppStudyGroup, userId: string): FigureKey[] {
  return BIRDS.filter((bird) => holderOf(group.birds, bird)?.userId === userId);
}

/** De naam van de vogel, voor naast een naam in de ranglijst. */
export function birdLabel(bird: FigureKey | null | undefined): string | null {
  if (bird === 'haan') return t('vroege vogel', 'early bird');
  if (bird === 'uil') return t('nachtuil', 'night owl');
  if (bird === 'specht') return t('specht', 'woodpecker');
  if (bird === 'zwaluw') return t('zwaluw', 'swallow');
  return null;
}

const TILES: Record<Bird, string> = {
  haan: PIXEL.tiles.yellow,
  uil: PIXEL.tiles.periwinkle,
  specht: PIXEL.tiles.rose,
  zwaluw: PIXEL.tiles.sky,
};

/** De vogel als beeldje, op ware verhouding in een vierkant van `size`. */
export function BirdImage({ bird, size }: { bird: FigureKey; size: number }) {
  const sprite = figureSprite(bird, DAY);
  const fit = size / Math.max(sprite.w, sprite.h);
  return <Image source={{ uri: sprite.uri }} contentFit="fill" style={{ width: sprite.w * fit, height: sprite.h * fit }} />;
}

/** Wie vandaag welke vogel is, als rijen. Niets als er nog geen enkele is. */
export function BirdsCard({ group }: { group: AppStudyGroup }) {
  const birds = group.birds;
  if (!birds || !BIRDS.some((bird) => holderOf(birds, bird))) return null;
  const nameOf = (userId: string) => {
    const member = group.members.find((entry) => entry.userId === userId);
    return member?.isYou ? t('Jij', 'You') : (member?.name.split(/\s+/)[0] ?? t('Iemand', 'Someone'));
  };
  const at = (iso: string) => formatTime(iso, LANG);
  return (
    <CardList>
      {birds.early ? (
        <Row
          bird="haan"
          tile={TILES.haan}
          label={t('Vroege vogel, vandaag', 'Early bird, today')}
          value={t(`${nameOf(birds.early.userId)}, om ${at(birds.early.at)}`, `${nameOf(birds.early.userId)}, at ${at(birds.early.at)}`)}
        />
      ) : null}
      {birds.goal ? (
        <Row
          bird="zwaluw"
          tile={TILES.zwaluw}
          label={t('Eerst aan het dagdoel, vandaag', 'First to the daily goal, today')}
          value={t(`${nameOf(birds.goal.userId)}, om ${at(birds.goal.at)}`, `${nameOf(birds.goal.userId)}, at ${at(birds.goal.at)}`)}
        />
      ) : null}
      {birds.long ? (
        <Row
          bird="specht"
          tile={TILES.specht}
          label={t('Langst aan één stuk, vandaag', 'Longest in one go, today')}
          value={`${nameOf(birds.long.userId)}, ${formatSpan(birds.long.seconds)}`}
        />
      ) : null}
      {birds.late ? (
        <Row
          bird="uil"
          tile={TILES.uil}
          label={t('Nachtuil, gisteren', 'Night owl, yesterday')}
          value={t(`${nameOf(birds.late.userId)}, tot ${at(birds.late.at)}`, `${nameOf(birds.late.userId)}, until ${at(birds.late.at)}`)}
        />
      ) : null}
    </CardList>
  );
}

/** `large`: de titel groot en de uitleg eronder, zoals op Mijn Leuven; anders een klein label boven een naam. */
function Row({ bird, tile, label, value, large = false }: { bird: FigureKey; tile: string; label: string; value: string; large?: boolean }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.tile, { backgroundColor: tile }]}>
        <BirdImage bird={bird} size={30} />
      </View>
      <View style={styles.text}>
        <Text style={large ? styles.value : styles.label}>{label}</Text>
        <Text style={large ? styles.line : styles.value}>{value}</Text>
      </View>
    </View>
  );
}

/** In welke groepen jij nu een vogel bent, met het moment dat het besliste (en bij de specht hoelang). */
export function myBirds(overview: AppStudyOverview): { bird: Bird; at: string; seconds?: number; groups: string[] }[] {
  const out: { bird: Bird; at: string; seconds?: number; groups: string[] }[] = [];
  for (const bird of BIRDS) {
    const mine = overview.groups.flatMap((group) => {
      const me = group.members.find((member) => member.isYou)?.userId;
      const holder = holderOf(group.birds, bird);
      return me && holder?.userId === me ? [{ name: group.name, at: holder.at, seconds: bird === 'specht' ? group.birds?.long?.seconds : undefined }] : [];
    });
    if (mine.length > 0) out.push({ bird, at: mine[0].at, seconds: mine[0].seconds, groups: mine.map((entry) => entry.name) });
  }
  return out;
}

function joined(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${t('en', 'and')} ${names[names.length - 1]}`;
}

function myLine(bird: Bird, at: string, seconds: number | undefined, groups: string[]): { label: string; value: string } {
  const time = formatTime(at, LANG);
  const where = joined(groups);
  if (bird === 'haan')
    return {
      label: t('De haan staat op je dak', 'The rooster is on your roof'),
      value: t(`Je begon vandaag om ${time}, als eerste van ${where}.`, `You started today at ${time}, first in ${where}.`),
    };
  if (bird === 'zwaluw')
    return {
      label: t('De zwaluw staat op je dak', 'The swallow is on your roof'),
      value: t(`Je haalde je dagdoel om ${time}, als eerste van ${where}.`, `You reached your daily goal at ${time}, first in ${where}.`),
    };
  if (bird === 'specht')
    return {
      label: t('De specht staat op je dak', 'The woodpecker is on your roof'),
      value: t(
        `Je zat vandaag ${formatSpan(seconds ?? 0)} aan één stuk, het langst van ${where}.`,
        `You studied ${formatSpan(seconds ?? 0)} in one go today, the longest in ${where}.`,
      ),
    };
  return {
    label: t('De uil staat op je dak', 'The owl is on your roof'),
    value: t(`Je stopte gisteren om ${time}, als laatste van ${where}.`, `You stopped yesterday at ${time}, last in ${where}.`),
  };
}

/** Op Mijn Leuven: welke vogels op je dak staan, en waarom. */
export function MyBirdsCard({ overview }: { overview: AppStudyOverview }) {
  const birds = myBirds(overview);
  if (birds.length === 0) return null;
  return (
    <CardList>
      {birds.map(({ bird, at, seconds, groups }) => (
        <Row key={bird} bird={bird} tile={TILES[bird]} {...myLine(bird, at, seconds, groups)} large />
      ))}
    </CardList>
  );
}

/** De uitleg onder de kaart, één keer: wanneer je haan of uil wordt. */
export const BIRDS_HINT = t(
  'De haan gaat naar wie vanaf 6:00 als eerste begint, de uil naar wie als laatste stopt, de specht naar wie het langst aan één stuk zit en de zwaluw naar wie als eerste zijn eigen dagdoel haalt. Wie voor 4:00 nog begint, telt met zijn einde op de avond ervoor. Een kwartier zitten is genoeg.',
  'The rooster goes to whoever starts first from 6:00, the owl to whoever stops last, the woodpecker to whoever studies longest in one go and the swallow to whoever reaches their own daily goal first. Starting before 4:00 still counts for the evening before, with the time you stop. A quarter of an hour is enough.',
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 64, paddingVertical: SPACING.xs },
  tile: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted },
  value: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  line: { ...TYPE.body, color: COLORS.body },
});
