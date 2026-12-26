import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ChefHat, ChevronDown, ChevronUp, Euro, Leaf, Search, TriangleAlert, Wheat, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppAlmadleBoard } from '../api/contract';
import { fetchAlmadleBoard, finishAlmadleGame, startAlmadleClock } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { usePauseWhilePlaying } from '../blokken/gamePause';
import { GamesGate } from '../components/spel/GameStop';
import { Leaderboard } from '../components/spel/Leaderboard';
import { Cup } from '../components/spel/wereld/Cup';
import { Hud } from '../components/spel/wereld/Hud';
import { StopContext } from '../components/spel/wereld/play';
import { Stage } from '../components/spel/wereld/Stage';
import { Card, ErrorState, Loading } from '../components/ui';
import { IS_EN, t } from '../i18n';
import { useTabRouter } from '../navigation';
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
import { FONTS, PLAY, WORLDS } from '../theme/tokens';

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
  const router = useTabRouter();
  const insets = useSafeAreaInsets();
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

  if (resource.loading && !day) return <Loading label={t('Almadle ophalen', 'Loading Almadle')} />;
  if (!day || !target) return <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;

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

  const stop = () => (router.canGoBack() ? router.back() : router.replace('/spelen'));
  const hud = (
    <Hud>
      <Text style={styles.hudTitle} accessibilityRole="header">
        Almadle
      </Text>
      <View style={styles.turns} accessible accessibilityLabel={playing ? t(`Beurt ${rows.length + 1} van ${max}`, `Guess ${rows.length + 1} of ${max}`) : t(`${rows.length} van ${max} beurten`, `${rows.length} of ${max} tries`)}>
        {Array.from({ length: max }, (_, turn) => (
          <View
            key={turn}
            style={[styles.turn, turn < rows.length && styles.turnUsed, playing && turn === rows.length && styles.turnNow, won && turn === rows.length - 1 && styles.turnWon]}
          />
        ))}
      </View>
    </Hud>
  );

  return (
    <StopContext.Provider value={stop}>
      <Stage world={WORLDS.almadle} hud={hud} bleed>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.tray}>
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
              <View style={styles.end}>
                {won ? <Cup width={104} /> : null}
                <Text style={styles.endTitle}>{won ? t('Proficiat!', 'Well done!') : t('Helaas', 'Too bad')}</Text>
                <Text style={styles.endText}>
                  {won
                    ? t(`Geraden in ${rows.length} van ${max} beurten.`, `Guessed in ${rows.length} of ${max} tries.`)
                    : t('Het gerecht was:', 'The dish was:')}
                </Text>
                <Text style={styles.endDish}>{target.name}</Text>
                <Text style={styles.endText}>{t('Morgen staat er een nieuw gerecht klaar.', 'A new dish is waiting tomorrow.')}</Text>
              </View>
            ) : null}

            {(won || lost) && board ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('Wie het snelst raadde', 'Who guessed fastest')}</Text>
                <Card>
                  <Leaderboard
                    board="almadle"
                    rows={board.board}
                    format={(row) => (row.seconds != null ? `${duration(row.seconds)}  ·  ${row.score}/${max}` : `${row.score}/${max}`)}
                    empty={t('Nog niemand van je vrienden raadde het vandaag.', 'None of your friends guessed it today yet.')}
                  />
                </Card>
              </View>
            ) : null}

            {won || lost ? null : (
              <View style={styles.search}>
                <View style={styles.field}>
                  <Search color={INK} size={21} strokeWidth={2.4} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t('Raad het gerecht', 'Guess the dish')}
                    placeholderTextColor="#5C667F"
                    style={styles.input}
                    autoCorrect={false}
                    accessibilityLabel={t('Zoek een gerecht om te raden', 'Search a dish to guess')}
                    returnKeyType="search"
                  />
                  {query.length > 0 ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('Zoekterm wissen', 'Clear search')} onPress={() => setQuery('')} hitSlop={12}>
                      <X color={INK} size={20} />
                    </Pressable>
                  ) : null}
                </View>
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
                <ColumnHead icon={<Leaf color={INK} size={18} />} label={t('Dieet', 'Diet')} />
                <ColumnHead icon={<Wheat color={INK} size={18} />} label={t('Carbs', 'Carbs')} />
                <ColumnHead icon={<Euro color={INK} size={18} />} label={t('Prijs', 'Price')} />
                <ColumnHead icon={<TriangleAlert color={INK} size={18} />} label={t('Allerg.', 'Allerg.')} full={t('Allergenen', 'Allergens')} />
                <ColumnHead icon={<ChefHat color={INK} size={18} />} label={t('Naam', 'Name')} />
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
          </View>
        </ScrollView>
      </Stage>
    </StopContext.Provider>
  );
}

