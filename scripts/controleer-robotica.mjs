// De spelletjes nakijken (`npm run spel:check`). Onderaan de straf van de snelle spelletjes; de rest is
// Robotdokter: kijkt na dat elke opgave precies één oplossing heeft, dat elke
// afstelling haalbaar is maar niet vanzelf lukt, en dat de doe-rondes eerlijk zijn.
// Per robot moet de fout zelf mislukken, de juiste ingreep slagen en elk fout
// antwoord mislukken. Een parameter in `src/spel/roboticaSim.ts` bijstellen kan dat
// stil breken: dan toont het spel een groene vink bij een fout antwoord, of nooit een.
//
// Node leest de TypeScript zelf (type stripping); enkel de imports zonder extensie
// (`./random`) moeten hier een `.ts` krijgen. De teksten komen in het Nederlands uit
// een stubje voor `i18n`, want de echte leest de keuze uit de opslag van Expo.
import { register } from 'node:module';

const I18N = 'data:text/javascript,' + encodeURIComponent(`export const LANG = 'nl'; export const IS_EN = false; export const t = (nl) => nl;`);

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function resolve(specifier, context, next) {
        if (/\\/i18n$/.test(specifier)) return { url: ${JSON.stringify(I18N)}, shortCircuit: true };
        try {
          return await next(specifier, context);
        } catch (error) {
          if (specifier.startsWith('.') && !/\\.[a-z]+$/.test(specifier)) return next(specifier + '.ts', context);
          throw error;
        }
      }
    `),
);

const { SCENARIOS, IDLE, simulate } = await import('../src/spel/roboticaSim.ts');
const { TUNINGS, tuneFor } = await import('../src/spel/roboticaTuning.ts');
const { makeRounds, PLAY_KINDS, ROUNDS } = await import('../src/spel/robotica.ts');
const { REACH_LEVELS, makeReach, solve } = await import('../src/spel/roboticaReach.ts');
const { makeLocalize, CELLS, MAX_MOVES } = await import('../src/spel/roboticaLocalize.ts');
const { ROUND_MAKERS } = await import('../src/spel/rounds.ts');
const { ANSWER_GAP_MS, penaltySeconds } = await import('../src/spel/penalty.ts');
const { makeRng } = await import('../src/spel/random.ts');
const { BAL, makeBalance, startState, stepBalance, ghostRun } = await import('../src/spel/roboticaBalance.ts');

const fouten = [];
for (const scenario of SCENARIOS) {
  const proeven = [[null, false], [scenario.fix, true], ...scenario.wrong.map((fix) => [fix, false])];
  for (const [fix, verwacht] of proeven) {
    const { ok } = simulate(scenario.id, fix);
    if (ok !== verwacht) {
      fouten.push(`${scenario.id} met ${fix ?? 'niets'}: ${ok ? 'slaagt' : 'mislukt'}, verwacht ${verwacht ? 'slaagt' : 'mislukt'}`);
    }
  }
}

// Elke keuze moet een eigen beweging geven, behalve een onderdeel dat hier niets
// verandert: dat moet exact de fout herhalen, want anders liegt het beeld.
const beweging = (run) => JSON.stringify({ ...run, idle: undefined });
for (const scenario of SCENARIOS) {
  const stil = IDLE[scenario.id] ?? [];
  const fout = beweging(simulate(scenario.id, null));
  const gezien = new Map();
  for (const fix of [scenario.fix, ...scenario.wrong]) {
    const run = simulate(scenario.id, fix);
    const zelfde = beweging(run) === fout;
    if (stil.includes(fix) && !zelfde) fouten.push(`${scenario.id} met ${fix}: staat als stil, maar beweegt anders dan de fout`);
    if (!stil.includes(fix) && zelfde) fouten.push(`${scenario.id} met ${fix}: beweegt exact als de fout; zet hem in IDLE of geef hem een eigen gevolg`);
    if (!zelfde && gezien.has(beweging(run))) fouten.push(`${scenario.id}: ${fix} en ${gezien.get(beweging(run))} bewegen exact hetzelfde`);
    gezien.set(beweging(run), fix);
  }
  for (const fix of stil) {
    if (![scenario.fix, ...scenario.wrong].includes(fix)) fouten.push(`${scenario.id}: ${fix} staat in IDLE maar is geen keuze`);
  }
}

// Zelf afstellen: de beginstand moet falen, de voorbeeldstand (die het spel toont
// na opgeven) moet slagen, en elk schuifje moet binnen zijn standen beginnen.
for (const tuning of TUNINGS) {
  const buiten = tuning.sliders.filter((slider) => !(slider.start in slider.values) || !(slider.reference in slider.values));
  if (buiten.length > 0) fouten.push(`afstellen ${tuning.id}: schuifje ${buiten.map((slider) => slider.key).join(', ')} buiten zijn standen`);
  if (tuneFor(tuning, tuning.sliders.map((slider) => slider.start)).pass) fouten.push(`afstellen ${tuning.id}: de beginstand slaagt al`);
  if (!tuneFor(tuning, tuning.sliders.map((slider) => slider.reference)).pass) fouten.push(`afstellen ${tuning.id}: de voorbeeldstand slaagt niet`);
}

// Breng het blok: elke opgave moet kunnen, en enkel met omklappen, anders is de
// knop "Klap om" er voor niets.
for (let index = 0; index < REACH_LEVELS; index += 1) {
  const level = makeReach(index);
  if (!solve(level, true)) fouten.push(`blok ${index}: geen weg naar de bak`);
  else if (solve(level, false)) fouten.push(`blok ${index}: lukt ook zonder omklappen`);
}

// Waar is de robot?: met de stappen die je krijgt, moet je zeker kunnen worden.
const LOCALIZE_SEEDS = 200;
for (let seed = 1; seed <= LOCALIZE_SEEDS; seed += 1) {
  const level = makeLocalize(seed);
  if (level.doors.length !== CELLS) fouten.push(`gang ${seed}: ${level.doors.length} vakken`);
  if (!(level.best >= 1 && level.best <= MAX_MOVES)) fouten.push(`gang ${seed}: ${level.best} stappen nodig, ${MAX_MOVES} toegelaten`);
}

// Wees de regelaar: de LQR (de schim) blijft altijd staan, niets doen valt altijd,
// en een mens (een PD-regelaar die 0,25 s te laat ziet) haalt het meestal.
const BALANCE_SEEDS = 40;
const human = (level, delay) => {
  const lag = Math.round(delay / BAL.dt);
  const seen = [];
  let state = startState(level);
  while (state.time < BAL.duration - 1e-9 && state.fellAt === null) {
    seen.push(state);
    const then = seen[Math.max(0, seen.length - 1 - lag)];
    state = stepBalance(state, then.x + then.v + 2 * then.theta + then.omega, level);
  }
  return state.fellAt === null;
};
let menselijk = 0;
for (let seed = 1; seed <= BALANCE_SEEDS; seed += 1) {
  const level = makeBalance(seed);
  if (ghostRun(level).state.fellAt !== null) fouten.push(`slinger ${seed}: de LQR-regelaar valt om`);
  let idle = startState(level);
  while (idle.time < BAL.duration - 1e-9 && idle.fellAt === null) idle = stepBalance(idle, 0, level);
  if (idle.fellAt === null) fouten.push(`slinger ${seed}: blijft vanzelf staan`);
  if (human(level, 0.25)) menselijk += 1;
}
if (menselijk < BALANCE_SEEDS * 0.8) fouten.push(`slinger: een mens met 0,25 s vertraging haalt maar ${menselijk} van ${BALANCE_SEEDS}`);

// De volgorde: een opgave vooraan, elke doe-ronde één keer, nooit twee keer hetzelfde soort na elkaar.
for (let seed = 1; seed <= 300; seed += 1) {
  const rounds = makeRounds(seed);
  const kinds = rounds.map((round) => round.kind);
  if (rounds.length !== ROUNDS) fouten.push(`zaadje ${seed}: ${rounds.length} rondes`);
  if (kinds[0] !== 'quiz') fouten.push(`zaadje ${seed}: begint met ${kinds[0]}`);
  if (kinds.some((kind, index) => index > 0 && kind === kinds[index - 1])) fouten.push(`zaadje ${seed}: twee keer hetzelfde na elkaar (${kinds.join(', ')})`);
  for (const kind of PLAY_KINDS) if (kinds.filter((entry) => entry === kind).length !== 1) fouten.push(`zaadje ${seed}: ${kind} niet precies één keer`);
}

// De snelle spelletjes (een minuut, een paar knoppen): blind op dezelfde knop blijven tikken mag
// hoogstens iets meer dan de helft opleveren van wie nadenkt. Zo is de straf per spel gekozen
// (`src/spel/penalty.ts`). Hieronder hoeveel seconden een opgave ongeveer vraagt: uit de mediaan van de
// scores van eind december 2026, en geschat voor binair, reeksen, katrol en poorten (te weinig eerlijke scores).
const DENKTIJD = {
  elementen: 1.7, grafiek: 2, rekenen: 3.4, binair: 5, hefboom: 4.5, katrol: 5, draaien: 4.5, eenheden: 7, afgeleiden: 6,
  reeksen: 6, tandwielen: 7, matrix: 8, netwerk: 8, complex: 11, reacties: 12, poorten: 7,
};
const BEURTEN = 200;
let ergste = { game: '', deel: 0 };
for (const [game, make] of Object.entries(ROUND_MAKERS)) {
  const denktijd = DENKTIJD[game];
  if (!denktijd) {
    fouten.push(`${game}: geen denktijd in DENKTIJD, dus de straf is niet na te kijken`);
    continue;
  }
  const straf = penaltySeconds(game);
  // Wie nadenkt, heeft er negen op de tien juist.
  const eerlijk = (60 * 0.9) / (denktijd + 0.1 * straf);
  for (const knop of [0, 1, 2, 3]) {
    let juist = 0;
    for (let seed = 1; seed <= BEURTEN; seed += 1) {
      const rng = makeRng(seed * 7919);
      for (let level = 0, left = 60; left > 0; level += 1) {
        const round = make(rng, level);
        if (knop % round.options.length === round.answer) juist += 1;
        else left -= straf;
        left -= ANSWER_GAP_MS / 1000;
      }
    }
    const deel = juist / BEURTEN / eerlijk;
    if (deel > ergste.deel) ergste = { game, deel };
    if (deel > 0.6) fouten.push(`${game}: blind tikken levert ${(juist / BEURTEN).toFixed(1)} op, tegen ${eerlijk.toFixed(1)} met nadenken; de straf van ${straf} s is te klein`);
  }
}

if (fouten.length > 0) {
  console.error('De spelletjes kloppen niet:\n' + fouten.map((fout) => `  ${fout}`).join('\n'));
  process.exit(1);
}
console.log(
  `Robotdokter: ${SCENARIOS.length} robots, elk met precies één oplossing; ${TUNINGS.length} keer afstellen, elk haalbaar; ` +
    `${REACH_LEVELS} blokken, elk enkel met omklappen; de slinger haalbaar voor ${menselijk} van ${BALANCE_SEEDS} met 0,25 s vertraging.`,
);
console.log(`Snelle spelletjes: blind tikken levert nergens meer op dan ${Math.round(ergste.deel * 100)}% van nadenken (het meest bij ${ergste.game}).`);
