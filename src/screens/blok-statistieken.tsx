import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyCityPeriod, AppStudyStats } from '../api/contract';
import { fetchStudyStats } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { BarCard, RowsCard, YearCard, type Bar } from '../components/studies/BlokGrafiek';
import { PERIODS, PeriodStepper, rangeText } from '../components/studies/BlokPeriode';
import { Segments } from '../components/studies/blokArt';
import { Card, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatSpan } from '../format';
import { IS_EN, t } from '../i18n';
import { shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

const WEEKDAYS = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTH_SHORT = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', month: 'long' });

/** `month` is `yyyy-mm`. */
const monthName = (month: string, format = MONTH_SHORT) => format.format(new Date(`${month}-15T12:00:00Z`)).replace('.', '');
const weekday = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

const PREVIOUS: Record<AppStudyCityPeriod, string> = {
  dag: t('De dag ervoor', 'The day before'),
  week: t('De week ervoor', 'The week before'),
  maand: t('De maand ervoor', 'The month before'),
  jaar: t('Het jaar ervoor', 'The year before'),
};

/**
 * Statistieken: je studeertijd in detail (december 2026), vanaf Mijn Leuven. Enkel voor
 * jou; een groep ziet je totaal en niets van dit scherm.
 */
export default function BlokStatistiekenScreen() {
  const [period, setPeriod] = useState<AppStudyCityPeriod>('week');
  const [back, setBack] = useState(0);
  const resource = useResource('studeren-statistieken', () => fetchStudyStats(period, back), `${period}:${back}`);
  const stats = resource.data;

  return (
    <HeadScroll
      head={<YellowHead title={t('Statistieken', 'Statistics')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
        }}
      />
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {stats ? (
        <>
          <PeriodStepper title={formatSpan(stats.seconds)} line={rangeText(stats)} hasOlder={stats.hasOlder} back={back} onBack={setBack} />
          {stats.seconds === 0 ? (
            <Text style={styles.hint}>{t('In deze periode studeerde je nog niet.', 'You have not studied in this period.')}</Text>
          ) : (
            <Details key={`${period}:${back}`} stats={stats} />
          )}
          <AllTime stats={stats} />
        </>
      ) : resource.error ? (
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      ) : (
        <Loading label={t('Statistieken ophalen', 'Loading statistics')} />
      )}
    </HeadScroll>
  );
}

function Details({ stats }: { stats: AppStudyStats }) {
  const studied = stats.days.filter((day) => day.seconds > 0);
  const best = studied.reduce((top, day) => (day.seconds > top.seconds ? day : top), studied[0]);
  const goals = stats.days.filter((day) => day.goalMet).length;
  const oneDay = stats.period === 'dag';

  return (
    <>
      <Card>
        <View style={styles.grid}>
          <Fact label={PREVIOUS[stats.period]} value={formatSpan(stats.previousSeconds)} />
          {oneDay ? (
            <Fact label={t('Dagdoel', 'Daily goal')} value={goals > 0 ? t('Gehaald', 'Reached') : t('Niet gehaald', 'Not reached')} />
          ) : (
            <>
              <Fact label={t('Gestudeerd op', 'Studied on')} value={count(studied.length, t('dag', 'day'), t('dagen', 'days'))} />
              <Fact label={t('Gemiddeld per studeerdag', 'Average per study day')} value={formatSpan(stats.seconds / Math.max(1, studied.length))} />
              <Fact label={t('Dagdoel gehaald', 'Daily goal reached')} value={count(goals, t('dag', 'day'), t('dagen', 'days'))} />
              {best ? <Fact label={t(`Beste dag, ${shortDay(best.date)}`, `Best day, ${shortDay(best.date)}`)} value={formatSpan(best.seconds)} /> : null}
            </>
          )}
          <Fact label={t('Gaan zitten', 'Sat down')} value={t(`${stats.sessions} keer`, count(stats.sessions, 'time', 'times'))} />
          <Fact label={t('Gemiddeld per keer', 'Average per session')} value={formatSpan(stats.seconds / Math.max(1, stats.sessions))} />
          <Fact label={t('Langste keer', 'Longest session')} value={formatSpan(stats.longestSeconds)} />
          <Fact label={t('Met je apps op slot', 'With your apps locked')} value={`${Math.round((stats.lockedSeconds / stats.seconds) * 100)}%`} />
        </View>
      </Card>

      {stats.period === 'jaar' ? (
        <>
          <BarCard title={t('Per maand', 'Per month')} bars={monthBars(stats)} />
          <YearCard days={stats.days} monthName={(month) => monthName(month)} today={nowInLeuven().date} />
        </>
      ) : oneDay ? null : (
        <BarCard title={t('Per dag', 'Per day')} bars={dayBars(stats)} />
      )}
      <BarCard
        title={t('Per uur', 'Per hour')}
        bars={stats.hours.map((seconds, hour) => ({
          key: String(hour),
          title: t(`${hour} tot ${hour + 1} uur`, `${hour}:00 to ${hour + 1}:00`),
          label: hour % 6 === 0 ? t(`${hour}u`, `${hour}h`) : undefined,
          seconds,
        }))}
      />
      {stats.period === 'maand' || stats.period === 'jaar' ? (
        <BarCard
          title={t('Per weekdag', 'Per weekday')}
          bars={WEEKDAYS.map((name, index) => ({
            key: name,
            title: name,
            label: name.slice(0, IS_EN ? 3 : 2),
            seconds: stats.days.filter((day) => weekday(day.date) === index).reduce((sum, day) => sum + day.seconds, 0),
          }))}
        />
      ) : null}
      <RowsCard
        title={t('Per vak', 'Per course')}
        rows={stats.subjects.map((subject) => ({ label: subject.name ?? t('Zonder vak', 'No course'), seconds: subject.seconds }))}
      />
    </>
  );
}

function dayBars(stats: AppStudyStats): Bar[] {
  return stats.days.map((day) => {
    const number = Number(day.date.slice(8));
    const name = WEEKDAYS[weekday(day.date)].slice(0, IS_EN ? 3 : 2);
    return {
      key: day.date,
      title: shortDay(day.date),
      label: stats.period === 'week' ? name : number === 1 || number % 7 === 1 ? String(number) : undefined,
      seconds: day.seconds,
    };
  });
}

function monthBars(stats: AppStudyStats): Bar[] {
  return [...new Set(stats.days.map((day) => day.date.slice(0, 7)))].map((month) => ({
    key: month,
    title: monthName(month, MONTH_LONG),
    label: monthName(month).slice(0, 3),
    seconds: stats.days.filter((day) => day.date.startsWith(month)).reduce((sum, day) => sum + day.seconds, 0),
  }));
}

function AllTime({ stats }: { stats: AppStudyStats }) {
  const { allTime } = stats;
  if (allTime.seconds === 0) return null;
  const days = (value: number) => count(value, t('dag', 'day'), t('dagen', 'days'));
  return (
    <Card>
      <Text style={styles.cardTitle}>{t('Sinds je begon', 'Since you started')}</Text>
      <View style={styles.grid}>
        <Fact label={t('Samen', 'Total')} value={formatSpan(allTime.seconds)} />
        <Fact label={t('Gestudeerd op', 'Studied on')} value={days(allTime.days)} />
        <Fact label={t('Dagdoel op rij, nu', 'Goal streak, now')} value={days(allTime.streak)} />
        <Fact label={t('Langste reeks', 'Longest streak')} value={days(allTime.longestStreak)} />
      </View>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.hint}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink, marginBottom: SPACING.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.lg },
  fact: { width: '50%', paddingRight: SPACING.sm },
  factValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted },
});
