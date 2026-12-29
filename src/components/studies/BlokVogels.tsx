import { Image } from 'expo-image';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyBirds, AppStudyGroup, AppStudyOverview } from '../../api/contract';
import { withShortNames } from '../../blokken/names';
import { figureSprite, type FigureKey } from '../../blokken/sprites';
import { formatSpan, formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../../theme/tokens';
import { CardList } from '../ui';
import { InfoButton } from './InfoButton';
import { fullNameOf, WhoRow, type Who } from './WhoRow';

/**
 * De vogels van een blokgroep (december 2026): de haan voor wie vandaag als eerste begon (vanaf
 * 6:00), de uil voor wie gisteren als laatste stopte, de specht voor wie vandaag het langst aan
 * één stuk zat en de zwaluw voor wie vandaag als eerste zijn eigen dagdoel haalde. Een studiedag
 * loopt van 4:00 tot 4:00, dus wie om 2:00 nog begint, telt met zijn einde op de avond ervoor.
 * De server beslist (`AppStudyBirds`); hier staat enkel wie het is.
 *
 * Blader je in de ranglijst terug naar een vorige dag, dan zijn het de vogels van die dag
 * (22 december 2026, `AppStudyGroupBoard.birds`), met de uil van die dag zelf.
 */

const DAY = { theme: 'gewoon', night: false };

type Bird = 'haan' | 'uil' | 'specht' | 'zwaluw';
/** In deze volgorde: wie er meer dan een heeft, draagt de eerste op zijn dak. */
const BIRDS: Bird[] = ['haan', 'zwaluw', 'specht', 'uil'];

function holderOf(birds: AppStudyBirds | null | undefined, bird: Bird) {
  if (!birds) return null;
  if (bird === 'haan') return birds.early;
  if (bird === 'uil') return birds.late;
  if (bird === 'specht') return birds.long ?? null;
  return birds.goal ?? null;
}

/** Welke vogel iemand draagt; de haan gaat voor als het dezelfde is. */
export function birdOf(birds: AppStudyBirds | null | undefined, userId: string): FigureKey | null {
  return BIRDS.find((bird) => holderOf(birds, bird)?.userId === userId) ?? null;
}

/** Alle vogels die iemand draagt, in de volgorde van `BIRDS`. */
export function birdsOf(birds: AppStudyBirds | null | undefined, userId: string): FigureKey[] {
  return BIRDS.filter((bird) => holderOf(birds, bird)?.userId === userId);
}

/** Of er minstens een vogel is. */
export function anyBird(birds: AppStudyBirds | null | undefined): boolean {
  return BIRDS.some((bird) => holderOf(birds, bird));
}

/** De naam van de vogel, voor naast een naam in de ranglijst. */
export function birdLabel(bird: FigureKey | null | undefined): string | null {
  if (bird === 'haan') return t('vroege vogel', 'early bird');
  if (bird === 'uil') return t('nachtuil', 'night owl');
  if (bird === 'specht') return t('specht', 'woodpecker');
  if (bird === 'zwaluw') return t('zwaluw', 'swallow');
  return null;
}

/**
 * Eén vlak achter elke vogel (14 december 2026): vier kleuren onder elkaar lazen als vier
 * soorten dingen, terwijl het vier van hetzelfde zijn.
 */
const TILE = PIXEL.tiles.sky;
const TILES: Record<Bird, string> = { haan: TILE, uil: TILE, specht: TILE, zwaluw: TILE };

/** De vogel als beeldje, op ware verhouding in een vierkant van `size`. */
export function BirdImage({ bird, size }: { bird: FigureKey; size: number }) {
  const sprite = figureSprite(bird, DAY);
  const fit = size / Math.max(sprite.w, sprite.h);
  return <Image source={{ uri: sprite.uri }} contentFit="fill" style={{ width: sprite.w * fit, height: sprite.h * fit }} />;
}

/**
 * Wie welke vogel is, als rijen. Niets als er nog geen enkele is. Standaard dicht
 * (14 december 2026): enkel een regel met de vogels die er zijn, en een tik toont wie.
 * `past`: de vogels van een vorige dag, dus zonder "vandaag" en "gisteren".
 */
export function BirdsCard({
  group,
  birds,
  past = false,
}: {
  group: AppStudyGroup;
  birds: AppStudyBirds | null | undefined;
  past?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!birds || !anyBird(birds)) return null;
  const present = BIRDS.filter((bird) => holderOf(birds, bird));
  const members = withShortNames(group.members);
  const whoIs = (userId: string): Who => {
    const member = members.find((entry) => entry.userId === userId);
    return {
      name: member?.isYou ? t('Jij', 'You') : (member?.short ?? t('Iemand', 'Someone')),
      fullName: fullNameOf(member),
    };
  };
  const at = (iso: string) => formatTime(iso, LANG);
  const head = (
    <Pressable
      key="head"
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((value) => !value)}
      style={({ pressed }) => [styles.head, pressed && styles.pressed]}
    >
      <View style={styles.heads}>
        {present.map((bird) => (
          <View key={bird} style={styles.headTile}>
            <BirdImage bird={bird} size={22} />
          </View>
        ))}
      </View>
      <Text style={styles.headTitle}>{t('De rare vogels', 'The odd birds')}</Text>
      <ChevronDown size={20} color={COLORS.muted} style={open ? styles.flipped : undefined} />
    </Pressable>
  );
  if (!open) return <CardList>{head}</CardList>;
  return (
    <CardList>
      {head}
      {birds.early ? (
        <Row
          bird="haan"
          tile={TILES.haan}
          info={BIRD_HINTS.haan}
          label={past ? t('Vroege vogel, die dag', 'Early bird, that day') : t('Vroege vogel, vandaag', 'Early bird, today')}
          who={whoIs(birds.early.userId)}
          value={t(`, om ${at(birds.early.at)}`, `, at ${at(birds.early.at)}`)}
        />
      ) : null}
      {birds.goal ? (
        <Row
          bird="zwaluw"
          tile={TILES.zwaluw}
          info={BIRD_HINTS.zwaluw}
          label={
            past
              ? t('Eerst aan het dagdoel, die dag', 'First to the daily goal, that day')
              : t('Eerst aan het dagdoel, vandaag', 'First to the daily goal, today')
          }
          who={whoIs(birds.goal.userId)}
          value={t(`, om ${at(birds.goal.at)}`, `, at ${at(birds.goal.at)}`)}
        />
      ) : null}
      {birds.long ? (
        <Row
          bird="specht"
          tile={TILES.specht}
          info={BIRD_HINTS.specht}
          label={past ? t('Langst aan één stuk, die dag', 'Longest in one go, that day') : t('Langst aan één stuk, vandaag', 'Longest in one go, today')}
          who={whoIs(birds.long.userId)}
          value={`, ${formatSpan(birds.long.seconds)}`}
        />
      ) : null}
      {birds.late ? (
        <Row
          bird="uil"
          tile={TILES.uil}
          info={BIRD_HINTS.uil}
          label={past ? t('Nachtuil, die dag', 'Night owl, that day') : t('Nachtuil, gisteren', 'Night owl, yesterday')}
          who={whoIs(birds.late.userId)}
          value={t(`, tot ${at(birds.late.at)}`, `, until ${at(birds.late.at)}`)}
        />
      ) : null}
    </CardList>
  );
}

