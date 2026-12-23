import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ChefHat, ChevronDown, ChevronUp, Euro, Leaf, TriangleAlert, Wheat } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppAlmadleBoard } from '../api/contract';
import { fetchAlmadleBoard, finishAlmadleGame, startAlmadleClock } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { usePauseWhilePlaying } from '../blokken/gamePause';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { SearchField } from '../components/SearchField';
import { CARD_SHADOW } from '../components/HomeSection';
import { ScreenState } from '../components/ScreenState';
import { GamesGate } from '../components/spel/GameStop';
import { Board } from '../components/spel/SpelCards';
import { Card, SectionHeading } from '../components/ui';
import { IS_EN, t } from '../i18n';
import { PixelSprite } from '../pixel/PixelSprite';
import { TROPHY } from '../pixel/sprites';
import { nowInLeuven } from '../planning/now';
import {
  almadleImage,
  compareDish,
  fetchAlmadle,
  saveAlmadleGuesses,
  searchText,
  trackAlmadle,
  useAlmadleDone,
  useAlmadleGuesses,
  word,
  type AlmadleDish,
  type AlmadleRow,
  type Verdict,
} from '../spel/almadle';
import { useApp } from '../state/app';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../theme/tokens';

/**
 * Almadle (december 2026): raad het Alma-gerecht van vandaag in zes beurten. Zoals de
 * quiz van de dag één keer per dag, en hetzelfde gerecht als op almadle.be. De foto
 * wordt bij elke beurt scherper; per gok zeggen vijf vakjes wat klopt. Zie
 * `src/spel/almadle.ts`.
 *
 * **Een ranglijst** (21 december 2026, op vraag van de gebruiker): ingelogd loopt er een klok
 * vanaf de eerste keer dat je het spel van die dag opent, op de server (`POST
 * /spel/almadle/start`), en na het einde zie je wie van je vrienden het snelst raadde. Wie
 * vandaag al speelde voor deze versie, krijgt zijn uitslag zonder tijd erbij.
 */
export default function AlmadleScreen() {
  return (
    <GamesGate title="Almadle">
      <Almadle />
    </GamesGate>
  );
}

