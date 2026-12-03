import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { messageFor } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { DuelRow, FactCard, GameTile, QuizCard } from '../components/spel/SpelCards';
import { Button, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { GAMES } from '../spel/games';
import { useSpel } from '../spel/useSpel';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING } from '../theme/tokens';

/**
 * Spelen: het weetje van vandaag, de quiz van de dag, je uitdagingen en de
 * zestien spelletjes. De scores en ranglijsten komen van de server
 * (`/api/app/v1/spel`); de spelletjes zelf draaien hier. Zonder login kan je
 * spelen, maar telt er niets en is er geen quiz.
 */
export default function SpelenScreen() {
  const router = useTabRouter();
  const { viewer } = useApp();
  const resource = useSpel();

  if (resource.loading) return <Loading label={t('Spelen ophalen', 'Loading games')} />;
  if (!resource.data) {
    return <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;
  }
  const spel = resource.data;
  const summaries = new Map(spel.games.map((game) => [game.game, game]));
  // Wat jij nog moet spelen eerst, daarna wat afgelopen is.
  const duels = [...spel.duels].sort((a, b) => Number(isToPlay(b)) - Number(isToPlay(a)));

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
      <FactCard fact={spel.fact} />
      <QuizCard quiz={spel.quiz} onPress={() => router.push(viewer ? '/quiz' : '/inloggen')} />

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
      ) : null}

      {duels.length > 0 ? (
        <View style={styles.section}>
          <SectionHeading>{t('Uitdagingen', 'Challenges')}</SectionHeading>
          <CardList inset={0}>
            {duels.map((duel) => (
              <DuelRow
                key={duel.id}
                duel={duel}
                onPlay={() => router.push({ pathname: `/spel/${duel.game}`, params: { duel: duel.id } })}
              />
            ))}
          </CardList>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeading>{t('Spelletjes', 'Games')}</SectionHeading>
        <View style={styles.grid}>
          {GAMES.map((info) => (
            <GameTile key={info.key} info={info} summary={summaries.get(info.key)} onPress={() => router.push(`/spel/${info.key}`)} />
          ))}
        </View>
      </View>
    </HeadScroll>
  );
}

function isToPlay(duel: { status: string; role: string; myScore: number | null }) {
  return duel.status === 'open' && duel.role === 'opponent' && duel.myScore == null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  friends: { gap: SPACING.sm, paddingHorizontal: SPACING.xs },
  friendsText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20, color: COLORS.muted },
  section: { gap: SPACING.sm, marginTop: SPACING.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: SPACING.md },
});