/** `large`: de titel groot en de uitleg eronder, zoals op Mijn Leuven; anders een klein label boven een naam. */
function Row({
  bird,
  tile,
  label,
  who,
  value,
  large = false,
  info,
}: {
  bird: FigureKey;
  tile: string;
  label: string;
  /** Wie de vogel draagt, voor `value`; een tik op de rij toont de volledige naam. */
  who?: Who;
  value: string;
  large?: boolean;
  /** De uitleg van deze vogel, achter een info-icoon rechts. */
  info?: { title: string; text: string };
}) {
  return (
    <View style={styles.row}>
      <WhoRow
        people={who ? [who] : []}
        containerStyle={styles.mainBox}
        style={styles.main}
        inset={48 + SPACING.md}
        accessibilityLabel={`${label}: ${who?.name ?? ''}${value}`}
      >
        <View style={[styles.tile, { backgroundColor: tile }]}>
          <BirdImage bird={bird} size={30} />
        </View>
        <View style={styles.text}>
          <Text style={large ? styles.value : styles.label}>{label}</Text>
          <Text style={large ? styles.line : styles.value}>
            {`${who?.name ?? ''}${value}`}
          </Text>
        </View>
      </WhoRow>
      {info ? (
        <View style={styles.info}>
          <InfoButton title={info.title} text={info.text} />
        </View>
      ) : null}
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
      if (!me || holder?.userId !== me) return [];
      const name = group.kind === 'allFriends' ? t('je vrienden', 'your friends') : group.name;
      return [{ name, at: holder.at, seconds: bird === 'specht' ? group.birds?.long?.seconds : undefined }];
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
/** De uitleg per vogel, achter het info-icoon naast zijn rij. */
const COMMON = t(
  ' Een studiedag loopt van 4:00 tot 4:00.',
  ' A study day runs from 4:00 to 4:00.',
);
export const BIRD_HINTS: Record<Bird, { title: string; text: string }> = {
  haan: {
    title: t('Vroege vogel', 'Early bird'),
    text:
      t(
        'De haan gaat naar wie vandaag vanaf 6:00 als eerste begint te studeren, voor minstens een kwartier. Wie tussen 4:00 en 6:00 begint, telt niet mee: vroeg opstaan is iets anders dan doorgaan.',
        'The rooster goes to whoever starts studying first today from 6:00, for at least a quarter of an hour. Starting between 4:00 and 6:00 does not count: getting up early is not the same as carrying on.',
      ) + COMMON,
  },
  zwaluw: {
    title: t('Zwaluw', 'Swallow'),
    text:
      t(
        'De zwaluw gaat naar wie vandaag als eerste zijn eigen dagdoel haalt. Iedereen heeft zijn eigen doel, en daarvoor telt elke minuut, ook een korte keer.',
        'The swallow goes to whoever reaches their own daily goal first today. Everyone has their own goal, and every minute counts towards it, even a short sitting.',
      ) + COMMON,
  },
  specht: {
    title: t('Specht', 'Woodpecker'),
    text:
      t(
        'De specht gaat naar wie vandaag het langst aan één stuk studeert, zonder te stoppen.',
        'The woodpecker goes to whoever studies longest today in one go, without stopping.',
      ) + COMMON,
  },
  uil: {
    title: t('Nachtuil', 'Night owl'),
    text:
      t(
        'De uil gaat naar wie gisteren als laatste stopte, na minstens een kwartier. Wie na middernacht nog begint maar voor 4:00, telt met zijn einde op de avond ervoor. Blader je terug, dan zie je de uil van die dag zelf.',
        'The owl goes to whoever stopped last yesterday, after at least a quarter of an hour. Starting after midnight but before 4:00 counts, with the time you stop, for the evening before. Go back a day and you see the owl of that day itself.',
      ) + COMMON,
  },
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm, minHeight: 64, paddingVertical: SPACING.sm },
  // Gelijk met de rij, ook als die openstaat.
  info: { marginTop: 8 },
  mainBox: { flex: 1, minWidth: 0 },
  main: { gap: SPACING.md },
  tile: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted },
  value: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  line: { ...TYPE.body, color: COLORS.body },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56 },
  heads: { flexDirection: 'row', gap: 4 },
  headTile: { width: 32, height: 32, borderRadius: 10, backgroundColor: TILE, alignItems: 'center', justifyContent: 'center' },
  headTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  flipped: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
