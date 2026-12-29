import { Image } from 'expo-image';
import { Gamepad2, Lightbulb, Swords, Trophy } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBoardRow, AppDuel, AppFact, AppFeaturedGame, AppGameSummary, AppQuizSummary } from '../../api/contract';
import { t } from '../../i18n';
import { useAlmadleDone, useAlmadleGuesses } from '../../spel/almadle';
import { nowInLeuven } from '../../planning/now';
import { formatScore, gameInfo, type GameInfo } from '../../spel/games';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Cover } from './wereld/Cover';

/**
 * De bouwstenen van Spelen, gedeeld door Home en het scherm Spelen: het weetje,
 * de quiz, een tegel per spel, een uitdaging en een ranglijst. Witte kaarten met
 * de zachte schaduw van Home, en bij elk spel zijn omslag: het voorwerp dat je er in handen krijgt.
 */

export function FactCard({ fact }: { fact: AppFact }) {
  return (
    <View style={styles.card} accessible accessibilityLabel={`${t('Weetje van de dag', 'Fact of the day')}, ${fact.topic}. ${fact.text}`}>
      <View style={styles.factHead}>
        <View style={styles.factIcon}>
          <Lightbulb size={16} color={PIXEL.ink} />
        </View>
        <Text style={styles.kicker}>{t('Weetje van de dag', 'Fact of the day')}</Text>
        <Text style={styles.topic}>{fact.topic}</Text>
      </View>
      <Text style={styles.factText}>{fact.text}</Text>
    </View>
  );
}

/** De quiz van vandaag: beginnen, verdergaan, of hoe je het deed tegenover je vrienden. */
export function QuizCard({ quiz, onPress }: { quiz: AppQuizSummary | null; onPress: () => void }) {
  const mine = quiz?.mine ?? null;
  const count = quiz?.questionCount ?? 10;
  const leader = quiz?.board[0] ?? null;
  let line: string;
  let action: string;
  if (!quiz) {
    line = t('Log in om mee te spelen', 'Log in to play');
    action = t('Inloggen', 'Log in');
  } else if (!mine) {
    line = t(`${count} vragen, 20 seconden per vraag`, `${count} questions, 20 seconds each`);
    action = t('Starten', 'Start');
  } else if (!mine.finished) {
    line = t(`${mine.answered} van ${count} beantwoord`, `${mine.answered} of ${count} answered`);
    action = t('Verder', 'Continue');
  } else {
    line = t(`Jij had ${mine.correct} van ${count} juist`, `You got ${mine.correct} of ${count} right`);
    action = t('Bekijken', 'View');
  }
  const others = quiz ? quiz.board.filter((row) => !row.me).length : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('Quiz van de dag', 'Daily quiz')}. ${line}. ${action}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.quiz, pressed && styles.pressed]}
    >
      <Cover game="quiz" style={styles.wideCover} />
      <View style={styles.quizText}>
        <Text style={styles.cardTitle}>{t('Quiz van de dag', 'Daily quiz')}</Text>
        <Text style={styles.line}>{line}</Text>
        {leader && mine?.finished ? (
          <Text style={styles.subtle} numberOfLines={1}>
            {leader.me
              ? others > 0
                ? t('Jij staat eerst bij je vrienden', 'You are top among your friends')
                : t('Nog niemand van je vrienden speelde', 'None of your friends played yet')
              : t(`${leader.name} staat eerst met ${leader.score}`, `${leader.name} leads with ${leader.score}`)}
          </Text>
        ) : others > 0 ? (
          <Text style={styles.subtle}>{t(`${others} vrienden speelden al`, `${others} friends played already`)}</Text>
        ) : null}
      </View>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{action}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Almadle van vandaag (december 2026), onder de quiz: raad het Alma-gerecht. Zonder
 * login; je beurten staan op het toestel. Of je won, ziet de kaart pas na het
 * openen van het scherm (dat kent het gerecht); hier enkel hoeveel beurten.
 */
export function AlmadleCard({ onPress }: { onPress: () => void }) {
  const today = nowInLeuven().date;
  const guesses = useAlmadleGuesses(today);
  const done = useAlmadleDone(today);
  const line =
    done === 'won'
      ? t(`Geraden in ${guesses.length} van 6`, `Guessed in ${guesses.length} of 6`)
      : done === 'lost'
        ? t('Vandaag niet geraden', 'Not guessed today')
        : guesses.length > 0
          ? t(`${guesses.length} van 6 beurten gebruikt`, `${guesses.length} of 6 guesses used`)
          : t('Raad het Alma-gerecht van vandaag', 'Guess today’s Alma dish');
  const action = done ? t('Bekijken', 'View') : guesses.length > 0 ? t('Verder', 'Continue') : t('Spelen', 'Play');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Almadle. ${line}. ${action}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.quiz, pressed && styles.pressed]}
    >
      <Cover game="almadle" style={styles.wideCover} />
      <View style={styles.quizText}>
        <Text style={styles.cardTitle}>Almadle</Text>
        <Text style={styles.line}>{line}</Text>
        <Text style={styles.subtle}>{t('Elke dag een nieuw gerecht', 'A new dish every day')}</Text>
      </View>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{action}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Het uitgelichte spel (29 december 2026), onder Almadle: een spel op een eigen adres, zoals
 * Angela Unleashed. Of het er staat en wat erop staat, komt van de site (Admin › Website ›
 * App › Spelletjes), dus een ander spel vraagt geen update. Het opent in de browser van het
 * toestel en niet in een venster van de app: daar blijft een spel staand, want de app draait niet mee.
 */
