import { useLocalSearchParams } from 'expo-router';
import { RefreshControl, StyleSheet, Text } from 'react-native';

import type { AppStudyCityPeriod, AppStudyOverview, AppStudyStats } from '../../api/contract';
import { fetchStudyStats } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import {
  MODES,
  NO_COURSE,
  STATS_PARTS,
  courseColors,
  daypartRows,
  days,
  hourBars,
  lengthBars,
  monthName,
  percent,
  times,
  weekdayBars,
  type StatsPart,
} from '../../blokken/stats';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { BarCard, RowsCard, YearCard } from '../../components/studies/BlokGrafiek';
import { PERIODS } from '../../components/studies/BlokPeriode';
import { SittingList, Timeline, clockText } from '../../components/studies/BlokSessies';
import { GoalsCard } from '../../components/studies/DoelenKaart';
import { Fact, Facts, StatsScreen } from '../../components/studies/StatsPeriode';
import { ErrorState, Loading } from '../../components/ui';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { shortDay } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';

/**
 * Achter een tegel van Statistieken (29 december 2026): je vakken, je ritme, elke keer apart, je focus, je doelen, en
 * alles sinds je begon. Het opent op de periode die je daar open had, en je kan ze hier ook kiezen.
 */
export default function StatistiekScreen() {
  const params = useLocalSearchParams<{ deel: string; periode?: string; terug?: string }>();
  const part: StatsPart = params.deel in STATS_PARTS ? (params.deel as StatsPart) : 'vakken';
  const start = PERIODS.find((entry) => entry.value === params.periode)?.value ?? 'week';
  const startBack = Math.max(0, Math.floor(Number(params.terug) || 0));
  if (part === 'begin') return <AllTime period={start} back={startBack} />;
  return (
    <StatsScreen
      title={STATS_PARTS[part]}
      start={start}
      startBack={startBack}
      above={part === 'doelen' ? (overview, set) => <GoalsCard overview={overview} onChange={set} /> : undefined}
    >
      {({ stats, overview, refresh }) =>
        part === 'vakken' ? (
          <Courses stats={stats} overview={overview} />
        ) : part === 'ritme' ? (
          <Rhythm stats={stats} />
        ) : part === 'keren' ? (
          <Sittings stats={stats} overview={overview} onChanged={refresh} />
        ) : part === 'focus' ? (
          <Focus stats={stats} />
        ) : (
          <Goals stats={stats} />
        )
      }
    </StatsScreen>
  );
}

function Courses({ stats, overview }: { stats: AppStudyStats; overview: AppStudyOverview | null }) {
  const colorOf = courseColors(overview, stats);
  return (
    <>
      <RowsCard rows={stats.subjects.map((subject) => ({ label: subject.name ?? NO_COURSE, seconds: subject.seconds, color: colorOf(subject.name) }))} />
      {stats.modes && stats.modes.length > 1 ? (
        <RowsCard title={t('Per manier', 'Per mode')} rows={stats.modes.map((entry) => ({ label: MODES[entry.mode], seconds: entry.seconds }))} />
      ) : null}
    </>
  );
}

function Rhythm({ stats }: { stats: AppStudyStats }) {
  const oneDay = stats.period === 'dag';
  const { rhythm } = stats;
  return (
    <>
      {stats.sittings && (oneDay || stats.period === 'week') ? (
        <Timeline title={t('Wanneer je studeerde', 'When you studied')} days={stats.days.map((day) => day.date)} sittings={stats.sittings} />
      ) : null}
      {rhythm ? (
        <Facts>
          {oneDay ? (
            <>
              <Fact label={t('Begonnen om', 'Started at')} value={clockText(rhythm.earliestStart)} />
              <Fact label={t('Gestopt om', 'Stopped at')} value={clockText(rhythm.latestEnd)} />
            </>
          ) : (
            <>
              <Fact label={t('Je begint rond', 'You start around')} value={clockText(rhythm.averageStart)} />
              <Fact label={t('Je stopt rond', 'You stop around')} value={clockText(rhythm.averageEnd)} />
              <Fact label={t('Vroegste begin', 'Earliest start')} value={clockText(rhythm.earliestStart)} />
              <Fact label={t('Laatste einde', 'Latest finish')} value={clockText(rhythm.latestEnd)} />
            </>
          )}
        </Facts>
      ) : null}
      {/* Van een dag staan de uren al op Statistieken zelf. */}
      {oneDay ? null : <BarCard title={t('Per uur', 'Per hour')} bars={hourBars(stats)} />}
      {stats.period === 'maand' || stats.period === 'jaar' ? <BarCard title={t('Per weekdag', 'Per weekday')} bars={weekdayBars(stats)} /> : null}
      <RowsCard title={t('Per dagdeel', 'Per part of the day')} rows={daypartRows(stats)} />
      {stats.period === 'jaar' ? <YearCard days={stats.days} monthName={(month) => monthName(month)} today={nowInLeuven().date} /> : null}
    </>
  );
}

