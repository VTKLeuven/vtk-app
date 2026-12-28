import { useLocalSearchParams } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppDuel, AppGameKey, AppGamePeriod, AppGameScoreResult } from '../../api/contract';
import { createDuel, fetchFriends, fetchGameBoard, playDuel, startGameAttempt, submitGameScore } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { HeadScroll } from '../../components/HeadScroll';
import { PageHead } from '../../components/PageHead';
import { GameView } from '../../components/spel/games';
import { GamesGate } from '../../components/spel/GameStop';
import { ScreenDragArea } from '../../components/spel/ScreenDrag';
import { Leaderboard } from '../../components/spel/Leaderboard';
import { Cup } from '../../components/spel/wereld/Cup';
import { GameHero } from '../../components/spel/wereld/GameHero';
import { StopContext } from '../../components/spel/wereld/play';
import { PlayButton } from '../../components/spel/wereld/PlayButton';
import { Button, Card, Empty, InlineError, SectionHeading } from '../../components/ui';
import { formatDayShort } from '../../format';
import { LANG, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { clampScore, formatScore, gameInfo, type GameInfo } from '../../spel/games';
import { newSeed } from '../../spel/random';
import { useSpel } from '../../spel/useSpel';
import { useApp } from '../../state/app';
import { usePauseWhilePlaying } from '../../blokken/gamePause';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';

type Phase =
  | { name: 'intro' }
  | { name: 'play'; seed: number; round: number }
  | { name: 'result'; seed: number; score: number; saved: AppGameScoreResult | null; duel: AppDuel | null; error: string | null };

/**
 * Eén spelletje: eerst de uitleg met je beste score en de ranglijst van deze
 * periode, dan het spel, dan je score. Ben je ingelogd, dan gaat die naar de
 * server, en kan je een vriend uitdagen om exact hetzelfde spel (zelfde zaadje)
 * te spelen.
 *
 * **Het spel zelf krijgt het hele scherm** (24 december 2026): geen gele kop en geen
 * tabbalk, enkel de speelbalk van `wereld/Hud.tsx`. Haar gele knop brengt je terug naar
 * deze uitleg.
 *
 * **Iedereen speelt dezelfde reeks** (december 2026): ingelogd vraagt elke poging
 * haar zaadje aan de server (`startGameAttempt`), en je n-de poging in een periode
 * is voor iedereen dezelfde puzzel. De periode volgt de rotatie van de spelletjes
 * in de admin, en zonder rotatie is het een week. Lukt die vraag niet (geen
 * netwerk, of een server die ze nog niet kent), dan speel je met een eigen zaadje,
 * zoals vroeger.
 *
 * Met `?duel=<id>` speel je een uitdaging die je kreeg: het zaadje komt dan van
 * de uitdaging, en je score gaat enkel naar de uitdaging. Ze telt niet voor de
 * ranglijst: het is de puzzel van je vriend, niet de volgende in je reeks.
 */
export default function SpelScreen() {
  const params = useLocalSearchParams<{ key: string; duel?: string }>();
  const info = gameInfo(params.key ?? '');
  if (!info) {
    return (
      <HeadScroll head={<PageHead title={t('Spelen', 'Games')} />} style={styles.root} contentContainerStyle={styles.content}>
        <Empty flush title={t('Dit spel bestaat niet (meer).', 'This game does not exist (anymore).')} hint={t('Werk de app bij en probeer opnieuw.', 'Update the app and try again.')} />
      </HeadScroll>
    );
  }
  return (
    <GamesGate title={info.name}>
      <Game info={info} duelId={params.duel ?? null} />
    </GamesGate>
  );
}

function Game({ info, duelId }: { info: GameInfo; duelId: string | null }) {
  const router = useTabRouter();
  const { viewer } = useApp();
  // Spelen is geen studeren: de teller van Blokken staat zolang op pauze.
  usePauseWhilePlaying(Boolean(viewer));
  const spel = useSpel(duelId !== null);
  const board = useResource(`spel-bord:${info.key}`, () => fetchGameBoard(info.key), `${info.key}:${viewer?.id ?? ''}`, Boolean(viewer));
  const duel = duelId ? (spel.data?.duels.find((candidate) => candidate.id === duelId) ?? null) : null;
  const duelOpen = duel !== null && duel.status === 'open' && duel.role === 'opponent' && duel.myScore == null;
  const [phase, setPhase] = useState<Phase>({ name: 'intro' });
  const [starting, setStarting] = useState(false);

  const start = async () => {
    if (starting) return;
    if (duelOpen) {
      setPhase({ name: 'play', seed: duel.seed, round: Date.now() });
      return;
    }
    let seed = newSeed();
    if (viewer) {
      setStarting(true);
      try {
        seed = (await startGameAttempt(info.key)).seed;
      } catch {
        // Zonder antwoord speel je toch, met een eigen zaadje.
      } finally {
        setStarting(false);
      }
    }
    setPhase({ name: 'play', seed, round: Date.now() });
  };

  const finish = useCallback(
    (raw: number, seed: number) => {
      const score = clampScore(info.key, raw);
      setPhase({ name: 'result', seed, score, saved: null, duel: null, error: null });
      if (!viewer) return;
      void (async () => {
        try {
          // Een uitdaging telt niet voor de ranglijst: dat is de puzzel van je
          // vriend, niet de volgende in je reeks.
          const saved = duelOpen ? null : await submitGameScore(info.key, score);
          const playedDuel = duelOpen ? await playDuel(duel.id, score) : null;
          setPhase((current) => (current.name === 'result' && current.seed === seed ? { ...current, saved, duel: playedDuel } : current));
          // Het antwoord op je score is al de nieuwe ranglijst. Spelen en Home halen hun
          // overzicht zelf op als je terugkomt (`useSpel`).
          if (saved) board.set(saved);
          if (playedDuel) void spel.reload();
        } catch (error) {
          setPhase((current) =>
            current.name === 'result' && current.seed === seed ? { ...current, error: messageFor(error instanceof Error ? error : null) } : current,
          );
        }
      })();
    },
    // `board` en `spel` veranderen bij elke render; hun `set` en `reload` zijn stabiel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [info.key, viewer, duelOpen, duel?.id, board.set, spel.reload],
  );

  const rows = board.data?.board ?? [];
  const period = board.data?.period;

  const stop = useCallback(() => setPhase({ name: 'intro' }), []);

  if (phase.name === 'play') {
    return (
      <ScreenDragArea style={styles.play}>
        <StopContext.Provider value={stop}>
          <GameView key={phase.round} game={info.key} seed={phase.seed} onDone={(score) => finish(score, phase.seed)} />
        </StopContext.Provider>
      </ScreenDragArea>
    );
  }

  if (phase.name === 'result') {
    return (
      <Result
        info={info}
        phase={phase}
        signedIn={Boolean(viewer)}
        fromDuel={duelOpen}
        onAgain={() => void start()}
        starting={starting}
        onLogin={() => router.push('/inloggen')}
        rows={rows}
      />
    );
  }

  return (
    <HeadScroll
      head={
        <GameHero game={info.key}>
          <View style={styles.titles}>
            <Text accessibilityRole="header" style={styles.name}>
              {info.name}
            </Text>
            <Text style={styles.tagline}>{info.tagline}</Text>
          </View>
          <Text style={styles.howTo}>{info.howTo}</Text>
          {duelOpen ? (
            <View style={styles.duelNote}>
              <Swords size={18} color={COLORS.strong} />
              <Text style={styles.duelText}>
                {t(
                  `${duel.friendName} haalde ${formatScore(info, duel.theirScore)}. Jij krijgt exact hetzelfde spel.`,
                  `${duel.friendName} got ${formatScore(info, duel.theirScore)}. You get exactly the same game.`,
                )}
              </Text>
            </View>
          ) : null}
          <PlayButton label={duelOpen ? t('Uitdaging spelen', 'Play the challenge') : t('Speel', 'Play')} onPress={() => void start()} busy={starting} />
          {viewer && !duelOpen ? (
            <Text style={styles.hint}>
              {t(
                'Iedereen krijgt dezelfde puzzels in dezelfde volgorde: je eerste poging is voor iedereen dezelfde, je tweede ook, enzovoort.',
                'Everyone gets the same puzzles in the same order: your first attempt is the same for everyone, and so is your second, and so on.',
              )}
            </Text>
          ) : null}
          {!viewer ? (
            <Text style={styles.hint}>{t('Log in om je scores bij te houden en vrienden uit te dagen.', 'Log in to keep your scores and challenge friends.')}</Text>
          ) : null}
        </GameHero>
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={viewer ? <RefreshControl refreshing={board.refreshing} tintColor={COLORS.strong} onRefresh={() => void board.refresh()} /> : undefined}
    >
      {viewer ? (
        <View style={styles.section}>
          <SectionHeading>{periodLabel(period)}</SectionHeading>
          <Card>
            {board.data?.best != null ? (
              <Text style={styles.best}>{t(`Je beste ooit: ${formatScore(info, board.data.best)}`, `Your best ever: ${formatScore(info, board.data.best)}`)}</Text>
            ) : null}
            <Leaderboard
              board={info.key}
              rows={rows}
              format={(row) => formatScore(info, row.score)}
              empty={board.loading ? t('Ranglijst ophalen...', 'Loading leaderboard...') : t('Nog niemand speelde. Jij eerst?', 'Nobody played yet. You first?')}
            />
          </Card>
        </View>
      ) : null}
    </HeadScroll>
  );
}

function Result({
  info,
  phase,
  signedIn,
  fromDuel,
  onAgain,
  starting,
  onLogin,
  rows,
}: {
  info: GameInfo;
  phase: Extract<Phase, { name: 'result' }>;
  signedIn: boolean;
  fromDuel: boolean;
  onAgain: () => void;
  starting: boolean;
  onLogin: () => void;
  rows: { friendId: string | null; name: string; me: boolean; score: number }[];
}) {
  const { saved, duel, error, score } = phase;
  let headline = t('Gedaan!', 'Done!');
  if (duel?.outcome === 'won') headline = t(`Je won van ${duel.friendName}!`, `You beat ${duel.friendName}!`);
  else if (duel?.outcome === 'lost') headline = t(`${duel.friendName} was beter`, `${duel.friendName} did better`);
  else if (duel?.outcome === 'draw') headline = t('Gelijkspel', 'A draw');
  else if (saved?.record) headline = t('Nieuw record!', 'New record!');
  else if (saved?.weekRecord) headline = isWeek(saved.period) ? t('Je beste van de week', 'Your best this week') : t('Je beste van deze ronde', 'Your best this round');
  const saving = signedIn && !error && (fromDuel ? !duel : !saved);

  const trophy = Boolean(saved?.record) || duel?.outcome === 'won';
  const total = formatScore(info, score);
  // "27 gesorteerd": het getal groot, de eenheid klein ernaast. Een tijd blijft een geheel.
  const plain = info.kind === 'count' && info.unit !== '' && total.endsWith(info.unit) ? total.slice(0, -info.unit.length).trim() : total;

  return (
    <HeadScroll
      head={
        <GameHero game={info.key} small badge={trophy ? <Cup /> : null}>
          <View style={styles.done}>
            <Text accessibilityRole="header" style={styles.headline}>
              {headline}
            </Text>
            <View style={styles.scoreRow} accessible accessibilityLabel={total}>
              <Text style={[styles.score, plain.length > 4 && styles.scoreLong]}>{plain}</Text>
              {plain !== total ? <Text style={styles.unit}>{info.unit}</Text> : null}
            </View>
            {saved && !saved.record && saved.best != null ? (
              <Text style={styles.hint}>{t(`Je beste ooit: ${formatScore(info, saved.best)}`, `Your best ever: ${formatScore(info, saved.best)}`)}</Text>
            ) : null}
            {saving ? <Text style={styles.hint}>{t('Score opslaan...', 'Saving score...')}</Text> : null}
            {fromDuel && duel ? (
              <Text style={styles.hint}>{t('Een uitdaging telt niet voor de ranglijst.', 'A challenge does not count for the leaderboard.')}</Text>
            ) : null}
          </View>
          {error ? <InlineError>{error}</InlineError> : null}
          <PlayButton label={t('Nog eens', 'Play again')} onPress={onAgain} busy={starting} />
          {!signedIn ? <Button label={t('Inloggen om je score te bewaren', 'Log in to keep your score')} variant="ghost" onPress={onLogin} /> : null}
        </GameHero>
      }
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {signedIn && !fromDuel ? <Challenge info={info} seed={phase.seed} score={score} /> : null}

      {saved ? (
        <View style={styles.section}>
          <SectionHeading>{periodLabel(saved.period)}</SectionHeading>
          <Card>
            <Leaderboard board={info.key} rows={saved.board.length ? saved.board : rows} format={(row) => formatScore(info, row.score)} empty={t('Nog niemand speelde.', 'Nobody played yet.')} />
          </Card>
        </View>
      ) : null}
    </HeadScroll>
  );
}

/** Is de periode een week van maandag tot en met zondag? Zonder periode (een oudere server) ook. */
function isWeek(period: AppGamePeriod | undefined): boolean {
  if (!period) return true;
  const from = new Date(`${period.from}T12:00:00Z`);
  const days = Math.round((Date.parse(`${period.until}T12:00:00Z`) - from.getTime()) / 86_400_000) + 1;
  return days === 7 && from.getUTCDay() === 1;
}

/** De kop boven de ranglijst: "Deze week", "Vandaag" of "Tot en met zo 13 dec". */
function periodLabel(period: AppGamePeriod | undefined): string {
  if (isWeek(period) || !period) return t('Deze week', 'This week');
  if (period.from === period.until) return t('Vandaag', 'Today');
  const until = formatDayShort(`${period.until}T12:00:00Z`, LANG);
  return t(`Tot en met ${until}`, `Until ${until}`);
}

/** Een vriend uitdagen met dit spel en deze score: hij krijgt hetzelfde zaadje. */
function Challenge({ info, seed, score }: { info: GameInfo; seed: number; score: number }) {
  const router = useTabRouter();
  const friends = useResource('vrienden', fetchFriends, '', true);
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = friends.data?.friends ?? [];

  const challenge = async (friendId: string) => {
    setBusy(friendId);
    setError(null);
    try {
      await createDuel({ game: info.key as AppGameKey, friendId, seed, score });
      setSent((current) => [...current, friendId]);
    } catch (caught) {
      setError(messageFor(caught instanceof Error ? caught : null));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.section}>
      <SectionHeading>{t('Daag een vriend uit', 'Challenge a friend')}</SectionHeading>
      <Card>
        <Text style={styles.hint}>
          {t(
            `Je vriend speelt exact hetzelfde spel en moet beter doen dan ${formatScore(info, score)}, binnen de week.`,
            `Your friend plays exactly the same game and has to beat ${formatScore(info, score)} within a week.`,
          )}
        </Text>
        {friends.loading ? null : list.length === 0 ? (
          <Button label={t('Vrienden toevoegen', 'Add friends')} variant="ghost" onPress={() => router.push('/vrienden')} />
        ) : (
          <View style={styles.friends}>
            {list.map((friend) => {
              const done = sent.includes(friend.id);
              return (
                <View key={friend.id} style={styles.friendRow}>
                  <Text style={styles.friendName} numberOfLines={1}>
                    {friend.name}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={done ? t(`${friend.name} is uitgedaagd`, `${friend.name} challenged`) : t(`${friend.name} uitdagen`, `Challenge ${friend.name}`)}
                    disabled={done || busy !== null}
                    onPress={() => void challenge(friend.id)}
                    style={({ pressed }) => [styles.challenge, done && styles.challengeDone, pressed && styles.pressed]}
                  >
                    <Text style={[styles.challengeText, done && styles.challengeTextDone]}>
                      {done ? t('Verstuurd', 'Sent') : busy === friend.id ? '...' : t('Uitdagen', 'Challenge')}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
        {error ? <InlineError>{error}</InlineError> : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  play: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
  titles: { gap: 2 },
  name: { fontFamily: FONTS.bold, fontSize: 32, lineHeight: 37, letterSpacing: -0.9, color: COLORS.strong },
  tagline: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22, color: COLORS.muted },
  howTo: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 23, color: COLORS.body },
  hint: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20, color: COLORS.muted },
  duelNote: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, backgroundColor: COLORS.wash, borderRadius: RADIUS.md, padding: SPACING.md },
  duelText: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: COLORS.body },
  section: { gap: SPACING.sm, marginTop: SPACING.sm },
  best: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, marginBottom: SPACING.sm },
  done: { alignItems: 'center' },
  headline: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 28, color: COLORS.strong, textAlign: 'center' },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', columnGap: 10 },
  score: { fontFamily: FONTS.bold, fontSize: 84, lineHeight: 94, letterSpacing: -3, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  scoreLong: { fontSize: 56, lineHeight: 68, letterSpacing: -1.5 },
  unit: { fontFamily: FONTS.semibold, fontSize: 21, color: COLORS.body },
  friends: { marginTop: SPACING.md, gap: SPACING.xs },
  friendRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 4 },
  friendName: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.body },
  challenge: { backgroundColor: COLORS.selected, borderRadius: RADIUS.pill, minHeight: 44, justifyContent: 'center', paddingHorizontal: 18 },
  challengeDone: { backgroundColor: COLORS.wash },
  challengeText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelectedAccent },
  challengeTextDone: { color: COLORS.muted },
  pressed: { opacity: 0.85 },
});