function Almadle() {
  const date = nowInLeuven().date;
  usePauseWhilePlaying(true);
  const resource = useResource('almadle', () => fetchAlmadle(date), date);
  const guessIds = useAlmadleGuesses(date);
  const done = useAlmadleDone(date);
  const [query, setQuery] = useState('');
  const { viewer } = useApp();
  const [board, setBoard] = useState<AppAlmadleBoard | null>(null);

  // Eén keer per dag en per scherm: de klok starten, of wie al klaar was, zijn uitslag laten
  // tellen als die nog niet op de server stond (gespeeld voor deze versie of zonder netwerk).
  const synced = useRef<string | null>(null);
  useEffect(() => {
    if (!viewer || synced.current === date) return;
    synced.current = date;
    const guesses = guessIds.length;
    void (async () => {
      try {
        let next = done ? await fetchAlmadleBoard(date) : await startAlmadleClock(date);
        if (done && !next.mine?.finished && guesses > 0) next = await finishAlmadleGame({ date, guesses, won: done === 'won' });
        setBoard(next);
      } catch {
        // Zonder antwoord speel je gewoon; de ranglijst ontbreekt dan.
      }
    })();
  }, [viewer, date, done, guessIds.length]);

  const day = resource.data;
  const byId = useMemo(() => new Map((day?.dishes ?? []).map((dish) => [dish.id, dish])), [day]);
  const target = day ? (byId.get(day.targetId) ?? null) : null;
  const rows = useMemo(
    () => (target ? guessIds.map((id) => byId.get(id)).filter((dish): dish is AlmadleDish => Boolean(dish)).map((dish) => compareDish(dish, target)) : []),
    [guessIds, byId, target],
  );
  const results = useMemo(() => {
    const q = searchText(query.trim());
    if (!day || q.length === 0) return [];
    const starts: AlmadleDish[] = [];
    const contains: AlmadleDish[] = [];
    for (const dish of day.dishes) {
      if (guessIds.includes(dish.id)) continue;
      const name = searchText(dish.name);
      if (name.startsWith(q)) starts.push(dish);
      else if (name.includes(q)) contains.push(dish);
    }
    return [...starts, ...contains].slice(0, 6);
  }, [day, query, guessIds]);

  if (resource.loading && !day) return <ScreenState title="Almadle" resource={resource} label={t('Almadle ophalen', 'Loading Almadle')} />;
  if (!day || !target) return <ScreenState title="Almadle" resource={resource} />;

  const max = day.maxAttempts;
  const won = rows.some((row) => row.dish.id === target.id);
  const lost = !won && rows.length >= max;
  const playing = !won && !lost;
  const stage = won || lost ? 10 : rows.length;

  const guess = (dish: AlmadleDish) => {
    if (!playing) return;
    const next = [...guessIds, dish.id];
    const result = dish.id === target.id ? 'won' : next.length >= max ? 'lost' : undefined;
    saveAlmadleGuesses(date, next, result);
    setQuery('');
    if (next.length === 1) trackAlmadle('started', 0, target.id, date);
    if (result) {
      trackAlmadle(result, next.length, target.id, date);
      if (viewer) {
        finishAlmadleGame({ date, guesses: next.length, won: result === 'won' })
          .then(setBoard)
          .catch(() => undefined);
      }
      void Haptics.notificationAsync(result === 'won' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    } else {
      void Haptics.selectionAsync();
    }
  };

  return (
    <HeadScroll head={<PageHead title="Almadle" />} style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.photoCard}>
        <Image
          source={{ uri: almadleImage(date, stage) }}
          style={styles.photo}
          contentFit="cover"
          transition={250}
          accessibilityLabel={
            won || lost
              ? t(`Foto van ${target.name}`, `Photo of ${target.name}`)
              : t('Korrelige foto van het gerecht van vandaag', 'Pixelated photo of today’s dish')
          }
        />
        <Text style={styles.caption}>
          {playing
            ? t(`Beurt ${rows.length + 1} van ${max}`, `Guess ${rows.length + 1} of ${max}`)
            : t('Het gerecht van vandaag', 'Today’s dish')}
        </Text>
        {playing && viewer ? (
          <Text style={styles.clock}>
            {t('De klok loopt: wie het snelst raadt, staat bovenaan bij je vrienden.', 'The clock is running: whoever guesses fastest tops your friends’ board.')}
          </Text>
        ) : null}
      </View>

      {won || lost ? (
        <Card style={styles.end}>
          {won ? <PixelSprite sprite={TROPHY} size={56} /> : null}
          <Text style={styles.endTitle}>{won ? t('Proficiat!', 'Well done!') : t('Helaas', 'Too bad')}</Text>
          <Text style={styles.endText}>
            {won
              ? t(`Geraden in ${rows.length} van ${max} beurten.`, `Guessed in ${rows.length} of ${max} tries.`)
              : t('Het gerecht was:', 'The dish was:')}
          </Text>
          <Text style={styles.endDish}>{target.name}</Text>
          <Text style={styles.endText}>{t('Morgen staat er een nieuw gerecht klaar.', 'A new dish is waiting tomorrow.')}</Text>
        </Card>
      ) : null}

      {(won || lost) && board ? (
        <View style={styles.section}>
          <SectionHeading>{t('Wie het snelst raadde', 'Who guessed fastest')}</SectionHeading>
          <Card>
            <Board
              rows={board.board}
              format={(row) => (row.seconds != null ? `${duration(row.seconds)}  ·  ${row.score}/${max}` : `${row.score}/${max}`)}
              empty={t('Nog niemand van je vrienden raadde het vandaag.', 'None of your friends guessed it today yet.')}
            />
          </Card>
        </View>
      ) : null}

      {won || lost ? null : (
        <View style={styles.search}>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('Raad het gerecht', 'Guess the dish')}
            label={t('Zoek een gerecht om te raden', 'Search a dish to guess')}
            style={styles.searchField}
          />
          {query.trim().length > 0 ? (
            <View style={styles.results}>
              {results.length === 0 ? (
                <Text style={styles.noResults}>{t('Geen gerecht met die naam.', 'No dish with that name.')}</Text>
              ) : (
                results.map((dish, index) => (
                  <Pressable
                    key={dish.id}
                    accessibilityRole="button"
                    accessibilityHint={t('Raad dit gerecht', 'Guess this dish')}
                    onPress={() => guess(dish)}
                    style={({ pressed }) => [styles.result, index > 0 && styles.resultLine, pressed && styles.resultPressed]}
                  >
                    <Text style={styles.resultText}>{dish.name}</Text>
                  </Pressable>
                ))
              )}
            </View>
          ) : null}
        </View>
      )}

      <View style={styles.grid}>
        <View style={styles.cells}>
          <ColumnHead icon={<Leaf color={COLORS.strong} size={18} />} label={t('Dieet', 'Diet')} />
          <ColumnHead icon={<Wheat color={COLORS.strong} size={18} />} label={t('Carbs', 'Carbs')} />
          <ColumnHead icon={<Euro color={COLORS.strong} size={18} />} label={t('Prijs', 'Price')} />
          <ColumnHead icon={<TriangleAlert color={COLORS.strong} size={18} />} label={t('Allergenen', 'Allergens')} />
          <ColumnHead icon={<ChefHat color={COLORS.strong} size={18} />} label={t('Naam', 'Name')} />
        </View>
        {rows.map((row, index) => (
          <GuessRow key={`${row.dish.id}-${index}`} row={row} />
        ))}
        {Array.from({ length: Math.max(0, max - rows.length) }).map((_, index) => (
          <View key={`leeg-${index}`} style={styles.cells}>
            {[0, 1, 2, 3, 4].map((cell) => (
              <View key={cell} style={[styles.cell, styles.cellEmpty]} />
            ))}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <Legend verdict="correct" label={t('Juist', 'Right')} />
        <Legend verdict="close" label={t('Bijna', 'Close')} />
        <Legend verdict="wrong" label={t('Fout', 'Wrong')} />
      </View>
      <Text style={styles.help}>
        {t(
          'Bijna bij de allergenen: een deel klopt. Bij de naam: tot drie letters ernaast; de pijl zegt of de naam langer of korter is.',
          'Close for allergens: some of them match. For the name: up to three letters off; the arrow says whether the name is longer or shorter.',
        )}
      </Text>
      <Text style={styles.credit}>{t('Almadle is van almadle.be.', 'Almadle comes from almadle.be.')}</Text>
    </HeadScroll>
  );
}

function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return IS_EN ? `${minutes}m ${seconds % 60}s` : `${minutes} min ${seconds % 60} s`;
}

function ColumnHead({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.head}>
      {icon}
      <Text style={styles.headText} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

const VERDICT_LABEL: Record<Verdict, string> = {
  correct: t('juist', 'right'),
  close: t('bijna', 'close'),
  wrong: t('fout', 'wrong'),
};

function GuessRow({ row }: { row: AlmadleRow }) {
  const { dish } = row;
  const price = `€ ${dish.price_student.toFixed(2).replace('.', t(',', '.'))}`;
  const allergens = dish.allergens.length > 0 ? dish.allergens.map(word).join(', ') : t('Geen', 'None');
  const Arrow = row.nameDiff > 0 ? ChevronDown : ChevronUp;
  return (
    <View style={styles.guess}>
      <Text style={styles.guessName} numberOfLines={1}>
        {dish.name}
      </Text>
      <View
        style={styles.cells}
        accessible
        accessibilityLabel={[
          dish.name,
          `${t('dieet', 'diet')} ${word(dish.diet)}, ${VERDICT_LABEL[row.diet]}`,
          `${t('carbs', 'carbs')} ${word(dish.carb_source)}, ${VERDICT_LABEL[row.carbs]}`,
          `${t('prijs', 'price')} ${price}, ${VERDICT_LABEL[row.price]}`,
          `${t('allergenen', 'allergens')} ${allergens}, ${VERDICT_LABEL[row.allergens]}`,
          `${t('naam', 'name')} ${dish.name.length} ${t('letters', 'letters')}, ${VERDICT_LABEL[row.name]}${
            row.name === 'correct' ? '' : row.nameDiff > 0 ? t(', korter', ', shorter') : t(', langer', ', longer')
          }`,
        ].join('. ')}
      >
        <Cell verdict={row.diet} text={word(dish.diet)} />
        <Cell verdict={row.carbs} text={word(dish.carb_source)} />
        <Cell verdict={row.price} text={price} />
        <Cell verdict={row.allergens} text={allergens} small />
        <Cell verdict={row.name} text={String(dish.name.length)}>
          {row.name !== 'correct' ? <Arrow color={row.name === 'close' ? COLORS.ink : PIXEL.white} size={14} /> : null}
        </Cell>
      </View>
    </View>
  );
}

function Cell({ verdict, text, small = false, children }: { verdict: Verdict; text: string; small?: boolean; children?: React.ReactNode }) {
  return (
    <View style={[styles.cell, CELL[verdict]]}>
      <Text style={[styles.cellText, small && styles.cellSmall, verdict === 'close' && styles.cellTextClose]} numberOfLines={small ? 3 : 2}>
        {text}
      </Text>
      {children}
    </View>
  );
}

function Legend({ verdict, label }: { verdict: Verdict; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, CELL[verdict]]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  photoCard: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.sm, ...CARD_SHADOW },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14, backgroundColor: COLORS.paper2 },
  caption: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.body, textAlign: 'center', paddingTop: SPACING.sm, paddingBottom: 2 },

  search: { gap: SPACING.sm },
  searchField: { margin: 0 },
  results: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden', ...CARD_SHADOW },
  result: { paddingHorizontal: SPACING.lg, paddingVertical: 13 },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultPressed: { backgroundColor: COLORS.paper2 },
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  noResults: { ...TYPE.small, color: COLORS.body, padding: SPACING.lg },

  end: { alignItems: 'center', gap: SPACING.xs, paddingVertical: SPACING.lg },
  section: { gap: SPACING.sm },
  clock: { ...TYPE.small, color: COLORS.muted, textAlign: 'center', paddingHorizontal: SPACING.md, paddingBottom: SPACING.sm },
  endTitle: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.strong },
  endText: { ...TYPE.small, color: COLORS.body, textAlign: 'center' },
  endDish: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, textAlign: 'center', marginBottom: SPACING.xs },

  grid: { gap: SPACING.sm, marginTop: SPACING.xs },
  cells: { flexDirection: 'row', gap: 6 },
  head: { flex: 1, alignItems: 'center', gap: 2 },
  headText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.4, color: COLORS.strong, textTransform: 'uppercase' },
  guess: { gap: 3 },
  guessName: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.body, paddingHorizontal: 2 },
  cell: {
    flex: 1,
    minHeight: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingVertical: 4,
    borderWidth: 2,
  },
  cellEmpty: { borderColor: COLORS.line2, backgroundColor: 'transparent' },
  cellText: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15, color: PIXEL.white, textAlign: 'center' },
  cellSmall: { fontSize: 10, lineHeight: 12 },
  cellTextClose: { color: COLORS.ink },

  legend: { flexDirection: 'row', justifyContent: 'center', gap: SPACING.lg, marginTop: SPACING.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 16, height: 16, borderRadius: 4, borderWidth: 2 },
  legendText: { ...TYPE.small, color: COLORS.body },
  help: { ...TYPE.small, color: COLORS.body, textAlign: 'center' },
  credit: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
});

/** Juist groen, bijna wit met een rand, fout baksteenrood: de kleuren van de site, uit `PIXEL`. */
const CELL: Record<Verdict, { backgroundColor: string; borderColor: string }> = {
  correct: { backgroundColor: PIXEL.green, borderColor: PIXEL.green },
  close: { backgroundColor: COLORS.surface, borderColor: COLORS.strong },
  wrong: { backgroundColor: PIXEL.brick2, borderColor: PIXEL.brick2 },
};
