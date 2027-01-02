import { STUDY_ALL_LEUVEN_MAX, STUDY_BUILDINGS, type AppStudyAllLeuven, type AppStudyAllLeuvenBuild } from '../api/contract';

/**
 * Heel Leuven voor het demo-account: een verzonnen drukke dag. In een testbuild kies je met
 * `?leuven=<aantal>` in het adres van de webversie hoeveel gebouwen er staan (`uit`: het staat uit).
 */
const DEFAULT = 143;
const LETTERS = 'ABCDEFGHJKLMNPRSTVW';

/** Elke keer dezelfde stad. */
const chance = (seed: number) => {
  const value = Math.sin(seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
const letter = (seed: number) => LETTERS[Math.floor(chance(seed) * LETTERS.length)];

function asked(): number | null {
  const search = __DEV__ ? ((globalThis as { location?: { search?: string } }).location?.search ?? '') : '';
  const value = /[?&]leuven=(\w+)/.exec(search)?.[1];
  if (value === 'uit') return null;
  return value && /^\d+$/.test(value) ? Number(value) : DEFAULT;
}
/** Eén keer gekozen: het adres verandert zodra je naar een ander scherm gaat. */
const TOTAL = asked();

export function demoAllLeuven(day: string): AppStudyAllLeuven | null {
  const total = TOTAL;
  if (total === null) return null;
  const builds = Array.from({ length: Math.min(total, STUDY_ALL_LEUVEN_MAX) }, (_, index): AppStudyAllLeuvenBuild => {
    // Korte gebouwen komen het vaakst voor.
    const building = STUDY_BUILDINGS[Math.floor(chance(index + 1) * chance(index + 50) * STUDY_BUILDINGS.length)].key;
    const live = index >= total * 0.85;
    const ruin = !live && chance(index + 900) < 0.12;
    return {
      id: `demo-${index}`,
      initials: [letter(index + 3), ...(chance(index + 7) < 0.3 ? ['V'] : []), letter(index + 11)].join('.') + '.',
      building,
      progress: live || ruin ? Math.floor(chance(index + 400) * 19) / 20 : 1,
      live,
      ...(index % 60 === 5 ? { mine: true as const } : {}),
    };
  });
  return { day, total, live: builds.filter((build) => build.live).length, builds };
}

export function demoAllLeuvenCount(day: string): { total: number; live: number } | undefined {
  const city = demoAllLeuven(day);
  return city ? { total: city.total, live: city.live } : undefined;
}