function Sittings({ stats, overview, onChanged }: { stats: AppStudyStats; overview: AppStudyOverview | null; onChanged: () => void }) {
  return (
    <>
      <Facts>
        <Fact label={t('Gaan zitten', 'Sat down')} value={times(stats.sessions)} />
        <Fact label={t('Gemiddeld per keer', 'Average per session')} value={formatSpan(stats.seconds / Math.max(1, stats.sessions))} />
        {stats.builds ? (
          <>
            <Fact label={t('Gebouwen af', 'Buildings finished')} value={String(stats.builds.completed)} />
            <Fact label={t('Werven blijven staan', 'Sites left unfinished')} value={String(stats.builds.unfinished)} />
            <Fact label={t('Bakstenen verdiend', 'Bricks earned')} value={String(stats.builds.coins)} />
          </>
        ) : null}
      </Facts>
      {stats.sittings ? (
        <SittingList sittings={stats.sittings} onChanged={onChanged} colorOf={courseColors(overview, stats)} pieces={stats.period === 'dag'} />
      ) : (
        <Text style={styles.hint}>
          {t('Kies een dag, een week of een maand om elke keer apart te zien.', 'Pick a day, a week or a month to see every session.')}
        </Text>
      )}
    </>
  );
}

function Focus({ stats }: { stats: AppStudyStats }) {
  return (
    <>
      <Facts>
        {stats.pausedSeconds !== undefined ? (
          <>
            <Fact label={t('Gefocust, van je zittijd', 'Focused, of your sitting time')} value={percent(stats.seconds, stats.seconds + stats.pausedSeconds)} />
            <Fact label={t('Pauze genomen', 'Breaks taken')} value={formatSpan(stats.pausedSeconds)} />
          </>
        ) : null}
        <Fact label={t('Langste stuk zonder pauze', 'Longest stretch without a break')} value={formatSpan(stats.longestSeconds)} />
        <Fact label={t('Met je apps op slot', 'With your apps locked')} value={percent(stats.lockedSeconds, stats.seconds)} />
      </Facts>
      {stats.lengths ? <BarCard title={t('Hoelang je zat', 'How long you sat')} format={times} bars={lengthBars(stats.lengths)} /> : null}
    </>
  );
}

function Goals({ stats }: { stats: AppStudyStats }) {
  const studied = stats.days.filter((day) => day.seconds > 0);
  const best = studied.reduce((top, day) => (day.seconds > top.seconds ? day : top), studied[0]);
  const goals = stats.days.filter((day) => day.goalMet).length;
  if (stats.period === 'dag') {
    return (
      <Facts>
        <Fact label={t('Gestudeerd', 'Studied')} value={formatSpan(stats.seconds)} />
        <Fact label={t('Dagdoel', 'Daily goal')} value={goals > 0 ? t('Gehaald', 'Reached') : t('Niet gehaald', 'Not reached')} />
      </Facts>
    );
  }
  return (
    <Facts>
      <Fact label={t('Dagdoel gehaald', 'Daily goal reached')} value={days(goals)} />
      <Fact label={t('Gestudeerd op', 'Studied on')} value={days(studied.length)} />
      <Fact label={t('Gemiddeld per studeerdag', 'Average per study day')} value={formatSpan(stats.seconds / Math.max(1, studied.length))} />
      {best ? <Fact label={t(`Beste dag, ${shortDay(best.date)}`, `Best day, ${shortDay(best.date)}`)} value={formatSpan(best.seconds)} /> : null}
    </Facts>
  );
}

/** Alles samen, dus zonder periode. Elke periode draagt het; die van de tegel staat al in de cache. */
function AllTime({ period, back }: { period: AppStudyCityPeriod; back: number }) {
  const resource = useResource('studeren-statistieken', () => fetchStudyStats(period, back), `${period}:${back}`);
  const again = () => void resource.refresh();
  const all = resource.data?.allTime;
  return (
    <HeadScroll
      head={<YellowHead title={STATS_PARTS.begin} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} tintColor={COLORS.strong} onRefresh={again} />}
    >
      {!all ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={again} />
        ) : (
          <Loading label={t('Statistieken ophalen', 'Loading statistics')} />
        )
      ) : (
        <Facts>
          <Fact label={t('Samen', 'Total')} value={formatSpan(all.seconds)} />
          <Fact label={t('Gestudeerd op', 'Studied on')} value={days(all.days)} />
          <Fact label={t('Dagdoel op rij, nu', 'Goal streak, now')} value={days(all.streak)} />
          <Fact label={t('Langste reeks', 'Longest streak')} value={days(all.longestStreak)} />
          {all.sessions !== undefined ? <Fact label={t('Gaan zitten', 'Sat down')} value={times(all.sessions)} /> : null}
          {all.longestSeconds ? <Fact label={t('Langste stuk zonder pauze ooit', 'Longest stretch ever without a break')} value={formatSpan(all.longestSeconds)} /> : null}
          {all.bestDay ? (
            <Fact label={t(`Beste dag, ${shortDay(all.bestDay.date)}`, `Best day, ${shortDay(all.bestDay.date)}`)} value={formatSpan(all.bestDay.seconds)} />
          ) : null}
          {all.bestWeek ? (
            <Fact
              label={t(`Beste week, vanaf ${shortDay(all.bestWeek.from)}`, `Best week, from ${shortDay(all.bestWeek.from)}`)}
              value={formatSpan(all.bestWeek.seconds)}
            />
          ) : null}
        </Facts>
      )}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  hint: { ...TYPE.small, color: COLORS.muted },
});
