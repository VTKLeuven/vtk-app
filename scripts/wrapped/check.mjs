// Kijkt Blok Wrapped na, als deel van `npm run contract:check`:
//
// - elke tekst op het beeld en het filmpje kan getekend worden (`letters.json`), in beide talen;
// - het verhaal heeft de juiste kaarten, ook zonder gebouwen, vakken of een lang stuk;
// - je stad komt er in de volgorde waarin je bouwde, helemaal, en binnen tien seconden;
// - de muur klopt: de stenen samen zijn je uren;
// - het beeld is een PNG van 1080 op 1920, het filmpje een MP4 met elk beeld erin, en twee keer
//   maken geeft hetzelfde;
// - er staat niets op dat je niet deelt (je vakken, een verborgen gebouw), en het filmpje speelt
//   overal: het index vooraan, H.264 zonder B-beelden, staand en ruim onder een minuut.
//
// Een film uitpakken kan hier niet; dat is met ffmpeg en QuickTime nagekeken.
// Gebruik: node scripts/wrapped/check.mjs
import { Buffer } from 'node:buffer';

import './laden.mjs';

const { STUDY_BUILDINGS, STUDY_LANDMARKS, STUDY_SECRET_BUILDINGS, STUDY_LOOK_DEFAULT, STUDY_WRAPPED_BUILDS } = await import('../../src/api/contract.ts');
const story = await import('../../src/blokken/wrapped/story.ts');
const { FILM, POSTER, filmSteps, posterSteps, statsOf } = await import('../../src/blokken/wrapped/film.ts');
const { canWrite, textWidth } = await import('../../src/blokken/wrapped/raster.ts');
const { SKY, skyAt } = await import('../../src/blokken/wrapped/motion.ts');
const { birdPicture } = await import('../../src/blokken/wrapped/birds.ts');
const { WRAPPED } = await import('../../src/theme/tokens.ts');
const { formatSpan } = await import('../../src/format.ts');
const { buildingName } = await import('../../src/blokken/buildings.ts');

const problems = [];
const check = (ok, message) => ok || problems.push(message);
const NL = { t: (nl) => nl, span: formatSpan, buildingName };
const EN = { ...NL, t: (_, en) => en, span: (seconds) => formatSpan(seconds).replace('u', 'h') };

/** Een blok met `count` gebouwen; de percelen staan achterstevoren, zoals na herschikken kan. */
function blok(count, more = {}) {
  const builds = Array.from({ length: count }, (_, index) => {
    const { key, minutes } = STUDY_BUILDINGS[(index * 7) % STUDY_BUILDINGS.length];
    return { id: `b${index}`, building: key, startedAt: new Date(Date.UTC(2026, 11, 14, 8) + index * 7_200_000).toISOString(), seconds: minutes * 60, completed: index % 9 !== 8, subject: null, coins: 0 };
  }).reverse();
  return {
    from: '2026-12-14', to: '2027-01-28', since: '2027-01-28T12:00:00.000Z', seconds: 3_600 * 100, days: 30, longestSeconds: 7_200,
    hours: Array.from({ length: 24 }, (_, hour) => hour * 60), rhythm: 'uil', lateSeconds: 900, earlySeconds: 100,
    subjects: [{ name: 'Analyse', seconds: 4_000 }], built: builds.filter((build) => build.completed).length, builds, landmarks: [], theme: 'gewoon', look: null, ...more,
  };
}
const kinds = (wrapped) => story.cardsOf(wrapped).map((card) => card.kind).join(' ');
const run = (steps) => {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
};

