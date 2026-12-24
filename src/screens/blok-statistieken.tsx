import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { STUDY_SITTING_BUCKETS, type AppPlanningExam, type AppStudyCityPeriod, type AppStudyMode, type AppStudyStats } from '../api/contract';
import { fetchPlanning, fetchStudyStats } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { SUBJECT_LENGTH } from '../blokken/planned';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { BarCard, RowsCard, YearCard, type Bar, type CourseRow } from '../components/studies/BlokGrafiek';
import { PERIODS, PeriodPager, PeriodStepper, rangeText, useOlderMap } from '../components/studies/BlokPeriode';
import { Segments } from '../components/studies/blokArt';
import { SittingList, Timeline, clockText } from '../components/studies/BlokSessies';
import { Card, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatSpan } from '../format';
import { IS_EN, t } from '../i18n';
import { useWide } from '../layout';
import { dayDistance, EXAM_NEAR } from '../planning/blok';
import { activeParts, useExamParts, type ExamParts } from '../planning/examParts';
import { daysBetween, shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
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
 * Statistieken: je studeertijd in detail (december 2026), vanaf Mijn Leuven: een tijdlijn,
 * elke keer apart (die je kan inkorten of weggooien), je ritme en hoelang je zit.
 * Een groepsgenoot ziet een deel hiervan (`studiegenoot/[id]`), zoals in YeolPumTa.
 */
export default function BlokStatistiekenScreen() {
  // Uit de blokkalender (`?dag=2026-12-22`): meteen op die dag.
  const { dag } = useLocalSearchParams<{ dag?: string }>();
  const [asked] = useState(() => (dag && /^\d{4}-\d{2}-\d{2}$/.test(dag) ? daysBetween(dag, nowInLeuven().date) : -1));
  const [period, setPeriod] = useState<AppStudyCityPeriod>(asked >= 0 ? 'dag' : 'week');
  const [back, setBack] = useState(Math.max(0, asked));
  const older = useOlderMap(period);
  // Omlaag trekken ververst de periode in beeld (elke pagina haalt haar eigen op).
  const [nonce, setNonce] = useState(0);
  // "Sinds het begin" hangt niet af van de periode: dat van de lopende volstaat.
  const allTime = useResource('studeren-statistieken', () => fetchStudyStats(period, 0), `${period}:0`).data;

  return (
    <HeadScroll
      head={<YellowHead title={t('Statistieken', 'Statistics')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} tintColor={COLORS.strong} onRefresh={() => setNonce((n) => n + 1)} />}
    >
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
        }}
      />
      <PeriodPager
        key={period}
        back={back}
        hasOlder={older.hasOlder}
        onBack={setBack}
        renderPage={(page) => <StatsPage period={period} back={page} nonce={nonce} onBack={setBack} onOlder={older.report} />}
      />
      {allTime ? <AllTime stats={allTime} /> : null}
    </HeadScroll>
  );
}

/** Eén periode: het totaal met de pijlen en de cijfers. Haalt zichzelf op. */
function StatsPage({
  period,
  back,
  nonce,
  onBack,
  onOlder,
}: {
  period: AppStudyCityPeriod;
  back: number;
  nonce: number;
  onBack: (next: number) => void;
  onOlder: (back: number, value: boolean) => void;
}) {
  const resource = useResource('studeren-statistieken', () => fetchStudyStats(period, back), `${period}:${back}`);
  const stats = resource.data;
  const { refresh } = resource;
  useEffect(() => {
    if (nonce > 0) void refresh();
  }, [nonce, refresh]);
  const hasOlder = stats?.hasOlder;
  useEffect(() => {
    if (hasOlder !== undefined) onOlder(back, hasOlder);
  }, [back, hasOlder, onOlder]);

  if (!stats) {
    return (
      <>
        <PeriodStepper title="..." line="..." hasOlder={false} back={back} onBack={onBack} />
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Statistieken ophalen', 'Loading statistics')} />
        )}
      </>
    );
  }
  return (
    <>
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      <PeriodStepper title={formatSpan(stats.seconds)} line={rangeText(stats)} hasOlder={stats.hasOlder} back={back} onBack={onBack} />
      {stats.seconds === 0 ? (
        <Text style={styles.hint}>{t('In deze periode studeerde je nog niet.', 'You have not studied in this period.')}</Text>
      ) : (
        <Details stats={stats} onChanged={() => void resource.refresh()} />
      )}
    </>
  );
}