export function FeaturedCard({ game }: { game: AppFeaturedGame | null | undefined }) {
  if (!game) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[game.title, game.text, t('Opent in de browser', 'Opens in the browser')].filter(Boolean).join('. ')}
      onPress={() => void Linking.openURL(game.url)}
      style={({ pressed }) => [styles.card, styles.quiz, pressed && styles.pressed]}
    >
      <View style={[styles.wideCover, styles.featuredCover]}>
        <Gamepad2 size={36} color={PIXEL.ink} />
        {game.imageUrl ? (
          <Image source={{ uri: game.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
        ) : null}
      </View>
      <View style={styles.quizText}>
        <Text style={styles.cardTitle}>{game.title}</Text>
        {game.text ? <Text style={styles.line}>{game.text}</Text> : null}
      </View>
      <View style={styles.pill}>
        <Text style={styles.pillText}>{t('Spelen', 'Play')}</Text>
      </View>
    </Pressable>
  );
}

/** Een tegel voor één spel: de tekening, de naam, en je beste of de leider van de week. */
export function GameTile({
  info,
  summary,
  onPress,
  compact = false,
  fill = false,
  third = false,
}: {
  info: GameInfo;
  summary?: AppGameSummary;
  onPress: () => void;
  compact?: boolean;
  /** Deelt de breedte met de andere tegels in de rij, in plaats van een vaste breedte. */
  fill?: boolean;
  /** Drie naast elkaar, op een breed scherm. */
  third?: boolean;
}) {
  const best = summary?.best ?? null;
  const leader = summary?.leader ?? null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[info.name, info.tagline, best != null ? t(`je beste: ${formatScore(info, best)}`, `your best: ${formatScore(info, best)}`) : null].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.tile, compact && styles.tileCompact, fill && styles.tileFill, third && styles.tileThird, pressed && styles.pressed]}
    >
      <Cover game={info.key} style={[styles.tileCover, compact && styles.tileCoverCompact]} />
      <View style={[styles.tileText, compact && styles.tileTextCompact]}>
        <Text style={[styles.tileName, compact && styles.tileNameCompact]} numberOfLines={compact ? 1 : 2}>
          {info.name}
        </Text>
        {compact ? null : (
          <Text style={styles.tileLine} numberOfLines={2}>
            {info.tagline}
          </Text>
        )}
        <View style={styles.tileFoot}>
          {best != null ? (
            <Text style={styles.tileBest} numberOfLines={1}>
              {formatScore(info, best)}
            </Text>
          ) : (
            <Text style={styles.tileNew}>{t('Nieuw', 'New')}</Text>
          )}
          {leader && !leader.me && !compact ? (
            <View style={styles.leader}>
              <Trophy size={13} color={COLORS.muted} strokeWidth={2.4} />
              <Text style={styles.leaderText} numberOfLines={1}>
                {leader.name.split(' ')[0]}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Een uitdaging in de lijst: tegen wie, welk spel, en wat er nog moet gebeuren. */
export function DuelRow({ duel, onPlay }: { duel: AppDuel; onPlay: () => void }) {
  const info = gameInfo(duel.game);
  if (!info) return null;
  const toPlay = duel.status === 'open' && duel.role === 'opponent' && duel.myScore == null;
  let line: string;
  if (toPlay) line = t(`${duel.friendName} daagt je uit: ${formatScore(info, duel.theirScore)}`, `${duel.friendName} challenges you: ${formatScore(info, duel.theirScore)}`);
  else if (duel.status === 'open') line = t(`Wachten op ${duel.friendName}`, `Waiting for ${duel.friendName}`);
  else if (duel.status === 'expired') line = t(`${duel.friendName} speelde niet op tijd`, `${duel.friendName} did not play in time`);
  else
    line =
      duel.outcome === 'won'
        ? t(`Gewonnen van ${duel.friendName}`, `Beat ${duel.friendName}`)
        : duel.outcome === 'lost'
          ? t(`Verloren van ${duel.friendName}`, `Lost to ${duel.friendName}`)
          : t(`Gelijk tegen ${duel.friendName}`, `Draw with ${duel.friendName}`);
  const scores =
    duel.status === 'done' ? `${formatScore(info, duel.myScore)}  ·  ${formatScore(info, duel.theirScore)}` : null;
  return (
    <Pressable
      accessibilityRole={toPlay ? 'button' : undefined}
      accessibilityLabel={`${info.name}. ${line}${scores ? `. ${scores}` : ''}`}
      disabled={!toPlay}
      onPress={onPlay}
      style={({ pressed }) => [styles.duel, pressed && styles.pressed]}
    >
      <Cover game={info.key} style={styles.duelCover} />
      <View style={styles.duelText}>
        <Text style={styles.duelGame}>{info.name}</Text>
        <Text style={[styles.duelLine, duel.outcome === 'won' && styles.won, duel.outcome === 'lost' && styles.lost]}>{line}</Text>
        {scores ? <Text style={styles.subtle}>{t(`Jij ${formatScore(info, duel.myScore)}, ${duel.friendName.split(' ')[0]} ${formatScore(info, duel.theirScore)}`, `You ${formatScore(info, duel.myScore)}, ${duel.friendName.split(' ')[0]} ${formatScore(info, duel.theirScore)}`)}</Text> : null}
      </View>
      {toPlay ? (
        <View style={styles.pill}>
          <Swords size={14} color={COLORS.onSelectedAccent} />
          <Text style={styles.pillText}>{t('Spelen', 'Play')}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Een ranglijst, beste eerst. `format` zet een score om; `from` is de plaats van de eerste regel. */
export function Board({
  rows,
  format,
  empty,
  from = 1,
}: {
  rows: AppBoardRow[];
  format: (row: AppBoardRow) => string;
  empty: string;
  from?: number;
}) {
  if (rows.length === 0) return <Text style={[styles.subtle, styles.boardEmpty]}>{empty}</Text>;
  return (
    <View style={styles.board}>
      {rows.map((row, index) => (
        <View key={`${row.friendId ?? 'ik'}:${index}`} style={[styles.boardRow, row.me && styles.boardMe]}>
          <View style={[styles.rank, from + index === 1 && styles.rankFirst]}>
            <Text style={[styles.rankText, from + index === 1 && styles.rankTextFirst]}>{from + index}</Text>
          </View>
          <Text style={[styles.boardName, row.me && styles.boardNameMe]} numberOfLines={1}>
            {row.me ? t('Jij', 'You') : row.name}
          </Text>
          <Text style={styles.boardScore}>{format(row)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.lg, ...CARD_SHADOW },
  pressed: { opacity: 0.85 },
  factHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
  factIcon: { width: 26, height: 26, borderRadius: 8, backgroundColor: PIXEL.tiles.yellow, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong, flex: 1 },
  topic: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.muted },
  factText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22, color: COLORS.body },
  // De omslag loopt tot aan de rand van de kaart en rondt zijn hoeken zelf: een kaart die
  // haar inhoud afknipt, verliest op iOS haar schaduw.
  quiz: { flexDirection: 'row', alignItems: 'stretch', gap: SPACING.md, padding: 0, paddingRight: SPACING.md },
  wideCover: { width: 104, minHeight: 104, borderTopLeftRadius: 20, borderBottomLeftRadius: 20 },
  featuredCover: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: PIXEL.tiles.yellow },
  quizText: { flex: 1, gap: 2, justifyContent: 'center', paddingVertical: SPACING.md },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.strong },
  line: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  subtle: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.selected,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelectedAccent },
  tile: { width: '48%', padding: 0 },
  tileCompact: { width: 136 },
  tileFill: { width: undefined, flex: 1, minWidth: 0 },
  tileThird: { width: '32%' },
  tileCover: { width: '100%', aspectRatio: 1.2, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  tileCoverCompact: { aspectRatio: 1.25 },
  tileText: { flex: 1, padding: SPACING.md, gap: 4 },
  tileTextCompact: { paddingVertical: 10, gap: 2 },
  tileName: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 20, color: COLORS.strong },
  tileNameCompact: { fontSize: 15 },
  tileLine: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 17, color: COLORS.muted },
  tileFoot: { marginTop: 'auto', paddingTop: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tileBest: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body, flexShrink: 1 },
  tileNew: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted },
  leader: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  leaderText: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.muted },
  duel: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md, paddingHorizontal: SPACING.lg },
  duelCover: { width: 54, height: 47, borderRadius: 12 },
  duelText: { flex: 1, gap: 2 },
  duelGame: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  duelLine: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.body },
  won: { color: COLORS.okInk },
  lost: { color: COLORS.dangerInk },
  board: { gap: 2 },
  boardEmpty: { paddingVertical: SPACING.sm },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: 10, paddingHorizontal: SPACING.sm, borderRadius: 12 },
  boardMe: { backgroundColor: COLORS.wash },
  rank: { minWidth: 28, height: 28, paddingHorizontal: 5, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  rankFirst: { backgroundColor: COLORS.yellow },
  rankText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  rankTextFirst: { color: COLORS.onYellow },
  boardName: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.body },
  boardNameMe: { fontFamily: FONTS.bold, color: COLORS.strong },
  boardScore: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
