import { useEffect } from 'react';

import type { AppPlanning, AppPlanningExam, AppPlanningSession } from './api/contract';
import { lessonsWidgetBridge } from './focus';
import { IS_EN, t } from './i18n';
import { dayDistance } from './planning/blok';
import { examNoteOf } from './planning/examNotes';
import { addDays, EXAM_MINUTES, lessonsOf, toneOf, weekdayOf } from './planning/grid';
import { nowInLeuven } from './planning/now';

/**
 * De widget met je lessen (december 2026, voorstellen A, C en D uit
 * https://claude.ai/artifact/85uQSc2drRK41cZCuFX8Mr): je volgende drie lessen als lijst, je dag
 * als strook, en op het vergrendelscherm een regel, een ring met de minuten tot je les en je
 * lessen als rechthoek.
 *
 * Zoals bij je werf (`src/blokken/widget.ts`) beslist de widget niets: de app zet een tijdlijn
 * van fasen klaar, al vertaald, en de widget toont de laatste die al begon. Een fase begint om
 * middernacht en bij het begin en het einde van elke les, een week vooruit. Enkel de minuten tot
 * je les en de lijn voor nu rekent de widget zelf, uit de klok.
 *
 * Dezelfde lessen als op Home (`lessonsOf`): je rooster zonder wat je verborg, plus een les van
 * een vriend die je in je planning zette. De widget haalt zelf niets op; verschuift een les, dan
 * ziet hij dat pas wanneer de app de planning weer ophaalt. Sinds eind december 2026 staan ook je
 * examens met een uur ertussen, met het lokaal dat je erbij schreef: in de blok was de widget leeg.
 */

/** Gelijk aan `LessonsData.Lesson` in `targets/StudyWidget/LessonsWidget.swift` en `LessonsStore.kt`. */
type WidgetLesson = {
  course: string;
  place: string;
  start: string;
  end: string;
  /** Minuten sinds middernacht in Leuven, voor de strook. */
  startMin: number;
  endMin: number;
  /** Seconden sinds 1970. */
  from: number;
  until: number;
  tone: 'lecture' | 'practice' | 'other';
};

type WidgetPhase = {
  from: number;
  /** "Vandaag", "Morgen" of "Maandag". */
  title: string;
  /** "dinsdag 8 december". */
  date: string;
  today: boolean;
  /** Alle lessen van de getoonde dag; wat voor `next` staat, is voorbij. */
  lessons: WidgetLesson[];
  next: number;
  /** De les op `next` is bezig. */
  busy: boolean;
  /** "Nog 3 lessen, vrij om 17:30", boven de klok. */
  line: string;
  /** "Daarna nog 2 lessen, tot 17:30", onder de volgende les. */
  rest: string;
  /** "Morgen begin je om 09:00 met Thermodynamica.", onderaan de grote widget. */
  after: string | null;
  /** "vrij vanaf 17:30" op de strook. */
  free: string | null;
};

export type LessonsWidgetState = {
  phases: WidgetPhase[];
  labels: Record<string, string>;
};

/** Zoveel dagen kijkt de widget vooruit; daarna moet de app eens open zijn geweest. */
const DAYS = 7;

