import { STUDY_SITTING_BUCKETS, type AppStudyCityPeriod, type AppStudyMode, type AppStudyOverview, type AppStudyStats } from '../api/contract';
import type { Bar } from '../components/studies/BlokGrafiek';
import { formatSpan } from '../format';
import { IS_EN, t } from '../i18n';
import { shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { COLORS, COURSE_COLORS } from '../theme/tokens';

/** Wat Statistieken en de schermen achter haar tegels samen uit de cijfers halen. */

/** De schermen achter de tegels (`statistiek/[deel]`). */
export const STATS_PARTS = {
  vakken: t('Vakken', 'Courses'),
  ritme: t('Ritme', 'Rhythm'),
  keren: t('Elke keer', 'Every session'),
  focus: t('Focus', 'Focus'),
  doelen: t('Doelen', 'Goals'),
  begin: t('Sinds je begon', 'Since you started'),
} as const;
export type StatsPart = keyof typeof STATS_PARTS;

const WEEKDAYS = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTH_SHORT = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', month: 'long' });

/** `month` is `yyyy-mm`. */
export const monthName = (month: string, format = MONTH_SHORT) => format.format(new Date(`${month}-15T12:00:00Z`)).replace('.', '');
const weekday = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
const shortName = (name: string) => name.slice(0, IS_EN ? 3 : 2);
export const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
export const days = (value: number) => count(value, t('dag', 'day'), t('dagen', 'days'));
export const times = (value: number) => count(value, t('keer', 'time'), t('keer', 'times'));
export const percent = (part: number, whole: number) => `${Math.round((part / Math.max(1, whole)) * 100)}%`;

const BEFORE: Record<AppStudyCityPeriod, string> = {
  dag: t('de dag ervoor', 'the day before'),
  week: t('de week ervoor', 'the week before'),
  maand: t('de maand ervoor', 'the month before'),
  jaar: t('het jaar ervoor', 'the year before'),
};

/**
 * Tegenover de hele periode ervoor. Loopt deze nog, dan zegt "minder" op maandag niets: dan staat er enkel wat de
 * vorige was.
 */
export function comparison(stats: AppStudyStats): { text: string; more: boolean } {
  // Vergelijken met niets zegt niets.
  if (stats.previousSeconds === 0) return { text: t('Tik op een balk voor de precieze tijd', 'Tap a bar for the exact time'), more: false };
  const diff = stats.seconds - stats.previousSeconds;
  const before = BEFORE[stats.period];
  if (diff >= 60) return { text: t(`${formatSpan(diff)} meer dan ${before}`, `${formatSpan(diff)} more than ${before}`), more: true };
  if (stats.back === 0 || diff > -60) {
    return { text: `${before[0].toUpperCase()}${before.slice(1)}: ${formatSpan(stats.previousSeconds)}`, more: false };
  }
  return { text: t(`${formatSpan(-diff)} minder dan ${before}`, `${formatSpan(-diff)} less than ${before}`), more: false };
}

/** De balken bovenaan: per uur van een dag, per dag van een week of maand, per maand van een jaar. */
export function mainBars(stats: AppStudyStats, overview: AppStudyOverview | null): Bar[] {
  if (stats.period === 'dag') return hourBars(stats);
  if (stats.period === 'jaar') return monthBars(stats);
  return dayBars(stats, overview);
}

/** Een week zegt ook welke dag vrij was of een examen; elke dag of zijn doel gehaald is. */
function dayBars(stats: AppStudyStats, overview: AppStudyOverview | null): Bar[] {
  const today = nowInLeuven().date;
  return stats.days.map((day) => {
    const number = Number(day.date.slice(8));
    // Een examendag is ook vrij (je reeks breekt niet), maar heet zo.
    const off = overview?.examDays?.includes(day.date) ? t('examen', 'exam') : overview?.freeDays?.includes(day.date) ? t('vrij', 'off') : null;
    const note = day.goalMet ? t('doel gehaald', 'goal reached') : off;
    return {
      key: day.date,
      title: note ? `${shortDay(day.date)}, ${note}` : shortDay(day.date),
      label: stats.period === 'week' ? (off ?? shortName(WEEKDAYS[weekday(day.date)])) : number === 1 || number % 7 === 1 ? String(number) : undefined,
      seconds: day.seconds,
      now: day.date === today,
    };
  });
}

function monthBars(stats: AppStudyStats): Bar[] {
  const now = nowInLeuven().date.slice(0, 7);
  return [...new Set(stats.days.map((day) => day.date.slice(0, 7)))].map((month) => ({
    key: month,
    title: monthName(month, MONTH_LONG),
    label: monthName(month).slice(0, 3),
    seconds: stats.days.filter((day) => day.date.startsWith(month)).reduce((sum, day) => sum + day.seconds, 0),
    now: month === now,
  }));
}

export function hourBars(stats: AppStudyStats): Bar[] {
  return stats.hours.map((seconds, hour) => ({
    key: String(hour),
    title: t(`${hour} tot ${hour + 1} uur`, `${hour}:00 to ${hour + 1}:00`),
    label: hour % 6 === 0 ? t(`${hour}u`, `${hour}h`) : undefined,
    seconds,
  }));
}

export function weekdayBars(stats: AppStudyStats): Bar[] {
  return WEEKDAYS.map((name, index) => ({
    key: name,
    title: name,
    label: shortName(name),
    seconds: stats.days.filter((day) => weekday(day.date) === index).reduce((sum, day) => sum + day.seconds, 0),
  }));
}

const lengthLabel = (index: number) => {
  const edges = [0, ...STUDY_SITTING_BUCKETS];
  const span = (minutes: number) => (minutes % 60 === 0 ? t(`${minutes / 60}u`, `${minutes / 60}h`) : `${minutes}m`);
  if (index === 0) return `< ${span(edges[1])}`;
  if (index >= STUDY_SITTING_BUCKETS.length) return `${span(edges[index])}+`;
  return `${span(edges[index])}-${span(edges[index + 1])}`;
};

/** Hoeveel keer je zo lang zat; `seconds` is hier een aantal. */
export const lengthBars = (lengths: number[]): Bar[] =>
  lengths.map((value, index) => ({ key: String(index), title: lengthLabel(index), label: lengthLabel(index), seconds: value }));

export const MODES: Record<AppStudyMode, string> = {
  timer: 'Timer',
  stopwatch: 'Stopwatch',
  pomodoro: 'Pomodoro',
};

/** Ochtend, middag, avond en nacht, in uren van de dag. */
const DAYPARTS: { label: string; from: number; to: number }[] = [
  { label: t('Ochtend (6 tot 12 uur)', 'Morning (6 to 12)'), from: 6, to: 12 },
  { label: t('Namiddag (12 tot 18 uur)', 'Afternoon (12 to 18)'), from: 12, to: 18 },
  { label: t('Avond (18 tot 24 uur)', 'Evening (18 to 24)'), from: 18, to: 24 },
  { label: t('Nacht (0 tot 6 uur)', 'Night (0 to 6)'), from: 0, to: 6 },
];
export const daypartRows = (stats: AppStudyStats) =>
  DAYPARTS.map((part) => ({ label: part.label, seconds: stats.hours.slice(part.from, part.to).reduce((sum, value) => sum + value, 0) })).filter(
    (row) => row.seconds > 0,
  );

export const NO_COURSE = t('Zonder vak', 'No course');

/**
 * Elk vak zijn eigen kleur, in elke periode dezelfde. Een vak draagt hier geen kleur van zichzelf, dus ze volgt zijn
 * plaats in je lijst, op alfabet: op volgorde van tijd zou een vak van week tot week van kleur wisselen.
 */
export function courseColors(overview: AppStudyOverview | null, stats: AppStudyStats): (subject: string | null) => string {
  const own = [...(overview?.subjects ?? [])].sort((a, b) => a.localeCompare(b));
  const others = stats.subjects.flatMap((subject) => (subject.name && !own.includes(subject.name) ? [subject.name] : [])).sort((a, b) => a.localeCompare(b));
  const names = [...own, ...others];
  return (subject) => {
    const index = subject ? names.indexOf(subject) : -1;
    return index < 0 ? COLORS.muted : COURSE_COLORS[index % COURSE_COLORS.length];
  };
}
