import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppAlmadleBoard } from '../api/contract';
import { fetchAlmadleBoard, finishAlmadleGame, startAlmadleClock } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { usePauseWhilePlaying } from '../blokken/gamePause';
import { Pix } from '../components/spel/blok/Pix';
import { Confetti, Kom } from '../components/spel/blok/sfeer';
import { GamesGate } from '../components/spel/GameStop';
import { Leaderboard } from '../components/spel/Leaderboard';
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
import { beker } from '../spel/blok/studio';
import { useApp } from '../state/app';
import { FONTS, PLAY, WORLDS } from '../theme/tokens';

/**
 * Almadle (december 2026): raad het Alma-gerecht van vandaag in zes beurten. Zoals de
 * quiz van de dag één keer per dag, en hetzelfde gerecht als op almadle.be. De foto
 * wordt bij elke beurt scherper; per gok zeggen vijf vakjes wat klopt. Zie
 * `src/spel/almadle.ts`.
 *
 * **De vorm** (29 december 2026): de foto groot bovenaan, tegen een effen vlak in de kleur van de
 * Alma, en elke gok een witte kaart met de laatste bovenaan. Wat fout is, blijft grijs, zodat juist
 * en bijna eruit springen. Het dienblad en een achtergrond in pixels vond de gebruiker lelijk.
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
  // Net gewonnen, en niet al eerder vandaag: dan vliegt er confetti.
  const [fresh, setFresh] = useState(false);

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
      setFresh(result === 'won');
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
      <Stage world={WORLD} hud={hud} bleed backdrop={<View style={[styles.top, { height: insets.top + 230 }]} />}>
        <ScrollView
          style={styles.root}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 20 }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <View style={styles.photoCard}>
            <Image
              source={{ uri: almadleImage(date, stage) }}
              style={styles.photo}
              contentFit="cover"
              transition={250}
              accessibilityLabel={
                playing ? t('Korrelige foto van het gerecht van vandaag', 'Pixelated photo of today’s dish') : t(`Foto van ${target.name}`, `Photo of ${target.name}`)
              }
            />
          </View>

          {playing ? (
            <View style={styles.search}>
              <View style={styles.field}>
                <Search color={INK} size={21} strokeWidth={2.4} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('Welk gerecht is dit?', 'Which dish is this?')}
                  placeholderTextColor="#6B7489"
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
          ) : (
            <View style={[styles.card, styles.end]}>
              {won ? (
                <Kom y={16} schaal={0.7}>
                  <Pix id="beker" maak={beker} px={2} />
                </Kom>
              ) : null}
              <Text style={styles.endTitle}>{won ? t('Proficiat!', 'Well done!') : t('Niet geraden', 'Not this time')}</Text>
              <Text style={styles.endText}>
                {won ? t(`Geraden in ${rows.length} van ${max} beurten: `, `Guessed in ${rows.length} of ${max} tries: `) : t('Het was ', 'It was ')}
                <Text style={styles.endDish}>{target.name}</Text>.
              </Text>
              <Text style={styles.endText}>{t('Morgen staat er een nieuw gerecht klaar.', 'A new dish is waiting tomorrow.')}</Text>
            </View>
          )}

          {!playing && board ? (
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

          {rows.length > 0 ? (
            <>
              <View style={styles.legend}>
                <Legend verdict="correct" label={t('Juist', 'Right')} />
                <Legend verdict="close" label={t('Bijna', 'Close')} />
                <Legend verdict="wrong" label={t('Fout', 'Wrong')} />
              </View>
              {rows
                .map((row, index) => <GuessRow key={`${row.dish.id}-${index}`} row={row} turn={index + 1} />)
                .reverse()}
            </>
          ) : (
            <View style={[styles.card, styles.how]}>
              <Text style={styles.howTitle}>{t('Zo werkt het', 'How it works')}</Text>
              <Text style={styles.howText}>
                {t(
                  `Raad het Alma-gerecht van vandaag in ${max} beurten. Na elke beurt wordt de foto scherper, en je ziet wat er al klopt.`,
                  `Guess today's Alma dish in ${max} tries. After each try the photo gets sharper, and you see what is already right.`,
                )}
              </Text>
              {viewer ? (
                <Text style={styles.howText}>
                  {t('De klok loopt: wie het snelst raadt, staat bovenaan bij je vrienden.', 'The clock is running: whoever guesses fastest tops your friends’ board.')}
                </Text>
              ) : null}
            </View>
          )}

          {rows.length > 0 ? (
            <Text style={styles.help}>
              {t(
                'Bijna bij de allergenen: een deel klopt. Bij de letters van de naam: hoogstens drie ernaast. De pijl zegt of de naam langer of korter is.',
                'Close for allergens: some of them match. For the letters of the name: at most three off. The arrow says whether the name is longer or shorter.',
              )}
            </Text>
          ) : null}
          <Text style={styles.credit}>{t('Almadle is van almadle.be.', 'Almadle comes from almadle.be.')}</Text>
        </ScrollView>
        {fresh ? <Confetti zaad={7} /> : null}
      </Stage>
    </StopContext.Provider>
  );
}

function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return IS_EN ? `${minutes}m ${seconds % 60}s` : `${minutes} min ${seconds % 60} s`;
}

const VERDICT_LABEL: Record<Verdict, string> = {
  correct: t('juist', 'right'),
  close: t('bijna', 'close'),
  wrong: t('fout', 'wrong'),
};

/** Een gok: de naam van het gerecht, en vijf vakjes die zeggen wat er klopt. */
function GuessRow({ row, turn }: { row: AlmadleRow; turn: number }) {
  const { dish } = row;
  const price = `€ ${dish.price_student.toFixed(2).replace('.', t(',', '.'))}`;
  const allergens = dish.allergens.length > 0 ? dish.allergens.map(word).join(', ') : t('Geen', 'None');
  const Arrow = row.nameDiff > 0 ? ChevronDown : ChevronUp;
  return (
    <View
      style={[styles.card, styles.guess]}
      accessible
      accessibilityLabel={[
        t(`Beurt ${turn}: ${dish.name}`, `Guess ${turn}: ${dish.name}`),
        `${t('dieet', 'diet')} ${word(dish.diet)}, ${VERDICT_LABEL[row.diet]}`,
        `${t('carbs', 'carbs')} ${word(dish.carb_source)}, ${VERDICT_LABEL[row.carbs]}`,
        `${t('prijs', 'price')} ${price}, ${VERDICT_LABEL[row.price]}`,
        `${t('allergenen', 'allergens')} ${allergens}, ${VERDICT_LABEL[row.allergens]}`,
        `${t('naam', 'name')} ${dish.name.length} ${t('letters', 'letters')}, ${VERDICT_LABEL[row.name]}${
          row.name === 'correct' ? '' : row.nameDiff > 0 ? t(', korter', ', shorter') : t(', langer', ', longer')
        }`,
      ].join('. ')}
    >
      <View style={styles.guessHead}>
        <Text style={styles.guessTurn}>{turn}</Text>
        <Text style={styles.guessName} numberOfLines={2}>
          {dish.name}
        </Text>
      </View>
      <View style={styles.cells}>
        <Cell verdict={row.diet} label={t('Dieet', 'Diet')} text={word(dish.diet)} grow={1.25} />
        <Cell verdict={row.carbs} label={t('Carbs', 'Carbs')} text={word(dish.carb_source)} />
        <Cell verdict={row.price} label={t('Prijs', 'Price')} text={price} grow={0.85} />
      </View>
      <View style={styles.cells}>
        <Cell verdict={row.allergens} label={t('Allergenen', 'Allergens')} text={allergens} grow={2.25} wide />
        <Cell verdict={row.name} label={t('Letters', 'Letters')} text={String(dish.name.length)} grow={0.85}>
          {row.name !== 'correct' ? <Arrow color={CELL[row.name].ink} size={18} strokeWidth={3} /> : null}
        </Cell>
      </View>
    </View>
  );
}

