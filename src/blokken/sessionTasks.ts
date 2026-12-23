import type { AppStudyTask } from '../api/contract';
import { clearPref, getPref, setPref } from '../storage';

/**
 * De taken van een sessie op het toestel (december 2026), naast wat de server ervan weet.
 *
 * 1. **Wat nog verstuurd moet worden.** Vink je iets af zonder netwerk en ruimt je telefoon de
 *    app op, dan was dat vinkje weg, terwijl een pauze of een stop wel bewaard bleef
 *    (`offline.ts`). Per gebouw telt enkel de laatste stand.
 * 2. **Bij welk vak een taak hoort.** Wissel je tijdens een sessie van vak, dan hoort een taak
 *    van daarvoor nog altijd bij het vorige; anders werd ze niet meer gevonden in je blokkalender.
 */
export type BuildTasks = { id: string; tasks: AppStudyTask[] };

const QUEUE_KEY = 'blokken.taken';
const ORIGIN_KEY = 'blokken.taken-vak';

type Waiting = BuildTasks & { userId: string };

function read(): Waiting[] {
  try {
    const parsed: unknown = JSON.parse(getPref(QUEUE_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as Waiting[]) : [];
  } catch {
    return [];
  }
}

function write(waiting: Waiting[]): void {
  if (waiting.length === 0) clearPref(QUEUE_KEY);
  else setPref(QUEUE_KEY, JSON.stringify(waiting));
}

const sameList = (a: AppStudyTask[], b: AppStudyTask[]) => JSON.stringify(a) === JSON.stringify(b);

/** Wat van deze gebruiker nog naar de server moet, het oudste gebouw eerst. */
export function waitingTasks(userId: string): BuildTasks[] {
  return read()
    .filter((entry) => entry.userId === userId)
    .map(({ id, tasks }) => ({ id, tasks }));
}

export function queueTasks(userId: string, { id, tasks }: BuildTasks): void {
  write([...read().filter((entry) => entry.userId !== userId || entry.id !== id), { userId, id, tasks }]);
}

/** Aangekomen of geweigerd. Veranderde er intussen weer iets, dan blijft dat staan. */
export function settleTasks(userId: string, sent: BuildTasks): void {
  write(read().filter((entry) => entry.userId !== userId || entry.id !== sent.id || !sameList(entry.tasks, sent.tasks)));
}

type Origins = { build: string; subjects: Record<string, string> };

function origins(build: string): Record<string, string> {
  try {
    const parsed = JSON.parse(getPref(ORIGIN_KEY) ?? 'null') as Origins | null;
    return parsed?.build === build && typeof parsed.subjects === 'object' && parsed.subjects ? parsed.subjects : {};
  } catch {
    return {};
  }
}

/** Net voor je van vak wisselt: de taken die er nu staan, horen bij het vak tot nu. */
export function keepTaskSubjects(build: string, tasks: AppStudyTask[], subject: string | null): void {
  const known = origins(build);
  // Zonder vak valt er niets te onthouden, enkel dat je wisselde (`switchedSubject`).
  const added = subject ? Object.fromEntries(tasks.filter((task) => !(task.text in known)).map((task) => [task.text, subject])) : {};
  setPref(ORIGIN_KEY, JSON.stringify({ build, subjects: { ...known, ...added } } satisfies Origins));
}

/** Wisselde je tijdens dit gebouw van vak? Dan is niet al je tijd van het laatste vak. */
export function switchedSubject(build: string): boolean {
  try {
    return (JSON.parse(getPref(ORIGIN_KEY) ?? 'null') as Origins | null)?.build === build;
  } catch {
    return false;
  }
}

/** Het vak van een taak: waar ze bij stond voor je wisselde, en anders het vak van nu. */
export function taskSubject(build: string, text: string, current: string | null): string | null {
  return origins(build)[text] ?? current;
}

/** De taken van een vak: dat waar je nu aan zit (`current`), of een ander. */
export function tasksOfSubject(build: string, tasks: AppStudyTask[], current: string | null, wanted = current): AppStudyTask[] {
  return tasks.filter((task) => taskSubject(build, task.text, current) === wanted);
}

/** Wat je na het stoppen naar een andere dag zette: dat staat straks niet weer klaar. */
const postponed = new Set<string>();
export const postpone = (build: string, text: string) => void postponed.add(`${build}:${text}`);
export const isPostponed = (build: string, text: string) => postponed.has(`${build}:${text}`);
