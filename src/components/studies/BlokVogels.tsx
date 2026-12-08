import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyOverview } from '../../api/contract';
import { figureSprite, type FigureKey } from '../../blokken/sprites';
import { formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../../theme/tokens';
import { CardList } from '../ui';

/**
 * De haan en de uil van een blokgroep (december 2026): wie vandaag als eerste begon (vanaf
 * 6:00) en wie gisteren als laatste stopte. Een studiedag loopt van 4:00 tot 4:00, dus wie om
 * 2:00 nog begint, telt met zijn einde op de avond ervoor. De server beslist (`AppStudyBirds`);
 * hier staat enkel wie het is.
 */

const DAY = { theme: 'gewoon', night: false };

/** Welke vogel iemand nu draagt; de haan gaat voor als het dezelfde is. */
export function birdOf(group: AppStudyGroup, userId: string): FigureKey | null {
  if (group.birds?.early?.userId === userId) return 'haan';
  if (group.birds?.late?.userId === userId) return 'uil';
  return null;
}

/** De vogel als beeldje, op ware verhouding in een vierkant van `size`. */
export function BirdImage({ bird, size }: { bird: FigureKey; size: number }) {
  const sprite = figureSprite(bird, DAY);
  const fit = size / Math.max(sprite.w, sprite.h);
  return <Image source={{ uri: sprite.uri }} contentFit="fill" style={{ width: sprite.w * fit, height: sprite.h * fit }} />;
}

/** Wie vandaag de haan en gisteren de uil is, als twee rijen. Niets als er nog geen van beide is. */
export function BirdsCard({ group }: { group: AppStudyGroup }) {
  const birds = group.birds;
  if (!birds || (!birds.early && !birds.late)) return null;
  const nameOf = (userId: string) => {
    const member = group.members.find((entry) => entry.userId === userId);
    return member?.isYou ? t('Jij', 'You') : (member?.name.split(/\s+/)[0] ?? t('Iemand', 'Someone'));
  };
  return (
    <CardList>
      {birds.early ? (
        <Row
          bird="haan"
          tile={PIXEL.tiles.yellow}
          label={t('Vroege vogel, vandaag', 'Early bird, today')}
          value={t(`${nameOf(birds.early.userId)}, om ${formatTime(birds.early.at, LANG)}`, `${nameOf(birds.early.userId)}, at ${formatTime(birds.early.at, LANG)}`)}
        />
      ) : null}
      {birds.late ? (
        <Row
          bird="uil"
          tile={PIXEL.tiles.periwinkle}
          label={t('Nachtuil, gisteren', 'Night owl, yesterday')}
          value={t(`${nameOf(birds.late.userId)}, tot ${formatTime(birds.late.at, LANG)}`, `${nameOf(birds.late.userId)}, until ${formatTime(birds.late.at, LANG)}`)}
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

/** In welke groepen jij nu de haan of de uil bent, met het moment dat het besliste. */
export function myBirds(overview: AppStudyOverview): { bird: FigureKey; at: string; groups: string[] }[] {
  const out: { bird: FigureKey; at: string; groups: string[] }[] = [];
  for (const bird of ['haan', 'uil'] as const) {
    const mine = overview.groups.flatMap((group) => {
      const me = group.members.find((member) => member.isYou)?.userId;
      const holder = bird === 'haan' ? group.birds?.early : group.birds?.late;
      return me && holder?.userId === me ? [{ name: group.name, at: holder.at }] : [];
    });
    if (mine.length > 0) out.push({ bird, at: mine[0].at, groups: mine.map((entry) => entry.name) });
  }
  return out;
}

function joined(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} ${t('en', 'and')} ${names[names.length - 1]}`;
}

/** Op Mijn Leuven: dat de haan of de uil op je dak staat, en waarom. */
export function MyBirdsCard({ overview }: { overview: AppStudyOverview }) {
  const birds = myBirds(overview);
  if (birds.length === 0) return null;
  return (
    <CardList>
      {birds.map(({ bird, at, groups }) =>
        bird === 'haan' ? (
          <Row
            key={bird}
            bird={bird}
            tile={PIXEL.tiles.yellow}
            label={t('De haan staat op je dak', 'The rooster is on your roof')}
            value={t(
              `Je begon vandaag om ${formatTime(at, LANG)}, als eerste van ${joined(groups)}.`,
              `You started today at ${formatTime(at, LANG)}, first in ${joined(groups)}.`,
            )}
            large
          />
        ) : (
          <Row
            key={bird}
            bird={bird}
            tile={PIXEL.tiles.periwinkle}
            label={t('De uil staat op je dak', 'The owl is on your roof')}
            value={t(
              `Je stopte gisteren om ${formatTime(at, LANG)}, als laatste van ${joined(groups)}.`,
              `You stopped yesterday at ${formatTime(at, LANG)}, last in ${joined(groups)}.`,
            )}
            large
          />
        ),
      )}
    </CardList>
  );
}

/** De uitleg onder de kaart, één keer: wanneer je haan of uil wordt. */
export const BIRDS_HINT = t(
  'De haan gaat naar wie vanaf 6:00 als eerste begint, de uil naar wie als laatste stopt. Wie voor 4:00 nog begint, telt met zijn einde op de avond ervoor. Een kwartier zitten is genoeg.',
  'The rooster goes to whoever starts first from 6:00, the owl to whoever stops last. Starting before 4:00 still counts for the evening before, with the time you stop. A quarter of an hour is enough.',
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 64, paddingVertical: SPACING.xs },
  tile: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted },
  value: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  line: { ...TYPE.body, color: COLORS.body },
});
