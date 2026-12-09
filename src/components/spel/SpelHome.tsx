import { ScrollView, StyleSheet, View } from 'react-native';

import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { lineupGames } from '../../spel/games';
import { useSpel } from '../../spel/useSpel';
import { useApp } from '../../state/app';
import { SPACING } from '../../theme/tokens';
import { HomeSection } from '../HomeSection';
import { AlmadleCard, FactCard, GameTile, QuizCard } from './SpelCards';

/**
 * "Spelen" op Home: het weetje van vandaag, de quiz van de dag, Almadle en de spelletjes
 * van vandaag (`lineupGames`) als schuiflijst. Een uitdaging die op jou wacht, schuift naar voren. Lukt het
 * ophalen niet, dan valt de sectie gewoon weg: Home hoort daar niet op te wachten.
 */
export function SpelHome() {
  const router = useTabRouter();
  const { viewer } = useApp();
  const resource = useSpel();
  const spel = resource.data;
  if (!spel) return null;

  const summaries = new Map(spel.games.map((game) => [game.game, game]));
  const waiting = new Set(
    spel.duels.filter((duel) => duel.status === 'open' && duel.role === 'opponent' && duel.myScore == null).map((duel) => duel.game),
  );
  const games = [...lineupGames(spel)].sort((a, b) => Number(waiting.has(b.key)) - Number(waiting.has(a.key)));

  const open = (key: (typeof games)[number]['key']) => router.push(waiting.has(key) ? '/spelen' : `/spel/${key}`);

  return (
    <HomeSection
      title={t('Spelen', 'Games')}
      bleed
      link={{
        label: waiting.size > 0 ? t(`${waiting.size} uitdaging${waiting.size > 1 ? 'en' : ''}`, `${waiting.size} challenge${waiting.size > 1 ? 's' : ''}`) : t('Alles', 'All'),
        accessibilityLabel: t('Naar Spelen', 'To Games'),
        onPress: () => router.push('/spelen'),
      }}
    >
      <View style={styles.cards}>
        <FactCard fact={spel.fact} />
        <QuizCard quiz={spel.quiz} onPress={() => router.push(viewer ? '/quiz' : '/inloggen')} />
        <AlmadleCard onPress={() => router.push('/almadle')} />
      </View>
      {games.length === 0 ? null : games.length <= FIT ? (
        // Weinig spelletjes vandaag (een rotatie van twee of drie): dan delen ze de breedte, zoals de kaarten erboven.
        <View style={[styles.row, styles.fit]}>
          {games.map((info) => (
            <GameTile key={info.key} info={info} summary={summaries.get(info.key)} compact fill onPress={() => open(info.key)} />
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
          {games.map((info) => (
            <GameTile key={info.key} info={info} summary={summaries.get(info.key)} compact onPress={() => open(info.key)} />
          ))}
        </ScrollView>
      )}
    </HomeSection>
  );
}

/** Zoveel tegels passen naast elkaar zonder te schuiven. */
const FIT = 3;

const styles = StyleSheet.create({
  cards: { paddingHorizontal: SPACING.lg, gap: SPACING.md },
  // Ruimte onder de tegels, zodat hun schaduw niet afgeknipt wordt.
  row: { paddingHorizontal: SPACING.lg, paddingTop: 2, paddingBottom: SPACING.xl, gap: SPACING.md },
  fit: { flexDirection: 'row' },
  // Een schuiflijst knipt anders de schaduw van de tegels af op haar rand, en dan tekent die rand een vlak af.
  scroll: { overflow: 'visible' },
});
