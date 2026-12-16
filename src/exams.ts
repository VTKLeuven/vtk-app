import { ApiError } from './api/client';
import type { AppStudyExam, AppStudyMemberState, AppStudyPerson } from './api/contract';
import { brusselsInstant } from './brussels';
import { t } from './i18n';
import { addDays, daysBetween, shortDay } from './planning/grid';
import { COURSE_COLORS } from './theme/tokens';

/**
 * Examens in Samen blokken (december 2026): wat het scherm van een groep, Home en
 * Blokken samen gebruiken. Je examens vul je in onder Kalender › Planning › Blok; vtk.be
 * toont ze aan je groepen (enkel het vak, de dag en het uur, standaard aan) en laat hen
 * je succes wensen. Wat mag (wie, tot wanneer, hoe vaak) beslist de server
 * (`lib/app-api/studyExams.ts` op de site).
 */

/** Of het examen al begon: dan valt er geen succes meer te wensen. Zonder uur kan het de hele dag. */
export function examStarted(exam: Pick<AppStudyExam, 'date' | 'time'>, today: string, now: Date = new Date()): boolean {
  if (exam.date !== today) return exam.date < today;
  if (!exam.time) return false;
  const [hour, minute] = exam.time.split(':').map(Number);
  return now.getTime() >= brusselsInstant(exam.date, hour * 60 + minute).getTime();
}

/** "8:30" in plaats van "08:30". */
export function shortTime(time: string): string {
  return time.replace(/^0(\d)/, '$1');
}

/** "Vandaag", "Morgen", of "do 14 jan". */
export function examDayLabel(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('Vandaag', 'Today');
  if (days === 1) return t('Morgen', 'Tomorrow');
  if (days === -1) return t('Gisteren', 'Yesterday');
  return shortDay(date);
}

/** "Analyse I, 8:30", of enkel het vak zonder uur. */
export function examLine(exam: Pick<AppStudyExam, 'subject' | 'time'>): string {
  return exam.time ? `${exam.subject}, ${shortTime(exam.time)}` : exam.subject;
}

/** "vandaag om 8:30", "morgen", "do 14 jan om 13:00". */
export function examWhen(exam: Pick<AppStudyExam, 'date' | 'time'>, today: string): string {
  const day = examDayLabel(exam.date, today).toLowerCase();
  return exam.time ? t(`${day} om ${shortTime(exam.time)}`, `${day} at ${shortTime(exam.time)}`) : day;
}

/**
 * De kleur van een groepsgenoot in de examenkalender, naar zijn plaats in de groep: dezelfde
 * twaalf kleuren als de vakken in de blokkalender (`COURSE_COLORS`), zoals in de spreadsheet
 * waar een blokgroep ze eerder bijhield.
 */
export function personColors(members: { userId: string }[]): Map<string, string> {
  return new Map(members.map((member, index) => [member.userId, COURSE_COLORS[index % COURSE_COLORS.length]]));
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Een persoon zoals `MemberAvatar` hem tekent, zonder de stand van een sessie. */
export function asMember(person: AppStudyPerson): AppStudyMemberState {
  return {
    ...person,
    building: null,
    studying: false,
    paused: false,
    subject: null,
    liveSeconds: null,
    startedAt: null,
    weekSeconds: 0,
    todaySeconds: 0,
    isYou: false,
  };
}

/** De dagen van de week waarin `from` valt tot die van `to`, maandag eerst. */
export function weeksBetween(from: string, to: string, monday: (date: string) => string): string[][] {
  const weeks: string[][] = [];
  for (let start = monday(from); start <= to; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(start, index)));
  }
  return weeks;
}

/** Wat er misging bij succes wensen, in de taal van de app. */
export function wishProblem(error: unknown): string {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === 'EXAM_OVER') return t('Dat examen is al begonnen.', 'That exam has already started.');
  if (code === 'ALREADY_WISHED') return t('Je wenste al succes voor dit examen.', 'You already wished luck for this exam.');
  if (code === 'NOT_FOUND') return t('Dat examen staat niet meer in de groep.', 'That exam is no longer in the group.');
  return error instanceof Error ? error.message : t('Er ging iets mis.', 'Something went wrong.');
}

/** Voorstellen voor een eigen berichtje; je past ze aan of schrijft iets anders. */
export const WISH_SUGGESTIONS = [
  t('Succes! 🍀', 'Good luck! 🍀'),
  t('Je kan dit', 'You got this'),
  t('Smijt ze plat', 'Crush it'),
  t('Achteraf een pint?', 'A drink afterwards?'),
];