// ── Tekst ───────────────────────────────────────────────────────────────────
for (const words of [NL, EN]) {
  for (const rhythm of ['uil', 'haan', 'dag']) {
    for (const seconds of [300, 3_600, 35_999, 36_000, 2_592_000]) {
      const wrapped = blok(12, { rhythm, seconds, longestSeconds: Math.min(seconds, 43_200) });
      for (const { value, label } of statsOf(wrapped, words)) check(canWrite('bold', value) && canWrite('semibold', label), `Geen letters voor "${value} ${label}"`);
      check(canWrite('bold', story.hoursLabel(words, seconds)), `Geen letters voor ${story.hoursLabel(words, seconds)}`);
      check(textWidth('bold', story.hoursLabel(words, seconds), 60) < 320, `"${story.hoursLabel(words, seconds)}" past niet op het beeld`);
    }
    const { before, title, line } = story.rhythmText(words, blok(1, { rhythm }));
    check([before, title, line].every((text) => text && !/undefined|NaN|\u2014/.test(text)), `De tekst van ${rhythm} klopt niet: ${line}`);
  }
  for (let month = 1; month <= 12; month += 1) {
    const text = story.periodLabel(words, { from: `2026-${String(month).padStart(2, '0')}-01`, to: `2026-${String(month).padStart(2, '0')}-28` });
    check(canWrite('semibold', text), `Geen letters voor "${text}"`);
  }
}
check(story.rhythmText(NL, blok(1, { rhythm: 'dag', hours: Array.from({ length: 24 }, (_, hour) => (hour === 23 ? 1 : 0)) })).line.includes('23 en 0'), 'Rond middernacht klopt het uur niet');

// ── De kaarten ──────────────────────────────────────────────────────────────
check(kinds(blok(3)) === 'uren stuk ritme vak stad slot', `De kaarten zijn ${kinds(blok(3))}`);
check(kinds(blok(0, { subjects: [], longestSeconds: 30 })) === 'uren ritme slot', `Zonder iets zijn de kaarten ${kinds(blok(0, { subjects: [], longestSeconds: 30 }))}`);
check(kinds(blok(0, { landmarks: [{ key: STUDY_LANDMARKS[0].key, seconds: 1, completed: false }] })).includes('stad'), 'Enkel een groot bouwwerk is ook een stad');

for (const minutes of [5, 34, 60, 607, 3_600, 6_000, 20_000, 43_200]) {
  const { bricks, minutes: size } = story.wallOf(minutes * 60);
  check(bricks <= 63 && Math.abs(bricks * size - minutes) <= size / 2, `${minutes} minuten wordt ${bricks} stenen van ${size}`);
}

// ── Je stad ─────────────────────────────────────────────────────────────────
for (const count of [1, 2, 12, 60, 121, STUDY_WRAPPED_BUILDS]) {
  const wrapped = blok(count);
  const timeline = story.cityTimeline(wrapped.builds, []);
  check(timeline.ms <= story.CITY_MS && (count < 8 || timeline.ms === story.CITY_MS), `${count} gebouwen duren ${timeline.ms} ms`);
  const starts = timeline.order.map((index) => wrapped.builds[index].startedAt);
  check(starts.every((at, index) => index === 0 || starts[index - 1] <= at), `${count} gebouwen komen niet in de volgorde waarin ze gebouwd werden`);
  check(wrapped.builds.every((_, index) => story.shareAt(timeline, index, timeline.ms) === 1), `Van ${count} gebouwen is niet alles af op het einde`);
  let built = 0;
  for (let at = 0; at <= timeline.ms; at += 100) {
    const moment = story.cityMoment(wrapped, timeline, at);
    check(moment.built >= built, `De teller loopt terug bij ${count} gebouwen`);
    built = moment.built;
  }
  check(built === wrapped.built, `De teller eindigt op ${built} en niet op ${wrapped.built}`);
}

// ── De lucht ────────────────────────────────────────────────────────────────
for (const [rhythm, end] of [['uil', SKY.night], ['haan', SKY.dawn], ['dag', SKY.day]]) {
  check(Math.abs(skyAt('ritme', rhythm, 6_000, 0, 0, 1) - end) < 0.01, `De lucht van ${rhythm} eindigt verkeerd`);
  check((birdPicture(rhythm) === null) === (rhythm === 'dag'), `Het dier van ${rhythm} klopt niet`);
}