const WEEKDAYS_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "dinsdag 8 december", of "Tuesday 8 December". */
function longDate(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${WEEKDAYS_LONG[weekdayOf(date)]} ${day} ${MONTHS_LONG[month - 1]}`;
}

const offsetFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Een uur op een dag in Leuven, in seconden sinds 1970, ook rond een zomertijdsprong. */
export function leuvenSeconds(date: string, minutes: number): number {
  const [year, month, day] = date.split('-').map(Number);
  const guess = Date.UTC(year, month - 1, day) + minutes * 60_000;
  const parts = offsetFormat.formatToParts(new Date(guess));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour') % 24, part('minute'));
  return Math.round((guess - (asUtc - guess)) / 1000);
}

function toWidget(session: AppPlanningSession): WidgetLesson & { date: string } {
  return {
    date: session.date,
    course: session.course,
    place: session.location ?? '',
    start: session.start,
    end: session.end ?? session.start,
    startMin: session.startMin,
    endMin: session.endMin,
    from: leuvenSeconds(session.date, session.startMin),
    until: leuvenSeconds(session.date, session.endMin),
    tone: toneOf(session.type),
  };
}

type Dated = WidgetLesson & { date: string; exam?: boolean };

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Een examen als blok op de widget; zonder uur staat het er niet op, want alles hangt aan het begin en het einde. */
function examToWidget(exam: AppPlanningExam, exams: readonly AppPlanningExam[]): Dated | null {
  if (!exam.time) return null;
  const [hour, minute] = exam.time.split(':').map(Number);
  const startMin = hour * 60 + minute;
  const endMin = Math.min(24 * 60 - 1, startMin + (exam.duration ?? EXAM_MINUTES));
  return {
    date: exam.date,
    course: t(`Examen ${exam.subjectLabel}`, `Exam ${exam.subjectLabel}`),
    place: examNoteOf(exam, exams)?.room ?? '',
    start: clock(startMin),
    end: clock(endMin),
    startMin,
    endMin,
    from: leuvenSeconds(exam.date, startMin),
    until: leuvenSeconds(exam.date, endMin),
    tone: 'other',
    exam: true,
  };
}

function withoutDate(lesson: Dated): WidgetLesson {
  const { course, place, start, end, startMin, endMin, from, until, tone } = lesson;
  return { course, place, start, end, startMin, endMin, from, until, tone };
}

/** "Morgen", "Maandag", of "Vandaag", gezien vanaf `day`. */
function dayTitle(date: string, day: string): string {
  if (date === day) return t('Vandaag', 'Today');
  if (date === addDays(day, 1)) return t('Morgen', 'Tomorrow');
  return capital(WEEKDAYS_LONG[weekdayOf(date)]);
}

/** Een vaknaam blijft wat ze is; "Examen" krijgt midden in een zin een kleine letter. */
const midSentence = (item: Dated) => (item.exam ? item.course.charAt(0).toLowerCase() + item.course.slice(1) : item.course);

const countLessons = (n: number) => (n === 1 ? t('1 les', '1 class') : t(`${n} lessen`, `${n} classes`));
const countExams = (n: number) => (n === 1 ? t('1 examen', '1 exam') : t(`${n} examens`, `${n} exams`));

/** "2 lessen", "1 examen" of "1 les en 1 examen". */
function count(items: readonly Dated[]): string {
  const exams = items.filter((item) => item.exam).length;
  const lessons = items.length - exams;
  if (exams === 0) return countLessons(lessons);
  return lessons === 0 ? countExams(exams) : t(`${countLessons(lessons)} en ${countExams(exams)}`, `${countLessons(lessons)} and ${countExams(exams)}`);
}

/** Niets meer deze week: dan zegt de widget wanneer je volgende examen is, als er nog een komt. */
function nothingLeft(exams: readonly AppPlanningExam[], day: string): string {
  const next = exams.filter((exam) => exam.date > day || (exam.date === day && !exam.time)).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return t('Geen lessen meer deze week', 'No more classes this week');
  return t(`Examen ${next.subjectLabel} ${dayDistance(next.date, day)}`, `Exam ${next.subjectLabel} ${dayDistance(next.date, day)}`);
}

/** De tijdlijn van de widget, vanaf middernacht vandaag tot `DAYS` dagen verder. */
export function lessonsWidgetState(planning: AppPlanning, today: string): LessonsWidgetState {
  const last = addDays(today, DAYS);
  const exams = planning.block?.exams ?? [];
  const all: Dated[] = [
    ...(planning.subscribed ? lessonsOf(planning) : []).filter((session) => session.endMin > session.startMin).map(toWidget),
    ...exams.flatMap((exam) => examToWidget(exam, exams) ?? []),
  ]
    .filter((lesson) => lesson.date >= today && lesson.date < last)
    .sort((a, b) => a.from - b.from);

  const moments = new Set<number>();
  for (let day = 0; day < DAYS; day += 1) moments.add(leuvenSeconds(addDays(today, day), 0));
  for (const lesson of all) {
    moments.add(lesson.from);
    moments.add(lesson.until);
  }

  const phases: WidgetPhase[] = [...moments]
    .sort((a, b) => a - b)
    .map((moment) => {
      const day = nowAt(moment);
      const remaining = all.filter((lesson) => lesson.until > moment);
      if (remaining.length === 0) {
        return {
          from: moment, title: t('Vandaag', 'Today'), date: longDate(day), today: true, lessons: [], next: 0, busy: false,
          line: nothingLeft(exams, day), rest: '', after: null, free: null,
        };
      }
      const shown = remaining[0].date;
      const lessons = all.filter((lesson) => lesson.date === shown);
      const next = lessons.findIndex((lesson) => lesson.until > moment);
      const left = lessons.slice(next);
      const free = lessons[lessons.length - 1].end;
      const first = lessons[next];
      const title = dayTitle(shown, day);
      const following = all.find((lesson) => lesson.date > shown);
      return {
        from: moment,
        title,
        date: longDate(shown),
        today: shown === day,
        lessons: lessons.map(withoutDate),
        next,
        busy: first.from <= moment,
        line:
          shown === day
            ? t(`Nog ${count(left)}, vrij om ${free}`, `${count(left)} left, free at ${free}`)
            : t(`${title} om ${first.start}: ${first.course}`, `${title} at ${first.start}: ${first.course}`),
        rest:
          left.length > 1
            ? t(`Daarna nog ${count(left.slice(1))}, tot ${free}`, `Then ${count(left.slice(1))} more, until ${free}`)
            : t('Daarna ben je vrij', 'Then you are free'),
        after: following
          ? t(
              `${dayTitle(following.date, day)} begin je om ${following.start} met ${midSentence(following)}.`,
              `${dayTitle(following.date, day)} you start at ${following.start} with ${midSentence(following)}.`,
            )
          : null,
        free: t(`vrij vanaf ${free}`, `free from ${free}`),
      };
    });

  return {
    phases,
    labels: {
      now: t('Nu', 'Now'),
      in: t('over %d min', 'in %d min'),
      at: t('om %@', 'at %@'),
      done: t('Al gedaan', 'Done'),
      then: t('Daarna', 'Next'),
      empty: t('Geen lessen', 'No classes'),
      emptyHint: t('Koppel je lessenrooster in Kalender › Planning.', 'Link your timetable in Calendar › Planning.'),
      until: t('tot %@', 'until %@'),
    },
  };
}

/** De datum in Leuven op een moment, in seconden. */
function nowAt(seconds: number): string {
  const parts = offsetFormat.formatToParts(new Date(seconds * 1000));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

let lastSent = '';

/**
 * Zet je lessen klaar voor de widget zodra de planning er is, en vergeet ze zonder planning.
 * Doet niets in Expo Go en in een build zonder de widget (`lessonsWidgetBridge`).
 */
export function useLessonsWidget(planning: AppPlanning | null | undefined, enabled: boolean): void {
  const today = nowInLeuven().date;
  useEffect(() => {
    const bridge = lessonsWidgetBridge();
    if (!bridge) return;
    let json = '';
    if (enabled && planning?.available && (planning.subscribed || (planning.block?.exams.length ?? 0) > 0)) json = JSON.stringify(lessonsWidgetState(planning, today));
    else if (enabled && !planning) return; // nog aan het laden: laat staan wat er stond
    if (json === lastSent) return;
    lastSent = json;
    bridge.setLessons(json);
  }, [planning, enabled, today]);
}
