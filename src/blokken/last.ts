import type { AppStudyTask } from '../api/contract';
import { nowInLeuven } from '../planning/now';
import { clearPref, getPref, setPref } from '../storage';

/**
 * Waar je vandaag mee bezig was (december 2026): na een sessie staan je vak en wat er nog
 * niet af was weer klaar. Voordien begon elke sessie met "Vak kiezen", ook de vierde van
 * de dag aan hetzelfde vak. Morgen begin je weer leeg.
 */
const KEY = 'blok.laatst';

export type LastStudy = { subject: string; tasks: string[] };

export function rememberStudy(subject: string | null, tasks: AppStudyTask[]): void {
  const open = tasks.filter((task) => !task.done && task.text.trim()).map((task) => task.text);
  setPref(KEY, JSON.stringify({ date: nowInLeuven().date, subject: subject ?? '', tasks: open }));
}

export function lastStudy(): LastStudy | null {
  try {
    const stored = JSON.parse(getPref(KEY) ?? 'null') as { date?: unknown; subject?: unknown; tasks?: unknown } | null;
    if (!stored || stored.date !== nowInLeuven().date) return null;
    return {
      subject: typeof stored.subject === 'string' ? stored.subject : '',
      tasks: Array.isArray(stored.tasks) ? stored.tasks.filter((task): task is string => typeof task === 'string') : [],
    };
  } catch {
    return null;
  }
}

export function forgetLastStudy(): void {
  clearPref(KEY);
}