function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return IS_EN ? `${minutes}m ${seconds % 60}s` : `${minutes} min ${seconds % 60} s`;
}

function ColumnHead({ icon, label, full }: { icon: React.ReactNode; label: string; /** Het hele woord, voor de schermlezer. */ full?: string }) {
  return (
    <View style={styles.head} accessible accessibilityLabel={full ?? label}>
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
          {row.name !== 'correct' ? <Arrow color={row.name === 'close' ? INK : '#FFFFFF'} size={16} strokeWidth={3} /> : null}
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

// Het dienblad is in elk thema hetzelfde, zoals elk spel.
const INK = PLAY.onAccent;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 8, paddingTop: 12 },
  tray: { borderRadius: 34, borderWidth: 8, borderColor: '#F2A06F', backgroundColor: '#EE8D55', padding: 12, gap: 12, boxShadow: '0px 8px 0px #B9521F' },
  hudTitle: { fontFamily: FONTS.bold, fontSize: 18, color: PLAY.hudInk },
  turns: { flex: 1, flexDirection: 'row', gap: 5 },
  turn: { flex: 1, height: 10, borderRadius: 5, backgroundColor: PLAY.hudTrack },
  turnUsed: { backgroundColor: '#8D99B8' },
  turnNow: { backgroundColor: PLAY.accent },
  turnWon: { backgroundColor: PLAY.good },

  photoCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 8, boxShadow: '0px 5px 0px #D9753D' },
  photo: { width: '100%', aspectRatio: 1.5, borderRadius: 18, backgroundColor: '#E6ECF5' },
  caption: { fontFamily: FONTS.bold, fontSize: 15, color: INK, textAlign: 'center', paddingTop: 8, paddingBottom: 2 },
  clock: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18, color: '#34405E', textAlign: 'center', paddingHorizontal: 12, paddingBottom: 6 },

  search: { gap: 8 },
  field: { height: 56, borderRadius: 28, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  input: { flex: 1, minWidth: 0, height: 56, fontFamily: FONTS.semibold, fontSize: 17, color: INK },
  results: { backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden' },
  result: { paddingHorizontal: 20, paddingVertical: 14 },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(14, 26, 54, 0.18)' },
  resultPressed: { backgroundColor: '#FFF1BF' },
  resultText: { fontFamily: FONTS.semibold, fontSize: 16, color: INK },
  noResults: { fontFamily: FONTS.medium, fontSize: 15, color: '#34405E', padding: 20 },

  end: { alignItems: 'center', gap: 4, padding: 20, borderRadius: 24, backgroundColor: '#FFFFFF', boxShadow: '0px 5px 0px #D9753D' },
  section: { gap: 8 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 16, color: INK, paddingHorizontal: 4 },
  endTitle: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, color: INK },
  endText: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: '#34405E', textAlign: 'center' },
  endDish: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25, color: INK, textAlign: 'center', marginBottom: 4 },

  grid: { gap: 9 },
  cells: { flexDirection: 'row', gap: 6 },
  head: { flex: 1, alignItems: 'center', gap: 2 },
  headText: { fontFamily: FONTS.bold, fontSize: 12.5, color: INK },
  guess: { gap: 4 },
  guessName: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 20, color: INK, paddingHorizontal: 2 },
  cell: {
    flex: 1,
    minHeight: 54,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingTop: 4,
    paddingBottom: 8,
    borderBottomWidth: 4,
  },
  cellEmpty: { minHeight: 34, borderRadius: 11, borderBottomWidth: 0, backgroundColor: '#D9753D' },
  cellText: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 16, color: '#FFFFFF', textAlign: 'center' },
  cellSmall: { fontSize: 11, lineHeight: 13 },
  cellTextClose: { color: INK },

  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 18, height: 18, borderRadius: 5, borderBottomWidth: 3 },
  legendText: { fontFamily: FONTS.bold, fontSize: 14, color: INK },
  help: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, color: INK, textAlign: 'center' },
  credit: { fontFamily: FONTS.semibold, fontSize: 13, color: INK, textAlign: 'center' },
});

/** Juist groen, bijna geel, fout navy: ook uit elkaar te houden voor wie rood en groen verwart. */
const CELL: Record<Verdict, { backgroundColor: string; borderBottomColor: string }> = {
  correct: { backgroundColor: '#1C7F53', borderBottomColor: '#125438' },
  close: { backgroundColor: PLAY.accent, borderBottomColor: '#C9981A' },
  wrong: { backgroundColor: '#33405E', borderBottomColor: '#1D2742' },
};