const MODES: Record<AppStudyMode, string> = {
  timer: 'Timer',
  stopwatch: t('Stopwatch', 'Stopwatch'),
  pomodoro: 'Pomodoro',
};

/** Ochtend, middag, avond en nacht, in uren van de dag. */
const DAYPARTS: { label: string; from: number; to: number }[] = [
  { label: t('Ochtend (6 tot 12 uur)', 'Morning (6 to 12)'), from: 6, to: 12 },
  { label: t('Namiddag (12 tot 18 uur)', 'Afternoon (12 to 18)'), from: 12, to: 18 },
  { label: t('Avond (18 tot 24 uur)', 'Evening (18 to 24)'), from: 18, to: 24 },
  { label: t('Nacht (0 tot 6 uur)', 'Night (0 to 6)'), from: 0, to: 6 },
];

const lengthLabel = (index: number) => {
  const edges = [0, ...STUDY_SITTING_BUCKETS];
  const span = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    if (hours === 0) return `${minutes}m`;
    const rest = minutes % 60 === 0 ? '' : String(minutes % 60).padStart(2, '0');
    return t(`${hours}u${rest}`, `${hours}h${rest}`);
  };
  if (index === 0) return `< ${span(edges[1])}`;
  if (index >= STUDY_SITTING_BUCKETS.length) return `${span(edges[index])}+`;
  return `${span(edges[index])}-${span(edges[index + 1])}`;
};

/**
 * Je tijd per vak, met erbij wanneer je examen is. In de lopende periode staan ook de vakken met
 * een examen binnen vijf weken waar je nog niets voor deed: een vak dat ontbreekt, valt niet op.
 * Vakken die samen één examen hebben (`examParts.ts`), staan samen op één rij, met hun tijd apart eronder.
 */