// ── Beeld en filmpje ────────────────────────────────────────────────────────
const view = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const boxes = (bytes, from = 0, until = bytes.length) => {
  const found = {};
  for (let at = from; at < until; ) {
    const size = view(bytes).getUint32(at);
    found[String.fromCharCode(...bytes.subarray(at + 4, at + 8))] = [at + 8, at + size];
    if (size < 8) break;
    at += size;
  }
  return found;
};
for (const [name, wrapped] of [
  ['gewoon', blok(20, { look: STUDY_LOOK_DEFAULT, landmarks: STUDY_LANDMARKS.map(({ key }) => ({ key, seconds: 40_000, completed: false })) })],
  ['een ruïne', blok(1, { built: 0, builds: blok(1).builds.map((build) => ({ ...build, completed: false })) })],
  ['leeg', blok(0)],
]) {
  const images = run(posterSteps(wrapped, NL, WRAPPED));
  check(view(images.poster).getUint32(16) === POSTER.w && view(images.poster).getUint32(20) === POSTER.h && POSTER.w === 1080 && POSTER.h === 1920, `Het beeld van ${name} heeft een andere maat`);
  if (name === 'leeg') continue;
  const film = run(filmSteps(wrapped, NL, WRAPPED));
  const top = boxes(film);
  check(top.ftyp && top.moov && top.mdat, `Het filmpje van ${name} mist een stuk`);
  const [from] = boxes(film, ...boxes(film, ...boxes(film, ...boxes(film, ...boxes(film, ...top.moov).trak).mdia).minf).stbl).stsz;
  const frames = view(film).getUint32(from + 8);
  const wanted = (story.cityTimeline(wrapped.builds, wrapped.landmarks).ms / 1000) * FILM.fps;
  check(frames > wanted, `Het filmpje van ${name} heeft maar ${frames} beelden`);
  if (name === 'gewoon') check(Buffer.compare(film, run(filmSteps(wrapped, NL, WRAPPED))) === 0, 'Twee keer hetzelfde filmpje maken geeft iets anders');
}

// ── Wat je deelt ────────────────────────────────────────────────────────────
{
  // Een vak is van jou: het beeld en het filmpje zijn hetzelfde, welk vak er ook in je verhaal staat.
  const secret = blok(6, { subjects: [{ name: 'Herexamen Analyse', seconds: 9_000 }] });
  const none = { ...secret, subjects: [] };
  check(Buffer.compare(run(posterSteps(secret, NL, WRAPPED)).poster, run(posterSteps(none, NL, WRAPPED)).poster) === 0, 'Je vak verandert het beeld dat je deelt');
  const film = run(filmSteps(secret, NL, WRAPPED));
  check(Buffer.compare(film, run(filmSteps(none, NL, WRAPPED))) === 0, 'Je vak verandert het filmpje dat je deelt');

  const top = boxes(film);
  check(top.moov[0] < top.mdat[0], 'Het index van het filmpje staat achteraan: dan begint het pas te spelen als alles binnen is');
  const avcC = Buffer.from(film).indexOf('avcC') + 4;
  const [, profile, limits, level] = film.subarray(avcC, avcC + 4);
  check(profile === 66 && (limits & 0x40) !== 0 && level <= 40, `H.264-profiel ${profile}, beperkingen ${limits}, niveau ${level}: niet elke telefoon speelt dat`);
  check(FILM.w === 720 && FILM.h === 1280, `Het filmpje is ${FILM.w} op ${FILM.h}`);
}
for (const count of [1, 12, STUDY_WRAPPED_BUILDS]) {
  const total = story.cardsOf(blok(count)).reduce((sum, card) => sum + card.ms, 0);
  check(total < 60_000, `Het verhaal van ${count} gebouwen duurt ${total / 1000} s`);
}

// ── Wat er in je langste stuk past ──────────────────────────────────────────
for (let minutes = 1; minutes <= 720; minutes += 1) {
  const { key, fits } = story.longestBuilding(blok(1, { longestSeconds: minutes * 60 }));
  const building = STUDY_BUILDINGS.find((entry) => entry.key === key);
  check(building && !STUDY_SECRET_BUILDINGS.some((entry) => entry.key === key), `Bij ${minutes} minuten verklapt je langste stuk ${key}`);
  check(!building || !fits || building.minutes <= minutes, `${key} duurt langer dan de ${minutes} minuten waar het in past`);
}

if (problems.length > 0) {
  console.error([...new Set(problems)].map((problem) => `- ${problem}`).join('\n'));
  process.exit(1);
}
console.log('Blok Wrapped in orde: tekst, kaarten, stad, beeld en filmpje.');