function Cell({ verdict, label, text, grow = 1, wide = false, children }: { verdict: Verdict; label: string; text: string; /** Hoe breed, in delen van de rij. */ grow?: number; wide?: boolean; children?: React.ReactNode }) {
  const { back, ink } = CELL[verdict];
  return (
    <View style={[styles.cell, wide && styles.cellWide, { backgroundColor: back, flexGrow: grow }]}>
      <Text style={[styles.cellLabel, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.cellValue}>
        <Text style={[styles.cellText, wide && styles.cellTextWide, { color: ink }]} numberOfLines={wide ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {text}
        </Text>
        {children}
      </View>
    </View>
  );
}

function Legend({ verdict, label }: { verdict: Verdict; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, { backgroundColor: CELL[verdict].back }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

// In elk thema hetzelfde, zoals elk spel.
const INK = PLAY.onAccent;
const SOFT = '#4A5470';
const WORLD = { ...WORLDS.almadle, bg: '#FFF7EE', floor: '#FFF7EE' };
const SHADOW = '0px 1px 2px rgba(96, 48, 16, 0.10), 0px 8px 22px rgba(96, 48, 16, 0.10)';

/** Juist groen, bijna geel, fout grijs: ook uit elkaar te houden voor wie rood en groen verwart. */
const CELL: Record<Verdict, { back: string; ink: string }> = {
  correct: { back: '#1C7F53', ink: '#FFFFFF' },
  close: { back: PLAY.accent, ink: PLAY.onAccent },
  wrong: { back: '#ECEEF3', ink: SOFT },
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { backgroundColor: WORLDS.almadle.bg, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 14, gap: 12 },
  hudTitle: { fontFamily: FONTS.bold, fontSize: 18, color: PLAY.hudInk },
  turns: { flex: 1, flexDirection: 'row', gap: 5 },
  turn: { flex: 1, height: 10, borderRadius: 5, backgroundColor: PLAY.hudTrack },
  turnUsed: { backgroundColor: '#8D99B8' },
  turnNow: { backgroundColor: PLAY.accent },
  turnWon: { backgroundColor: PLAY.good },

  card: { backgroundColor: '#FFFFFF', borderRadius: 20, boxShadow: SHADOW },
  photoCard: { borderRadius: 26, backgroundColor: '#FFFFFF', padding: 6, boxShadow: '0px 14px 32px rgba(96, 40, 8, 0.28)' },
  photo: { width: '100%', aspectRatio: 1.4, borderRadius: 21, backgroundColor: '#F3E6DA' },

  search: { gap: 8 },
  field: { height: 58, borderRadius: 29, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderWidth: 2, borderColor: INK },
  input: { flex: 1, minWidth: 0, height: 54, fontFamily: FONTS.semibold, fontSize: 17, color: INK, padding: 0, outlineWidth: 0 },
  results: { backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(96, 48, 16, 0.12)' },
  result: { paddingHorizontal: 20, paddingVertical: 14 },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(14, 26, 54, 0.18)' },
  resultPressed: { backgroundColor: '#FFF1BF' },
  resultText: { fontFamily: FONTS.semibold, fontSize: 16, color: INK },
  noResults: { fontFamily: FONTS.medium, fontSize: 15, color: SOFT, padding: 20 },

  how: { padding: 18, gap: 6 },
  howTitle: { fontFamily: FONTS.bold, fontSize: 17, color: INK },
  howText: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 22, color: SOFT },

  end: { alignItems: 'center', gap: 6, padding: 20 },
  section: { gap: 8 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 16, color: INK, paddingHorizontal: 4 },
  endTitle: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, color: INK },
  endText: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 23, color: SOFT, textAlign: 'center' },
  endDish: { fontFamily: FONTS.bold, color: INK },

  guess: { padding: 12, gap: 6 },
  guessHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 2, paddingBottom: 3 },
  guessTurn: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden', backgroundColor: INK, color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13, lineHeight: 24, textAlign: 'center' },
  guessName: { flex: 1, fontFamily: FONTS.bold, fontSize: 16, lineHeight: 21, color: INK },
  cells: { flexDirection: 'row', gap: 6 },
  cell: { flex: 1, minHeight: 52, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 9, paddingVertical: 7 },
  // Twee kolommen en de ruimte ertussen, zodat Letters onder Prijs staat.
  cellWide: { flexBasis: 6 },
  cellLabel: { fontFamily: FONTS.medium, fontSize: 12, lineHeight: 15 },
  cellValue: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cellText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 14.5, lineHeight: 20, letterSpacing: -0.1 },
  cellTextWide: { fontSize: 14, lineHeight: 18 },

  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, paddingTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendSwatch: { width: 16, height: 16, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(14, 26, 54, 0.12)' },
  legendText: { fontFamily: FONTS.semibold, fontSize: 14, color: INK },
  help: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, color: SOFT, textAlign: 'center', paddingHorizontal: 8 },
  credit: { fontFamily: FONTS.medium, fontSize: 13, color: SOFT, textAlign: 'center' },
});