function courseRows(stats: AppStudyStats, exams: AppPlanningExam[], today: string, groups: ExamParts): CourseRow[] {
  const same = (name: string) => name.slice(0, SUBJECT_LENGTH).trim().toLowerCase();
  const coming = exams.filter((exam) => exam.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const detail = (exam: AppPlanningExam | undefined) => (exam ? t(`Examen ${dayDistance(exam.date, today)}`, `Exam ${dayDistance(exam.date, today)}`) : undefined);
  const homeOf = new Map<string, string>();
  for (const [key, group] of Object.entries(activeParts(groups, exams))) {
    const label = exams.find((exam) => exam.subject === key)?.subjectLabel ?? group.label;
    for (const name of [label, ...group.parts.map((part) => part.label)]) homeOf.set(same(name), label);
  }
  const rows: CourseRow[] = [];
  for (const { name, seconds } of stats.subjects) {
    const home = name ? homeOf.get(same(name)) : undefined;
    const known = home ? rows.find((row) => row.label === home) : undefined;
    if (known && name) {
      known.seconds += seconds;
      known.parts?.push({ label: name, seconds });
      continue;
    }
    const label = home ?? name;
    rows.push({
      label: label ?? t('Zonder vak', 'No course'),
      seconds,
      detail: stats.back === 0 && label ? detail(coming.find((exam) => same(exam.subjectLabel) === same(label))) : undefined,
      parts: home && name ? [{ label: name, seconds }] : undefined,
    });
  }
  rows.sort((a, b) => b.seconds - a.seconds);
  if (stats.back !== 0 || stats.period === 'dag') return rows;
  const seen = new Set([...stats.subjects.map((subject) => same(subject.name ?? '')), ...rows.map((row) => same(row.label))]);
  for (const exam of coming) {
    if (daysBetween(today, exam.date) > EXAM_NEAR || seen.has(same(exam.subjectLabel))) continue;
    seen.add(same(exam.subjectLabel));
    rows.push({ label: exam.subjectLabel, seconds: 0, detail: detail(exam) });
  }
  return rows;
}

function Details({ stats, onChanged }: { stats: AppStudyStats; onChanged: () => void }) {
  const { locale, viewer, bootstrap } = useApp();
  // Dezelfde planning als Home en Kalender, dus meestal al op het toestel.
  const planning = useResource('planning', () => fetchPlanning(locale), locale, viewer !== null && bootstrap?.abilities?.planning === true);
  const exams = planning.data?.block?.exams ?? [];
  const groups = useExamParts();
  const { date: today } = nowInLeuven();
  // Wat je in je blokkalender voor deze dagen plande; wat nog moet komen, telt nog niet mee.
  const planned = (planning.data?.block?.tasks ?? []).filter((task) => task.date >= stats.from && task.date <= stats.to && (task.date <= today || task.done));
  const studied = stats.days.filter((day) => day.seconds > 0);
  const best = studied.reduce((top, day) => (day.seconds > top.seconds ? day : top), studied[0]);
  const goals = stats.days.filter((day) => day.goalMet).length;
  const oneDay = stats.period === 'dag';

  return (
    <>
      <RowsCard title={t('Per vak', 'Per course')} rows={courseRows(stats, exams, today, groups)} />

      <Card>
        <View style={styles.groups}>
          <FactGroup title={t('Hoeveel', 'How much')}>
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
            {planned.length > 0 ? (
              <Fact label={t('Geplande taken af', 'Planned tasks done')} value={t(`${planned.filter((task) => task.done).length} van ${planned.length}`, `${planned.filter((task) => task.done).length} of ${planned.length}`)} />
            ) : null}
          </FactGroup>
          <FactGroup title={t('Hoe je studeert', 'How you study')}>
            <Fact label={t('Gaan zitten', 'Sat down')} value={t(`${stats.sessions} keer`, count(stats.sessions, 'time', 'times'))} />
            <Fact label={t('Gemiddeld per keer', 'Average per session')} value={formatSpan(stats.seconds / Math.max(1, stats.sessions))} />
            <Fact label={t('Langste stuk zonder pauze', 'Longest stretch without a break')} value={formatSpan(stats.longestSeconds)} />
            <Fact label={t('Met je apps op slot', 'With your apps locked')} value={`${Math.round((stats.lockedSeconds / stats.seconds) * 100)}%`} />
            {stats.pausedSeconds !== undefined ? (
              <>
                <Fact label={t('Pauze genomen', 'Breaks taken')} value={formatSpan(stats.pausedSeconds)} />
                <Fact
                  label={t('Gefocust, van je zittijd', 'Focused, of your sitting time')}
                  value={`${Math.round((stats.seconds / Math.max(1, stats.seconds + stats.pausedSeconds)) * 100)}%`}
                />
              </>
            ) : null}
          </FactGroup>
          {stats.builds ? (
            <FactGroup title={t('Wat je bouwde', 'What you built')}>
              <Fact label={t('Gebouwen af', 'Buildings finished')} value={String(stats.builds.completed)} />
              <Fact label={t('Werven blijven staan', 'Sites left unfinished')} value={String(stats.builds.unfinished)} />
              <Fact label={t('Bakstenen verdiend', 'Bricks earned')} value={String(stats.builds.coins)} />
            </FactGroup>
          ) : null}
        </View>
      </Card>

      {stats.sittings && (oneDay || stats.period === 'week') ? (
        <Timeline title={t('Wanneer je studeerde', 'When you studied')} days={stats.days.map((day) => day.date)} sittings={stats.sittings} />
      ) : null}

      {stats.sittings && stats.period !== 'maand' ? <SittingList sittings={stats.sittings} dated={stats.period !== 'dag'} onChanged={onChanged} /> : null}

      {stats.rhythm ? (
        <Card>
          <Text style={styles.cardTitle}>{t('Je ritme', 'Your rhythm')}</Text>
          <View style={styles.grid}>
            {oneDay ? (
              <>
                <Fact label={t('Begonnen om', 'Started at')} value={clockText(stats.rhythm.earliestStart)} />
                <Fact label={t('Gestopt om', 'Stopped at')} value={clockText(stats.rhythm.latestEnd)} />
              </>
            ) : (
              <>
                <Fact label={t('Gemiddeld begonnen om', 'Average start')} value={clockText(stats.rhythm.averageStart)} />
                <Fact label={t('Gemiddeld gestopt om', 'Average finish')} value={clockText(stats.rhythm.averageEnd)} />
                <Fact label={t('Vroegste begin', 'Earliest start')} value={clockText(stats.rhythm.earliestStart)} />
                <Fact label={t('Laatste einde', 'Latest finish')} value={clockText(stats.rhythm.latestEnd)} />
              </>
            )}
          </View>
        </Card>
      ) : null}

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
        title={t('Per dagdeel', 'Per part of the day')}
        rows={DAYPARTS.map((part) => ({
          label: part.label,
          seconds: stats.hours.slice(part.from, part.to).reduce((sum, value) => sum + value, 0),
        })).filter((row) => row.seconds > 0)}
      />
      {stats.lengths ? (
        <BarCard
          title={t('Hoelang je zat', 'How long you sat')}
          format={(value) => count(value, t('keer', 'time'), t('keer', 'times'))}
          bars={stats.lengths.map((value, index) => ({ key: String(index), title: lengthLabel(index), label: lengthLabel(index), seconds: value }))}
        />
      ) : null}
      {stats.modes && stats.modes.length > 1 ? (
        <RowsCard title={t('Per manier', 'Per mode')} rows={stats.modes.map((entry) => ({ label: MODES[entry.mode], seconds: entry.seconds }))} />
      ) : null}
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
        {allTime.sessions !== undefined ? (
          <Fact label={t('Gaan zitten', 'Sat down')} value={t(`${allTime.sessions} keer`, count(allTime.sessions, 'time', 'times'))} />
        ) : null}
        {allTime.longestSeconds ? <Fact label={t('Langste stuk zonder pauze ooit', 'Longest stretch ever without a break')} value={formatSpan(allTime.longestSeconds)} /> : null}
        {allTime.bestDay ? (
          <Fact label={t(`Beste dag, ${shortDay(allTime.bestDay.date)}`, `Best day, ${shortDay(allTime.bestDay.date)}`)} value={formatSpan(allTime.bestDay.seconds)} />
        ) : null}
        {allTime.bestWeek ? (
          <Fact
            label={t(`Beste week, vanaf ${shortDay(allTime.bestWeek.from)}`, `Best week, from ${shortDay(allTime.bestWeek.from)}`)}
            value={formatSpan(allTime.bestWeek.seconds)}
          />
        ) : null}
      </View>
    </Card>
  );
}

/** Cijfers die samen iets zeggen, onder een klein kopje. */
function FactGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={styles.groupTitle}>
        {title}
      </Text>
      <View style={styles.grid}>{children}</View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.fact, useWide() && styles.factWide]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  swipe: { gap: SPACING.lg },
  stale: { opacity: 0.45 },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink, marginBottom: SPACING.md },
  groups: { gap: SPACING.xl },
  group: { gap: SPACING.md },
  groupTitle: { ...TYPE.kicker, textTransform: 'uppercase', color: COLORS.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.lg },
  // Eerst wat het is, dan het getal (een lid vond het omgekeerd niet vlot lezen). Naar onder
  // uitgelijnd, zodat twee getallen naast elkaar gelijk staan ook als een uitleg twee regels is.
  fact: { width: '50%', paddingRight: SPACING.sm, justifyContent: 'flex-end' },
  // Breed is er plaats voor vier naast elkaar.
  factWide: { width: '25%' },
  factValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted },
});
