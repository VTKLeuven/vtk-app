import type { AppPlanning } from '../api/contract';

/**
 * In welk semester een vak valt (december 2026). De planning zegt dat niet, maar wel wanneer elke
 * les is, en Burgieclan bewaart ook de lessen die voorbij zijn.
 *
 * Deze grenzen zijn gevraagd en niet die van `semesterKey` in `src/planning/overview.ts`:
 * 20 september tot 5 februari is het eerste semester, 5 februari tot 5 juli het tweede, en
 * daartussen is het zomer. De blok van januari hoort zo volledig bij het eerste.
 */
export type Semester = 1 | 2;

/** Null in de zomer. `date` is "YYYY-MM-DD", en de dag van de grens hoort bij wat begint. */
export function semesterOf(date: string): Semester | null {
  const day = date.slice(5, 10);
  if (day >= '09-20' || day < '02-05') return 1;
  return day < '07-05' ? 2 : null;
}

/** Het jaar waarin het academiejaar begon. */
function academicYear(date: string): number {
  const year = Number(date.slice(0, 4));
  return date.slice(5, 10) >= '09-20' ? year : year - 1;
}

/** Zo'n deel van de lessen moet in een semester vallen: een feedbackmoment in maart maakt van een vak geen jaarvak. */
const MIN_SHARE = 0.25;

/**
 * De vakken uit je lessenrooster die niet bij deze examenperiode horen: hun lessen vallen in het
 * andere semester, of ze hadden er dit academiejaar geen. Een jaarvak hoort bij allebei. In de zomer
 * en zonder lessen in je planning weten we het niet, en dan hoort alles erbij.
 */
export function laterCourses(planning: AppPlanning, today: string): Set<string> {
  const now = semesterOf(today);
  const counts = new Map<string, Record<Semester, number>>();
  for (const session of planning.sessions) {
    const semester = semesterOf(session.date);
    if (!semester || academicYear(session.date) < academicYear(today)) continue;
    const count = counts.get(session.subject) ?? { 1: 0, 2: 0 };
    count[semester] += 1;
    counts.set(session.subject, count);
  }
  if (now === null || counts.size === 0) return new Set();
  return new Set(
    planning.subjects
      .filter(({ key }) => {
        const count = counts.get(key);
        return !count || count[now] / (count[1] + count[2]) < MIN_SHARE;
      })
      .map(({ key }) => key),
  );
}
