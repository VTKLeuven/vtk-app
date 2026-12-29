import { ChevronRight, Users } from 'lucide-react-native';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { messageFor } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { GameStop } from '../components/spel/GameStop';
import { AlmadleCard, DuelRow, FactCard, FeaturedCard, GameTile, QuizCard } from '../components/spel/SpelCards';
import { Button, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { formatDay } from '../format';
import { useWide } from '../layout';
import { lineupGames } from '../spel/games';
import { useGamesOffUntil } from '../spel/stop';
import { useSpel } from '../spel/useSpel';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING } from '../theme/tokens';

/**
 * Spelen: het weetje van vandaag, de quiz van de dag, Almadle, het uitgelichte spel, je uitdagingen en de
 * spelletjes die het bestuur vandaag laat zien (alles, of een rotatie; zie
 * `lineupGames`). Een uitdaging voor een spel dat er niet meer staat, speel je
 * nog altijd uit. De scores en ranglijsten komen van de server
 * (`/api/app/v1/spel`); de spelletjes zelf draaien hier. Zonder login kan je
 * spelen, maar telt er niets en is er geen quiz. Zette je de spelletjes uit (`GameStop`),
 * dan blijft enkel het weetje over.
 */
export default function SpelenScreen() {
  const router = useTabRouter();
  const { viewer, locale } = useApp();
  const resource = useSpel();
  const off = useGamesOffUntil() !== null;
  const wide = useWide();

  if (resource.loading) return <Loading label={t('Spelen ophalen', 'Loading games')} />;
  if (!resource.data) {
    return <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;
  }
  const spel = resource.data;
  const summaries = new Map(spel.games.map((game) => [game.game, game]));
  const games = lineupGames(spel);
  const changesOn = spel.lineup?.changesOn ?? null;
  // Wat jij nog moet spelen eerst, daarna wat afgelopen is.
  const duels = [...spel.duels].sort((a, b) => Number(isToPlay(b)) - Number(isToPlay(a)));

  const toPlay = duels.some(isToPlay);
  // Bij een rotatie van een paar spelletjes staan die vooraan; alle dertig zouden de quiz wegduwen.
  const few = games.length <= FEW;

  const challenges =
    duels.length > 0 ? (
      <View style={styles.section}>
        <SectionHeading>{t('Uitdagingen', 'Challenges')}</SectionHeading>
        <CardList inset={0}>
          {duels.map((duel) => (
            <DuelRow key={duel.id} duel={duel} onPlay={() => router.push({ pathname: `/spel/${duel.game}`, params: { duel: duel.id } })} />
          ))}
        </CardList>
      </View>
    ) : null;

  const tiles =
    games.length > 0 ? (
      <View style={styles.section}>
        <SectionHeading>{t('Spelletjes', 'Games')}</SectionHeading>
        {changesOn ? (
          <Text style={styles.rotation}>
            {t(
              `Nieuwe spelletjes vanaf ${formatDay(`${changesOn}T12:00:00Z`, locale)}.`,
              `New games from ${formatDay(`${changesOn}T12:00:00Z`, locale)}.`,
            )}
          </Text>
        ) : null}
        <View style={[styles.grid, wide && styles.gridWide]}>
          {games.map((info) => (
            <GameTile key={info.key} info={info} summary={summaries.get(info.key)} third={wide} onPress={() => router.push(`/spel/${info.key}`)} />
          ))}
        </View>
      </View>
    ) : null;

  return (
    <HeadScroll
      head={<PageHead title={t('Spelen', 'Games')} />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {off ? (
        <FactCard fact={spel.fact} />
      ) : (
        <>
          {toPlay ? challenges : null}
          {few ? tiles : null}
          <QuizCard quiz={spel.quiz} onPress={() => router.push(viewer ? '/quiz' : '/inloggen')} />
          <AlmadleCard onPress={() => router.push('/almadle')} />
          <FeaturedCard game={spel.featured} />
          {viewer && spel.friendCount === 0 ? (
            <View style={styles.friends}>
              <Text style={styles.friendsText}>
                {t(
                  'Voeg vrienden toe om tegen elkaar te spelen en te zien wie de quiz het best deed.',
                  'Add friends to play against each other and see who did best on the quiz.',
                )}
              </Text>
              <Button label={t('Vrienden toevoegen', 'Add friends')} variant="ghost" onPress={() => router.push('/vrienden')} />
            </View>
          ) : viewer ? (
            <CardList>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`Vrienden, ${spel.friendCount}. Bekijken of toevoegen`, `Friends, ${spel.friendCount}. View or add`)}
                onPress={() => router.push('/vrienden')}
                style={({ pressed }) => [styles.friendsRow, pressed && styles.pressed]}
              >
                <Users color={COLORS.strong} size={20} />
                <Text style={styles.friendsTitle}>{t('Vrienden', 'Friends')}</Text>
                <Text style={styles.rotation}>{spel.friendCount}</Text>
                <ChevronRight color={COLORS.muted} size={18} />
              </Pressable>
            </CardList>
          ) : null}
          <FactCard fact={spel.fact} />
          {toPlay ? null : challenges}
          {few ? null : tiles}
        </>
      )}

      <GameStop />
    </HeadScroll>
  );
}

/** Tot zoveel spelletjes staan ze boven de quiz. */
const FEW = 6;

function isToPlay(duel: { status: string; role: string; myScore: number | null }) {
  return duel.status === 'open' && duel.role === 'opponent' && duel.myScore == null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  friends: { gap: SPACING.sm, paddingHorizontal: SPACING.xs },
  friendsText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20, color: COLORS.muted },
  friendsRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56 },
  friendsTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong },
  pressed: { opacity: 0.6 },
  section: { gap: SPACING.sm },
  rotation: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: SPACING.md },
  gridWide: { justifyContent: 'flex-start', columnGap: '2%' },
});
