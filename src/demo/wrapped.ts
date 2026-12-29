import { STUDY_BUILDINGS, STUDY_LOOK_DEFAULT, type AppStudyBuild, type AppStudyWrapped } from '../api/contract';

/**
 * Een verzonnen Blok Wrapped voor het demo-account en voor developer mode (`AppVersion.tsx`), zodat je ze
 * kan bekijken zonder examens af te wachten. In een testbuild kies je met `?wrapped=<naam>` in het adres van de webversie een ander
 * geval uit `CASES`; in een gewone build is er enkel het gewone.
 */
const DAY = 86_400_000;
/** Zolang duurde de verzonnen blok, en zoveel dagen is ze voorbij. */
const LENGTH = 45;
const SINCE = 1;

/** Elke keer hetzelfde getal tussen 0 en 1. */
const chance = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

/** Hoeveel er per uur van de dag geblokt werd, als verhouding. */
const HOURS = {
  uil: [5, 3, 1, 0, 0, 0, 0, 0, 1, 4, 7, 8, 5, 3, 7, 9, 8, 6, 2, 4, 8, 9, 9, 8],
  haan: [0, 0, 0, 0, 0, 3, 7, 9, 10, 9, 8, 6, 3, 4, 7, 7, 5, 3, 1, 2, 2, 1, 0, 0],
  dag: [0, 0, 0, 0, 0, 0, 0, 0, 2, 7, 9, 9, 4, 5, 9, 10, 9, 6, 2, 3, 4, 2, 0, 0],
};

type Case = { builds: number; rhythm: keyof typeof HOURS; ruins?: boolean; seconds?: number; longest?: number; subjects?: string[]; landmarks?: boolean; figure?: boolean };
const SUBJECTS = ['Toegepaste mechanica, deel 2', 'Analyse, deel 1', 'Thermodynamica'];
const CASES: Record<string, Case> = {
  gewoon: { builds: 34, rhythm: 'uil', longest: 11_520, subjects: SUBJECTS, landmarks: true, figure: true },
  haan: { builds: 70, rhythm: 'haan', longest: 7_500, subjects: SUBJECTS.slice(1), figure: true },
  dag: { builds: 16, rhythm: 'dag', longest: 4_000, subjects: ['Probleemoplossen en ontwerpen: een heel lange naam van een vak met een ondertitel'] },
  weinig: { builds: 1, rhythm: 'dag', longest: 1_300 },
  ruines: { builds: 4, rhythm: 'uil', ruins: true, longest: 600, figure: true },
  leeg: { builds: 0, rhythm: 'dag', seconds: 3_720, longest: 1_500 },
  veel: { builds: 400, rhythm: 'uil', longest: 25_200, subjects: SUBJECTS, figure: true },
};

function chosenCase(): Case {
  const search = __DEV__ ? ((globalThis as { location?: { search?: string } }).location?.search ?? '') : '';
  return CASES[/[?&]wrapped=(\w+)/.exec(search)?.[1] ?? ''] ?? CASES.gewoon;
}
/** Eén keer gekozen: het adres verandert zodra je naar een ander scherm gaat. */
const CHOSEN = chosenCase();

export function demoWrapped(now: Date = new Date()): AppStudyWrapped {
  const { builds: count, rhythm, ruins, longest = 3_600, subjects = [], landmarks, figure } = CHOSEN;
  const end = now.getTime() - SINCE * DAY;
  const start = end - LENGTH * DAY;
  const builds: AppStudyBuild[] = Array.from({ length: count }, (_, index) => {
    const building = STUDY_BUILDINGS[Math.floor(chance(index + 1) * chance(index + 50) * STUDY_BUILDINGS.length)];
    const completed = !ruins && chance(index + 200) > 0.08;
    return {
      id: `wrapped-${index}`,
      building: building.key,
      startedAt: new Date(start + (index / count) * LENGTH * DAY).toISOString(),
      seconds: Math.round(building.minutes * 60 * (completed ? 1 : 0.6)),
      completed,
      subject: null,
      coins: 0,
    };
  });
  const seconds = CHOSEN.seconds ?? builds.reduce((total, build) => total + build.seconds, 0);
  const weight = HOURS[rhythm].reduce((total, value) => total + value, 0);
  const hours = HOURS[rhythm].map((value) => Math.round((value / weight) * seconds));
  const between = (from: number, until: number) => hours.slice(from, until).reduce((total, value) => total + value, 0);
  return {
    from: new Date(start).toISOString().slice(0, 10),
    to: new Date(end).toISOString().slice(0, 10),
    since: new Date(end).toISOString(),
    seconds,
    days: Math.min(LENGTH - 7, Math.max(1, count)),
    longestSeconds: Math.min(longest, seconds),
    hours,
    rhythm,
    lateSeconds: between(22, 24) + between(0, 4),
    earlySeconds: between(4, 9),
    subjects: subjects.map((name, index) => ({ name, seconds: Math.round(seconds * [0.42, 0.29, 0.17][index]) })),
    built: builds.filter((build) => build.completed).length,
    builds,
    landmarks: landmarks ? [{ key: 'bib', seconds: 180_000, completed: true }, { key: 'kasteel', seconds: 280_000, completed: false }] : [],
    theme: 'gewoon',
    look: figure ? { ...STUDY_LOOK_DEFAULT, hair: 'krullen' } : null,
  };
}

/** Wat het overzicht en Home ervan zeggen. */
export function demoWrappedReady(): Pick<AppStudyWrapped, 'from' | 'to' | 'since'> {
  const { from, to, since } = demoWrapped();
  return { from, to, since };
}
