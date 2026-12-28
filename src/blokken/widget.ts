import {
  STUDY_BUILDINGS,
  stopwatchBuilding,
  type AppStudyCity,
  type AppStudyLandmark,
  type AppStudyOverview,
  type AppStudySession,
} from '../api/contract';
import { widgetBridge, type ArtPiece } from '../focus';
import { formatSpan } from '../format';
import { t } from '../i18n';
import { todayKey } from '../monthGrid';
import { buildingName } from './buildings';
import { autoCycle, focusWindows, liveBuild, nextBuilding, type LiveBuild } from './clock';
import { themeToday } from './kerst';
import { buildProgress, islandLayout, newestBuild, plotsOf, type Plot } from './layout';
import { BUILDING_STEPS, buildingSprite, craneSprite, ruinSprite, type Look, type Sprite } from './sprites';

/**
 * De widgets van samen blokken op een iPhone (december 2026): je stad van deze week
 * (`CityWidget`), je werf met de tijd tot het gebouw af is (`StudyWidget`, ook op het
 * vergrendelscherm), en het beeld van de werf in de Live Activity.
 *
 * Een widget draait geen JavaScript en de app is meestal dicht. Daarom tekent de app hier
 * vooraf elk beeld dat de widget nodig heeft (de stad en de werf bij elke stap van het
 * gebouw, overdag en 's nachts) en geeft ze een tijdlijn mee: vanaf wanneer welk beeld,
 * welke klok en welke tekst. De widget speelt die af zonder de app, ook de werf die groeit.
 * Wat er gebeurt, beslist de server en rekent `clock.ts`; hier staat enkel hoe het eruitziet.
 *
 * Tekenen gebeurt enkel wanneer de beelden veranderen (een nieuwe sessie, een gebouw erbij);
 * de tijdlijn gaat bij elk antwoord van de server mee. Zie `docs/blokken-slot.md`.
 */

/** Zoveel gebouwen van deze week staan er in de widget; meer haalt een week zelden. */
const MAX_PLOTS = 42;
/**
 * De stad krijgt één pixel per blokje en wordt niet groter dan dit: een widget toont toch
 * niet meer pixels, en een te groot beeld tekent WidgetKit niet. De werf krijgt er twee,
 * zodat ze op het kleine formaat scherp blijft.
 */
const CITY_PIXELS = 700_000;
const SITE_SCALE = 2;
/** Bij een stopwatch zoveel gebouwen vooruit; daarna kijkt de widget weer bij de volgende keer. */
const STOPWATCH_FRAMES = 8;
/** Zolang de server niets anders zegt (`FIRST_LOCK_MS` in `focus.ts`). */
const DEFAULT_OPEN_MS = 3 * 60 * 60 * 1000;
const MAX_PHASES = 40;

/** `site.ruin`: je laatste gebouw raakte niet af en is ingestort; dan staat er geen kraan bij. */
type Frame = { id: string; plots: Plot[]; site: { building: string; progress: number; ruin?: boolean } };

type Clock = { start: number; end: number; down: boolean } | { frozen: number };
type Bar = { start: number; end: number } | { value: number };

/** Wat `targets/StudyWidget/Shared.swift` leest. Tijden in seconden sinds 1970. */
type Phase = {
  from: number;
  state: 'idle' | 'running' | 'paused' | 'break' | 'done';
  frame: number;
  /** Het gebouw, of "Samen blokken". */
  title: string;
  /** Het vak, of leeg. */
  subtitle: string;
  hint: string;
  /** Eén regel onder de stad. */
  caption: string;
  clock: Clock | null;
  bar: Bar | null;
  stats: { label: string; value: string }[];
  /** Hoever je dagdoel staat, van 0 tot 1. */
  goal: number;
};

type WidgetState = { v: 1; set: string; frames: { city: string; site: string }[]; phases: Phase[] };

// ── Wat de widget laatst kreeg ─────────────────────────────────────────────

let viewerId: string | null = null;
let overview: AppStudyOverview | null = null;
/** Wanneer dat overzicht binnenkwam; `clock.ts` telt vanaf dan. */
let overviewAt = 0;
let city: AppStudyCity | null = null;
/** De set beelden die af op schijf staat, en die waaraan getekend wordt. */
let drawn: string | null = null;
let drawing: string | null = null;

/** Na elk antwoord van de server over je sessie (`BlokkenView`). */
export function widgetOverview(viewer: string, next: AppStudyOverview, receivedAt = Date.now()): void {
  if (viewer !== viewerId) forget(viewer);
  // Een oudere stand (de leescache, een traag antwoord) doet niets, zoals bij `syncFocus`.
  if (overview && Date.parse(next.now) < Date.parse(overview.now)) return;
  // Een vinkje bij een taak verandert het overzicht, maar niet het moment waarop de server telde.
  if (next.now !== overview?.now) overviewAt = receivedAt;
  overview = next;
  refresh();
}

/** Je stad van deze week, zodra ze binnen is (`fetchStudyCity('week', 0)`). */
export function widgetCity(viewer: string, next: AppStudyCity): void {
  if (viewer !== viewerId) forget(viewer);
  if (next.period !== 'week' || next.back !== 0) return;
  city = next;
  refresh();
}

function forget(viewer: string) {
  viewerId = viewer;
  overview = null;
  city = null;
}

function refresh() {
  const bridge = widgetBridge();
  if (!bridge || !overview) return;
  const now = Date.now();
  const plan = planOf(overview, city, now);
  if (plan.set === drawn) {
    bridge.setWidget(JSON.stringify(plan.state));
    return;
  }
  if (plan.set === drawing) return;
  drawing = plan.set;
  const { sources, pieces } = artOf(plan.frames, plan.look);
  bridge
    .drawArt(plan.set, drawn ? [drawn] : [], sources, pieces)
    .then((ok) => {
      if (drawing !== plan.set) return;
      drawing = null;
      if (!ok) return;
      drawn = plan.set;
      // Opnieuw, met de klok van nu: tekenen duurde even.
      refresh();
    })
    .catch(() => {
      if (drawing === plan.set) drawing = null;
    });
}

// ── De tijdlijn ─────────────────────────────────────────────────────────────

function planOf(overview: AppStudyOverview, city: AppStudyCity | null, now: number) {
  const look: Look = { theme: themeToday(overview.theme), night: false };
  const session = overview.session;
  const builds = city?.builds ?? [];
  const base = plotsOf(builds.slice(-MAX_PLOTS));
  // De lijst staat in de volgorde van de percelen, en die kan je zelf wisselen.
  const last = newestBuild(builds);
  const closesAt = session?.closesAt ? Date.parse(session.closesAt) : now + DEFAULT_OPEN_MS;
  const elapsed = (time: number) => (time - overviewAt) / 1000;

  // Frame 0 is je stad zonder werf, de laatste is het lege eiland van volgende week.
  const frames: Frame[] = [
    {
      id: 'base',
      plots: base,
      site: last ? { building: last.building, progress: buildProgress(last), ruin: !last.completed } : { building: 'leeg', progress: 0 },
    },
  ];
  const marks = liveMarks(session, now);
  for (const mark of marks) {
    frames.push({
      id: `f${frames.length}`,
      plots: [...base, { key: 'live', building: mark.building, progress: mark.progress }],
      site: { building: mark.building, progress: mark.progress },
    });
  }
  const empty = frames.length;
  frames.push({ id: 'empty', plots: [], site: { building: 'leeg', progress: 0 } });

  const weekSeconds = overview.weekSeconds;
  const built = builds.filter((build) => build.completed).length;
  const stats = (week: number, count: number, streak: number) => [
    { label: t('Deze week', 'This week'), value: formatSpan(week) },
    { label: t('Gebouwen', 'Buildings'), value: String(count) },
    { label: t('Reeks', 'Streak'), value: t(`${streak} d`, `${streak} d`) },
  ];
  const caption = t(
    `${formatSpan(weekSeconds)} deze week, ${built} ${built === 1 ? 'gebouw' : 'gebouwen'}`,
    `${formatSpan(weekSeconds)} this week, ${built} ${built === 1 ? 'building' : 'buildings'}`,
  );
  const goalOf = (seconds: number) => Math.min(1, seconds / Math.max(60, overview.dailyGoalMinutes * 60));
  const idle = (from: number, hint: string): Phase => ({
    from: from / 1000,
    state: 'idle',
    frame: 0,
    title: last ? buildingName(last.building) : t('Samen blokken', 'Study together'),
    subtitle: caption,
    hint,
    caption,
    clock: null,
    bar: null,
    stats: stats(weekSeconds, built, overview.streak),
    goal: goalOf(overview.todaySeconds),
  });

  const weekEnd = city ? dayAfter(city.to) : null;
  const midnight = dayAfter(todayKey(new Date(now)));
  const events = new Set<number>([now, midnight]);
  if (weekEnd !== null && weekEnd > now) events.add(weekEnd);
  if (session) {
    events.add(closesAt);
    const live = liveBuild(session, elapsed(now));
    if (live && !session.paused) {
      for (const mark of marks) {
        const at = whenCounted(session, live, now, closesAt, mark.seconds);
        if (at !== null && at > now) events.add(at);
      }
      for (const [begin, end] of focusWindows(session, overviewAt, closesAt)) {
        if (begin > now) events.add(begin);
        if (end > now && end < closesAt) events.add(end);
      }
      const due = breakDueAt(session);
      if (due !== null && due > now && due < closesAt) events.add(due);
    }
  }

  const phases = [...events]
    .sort((a, b) => a - b)
    .slice(0, MAX_PHASES)
    .map((at): Phase => {
      if (weekEnd !== null && at >= weekEnd) {
        return {
          ...idle(at, t('Tik om te beginnen', 'Tap to start')),
          frame: empty,
          title: t('Nieuwe week', 'New week'),
          subtitle: t('Nieuwe week, nieuwe stad', 'New week, new city'),
          caption: t('Nieuwe week, nieuwe stad', 'New week, new city'),
          stats: stats(0, 0, overview.streak),
          goal: 0,
        };
      }
      const afterMidnight = at >= midnight;
      if (!session || at >= closesAt) {
        const phase = idle(at, session ? t('Kijk in de app', 'See the app') : t('Tik om te beginnen', 'Tap to start'));
        return afterMidnight ? { ...phase, goal: 0 } : phase;
      }
      // Net na de grens, zodat een afronding niet het vorige beeld kiest.
      const live = liveBuild(session, elapsed(at + 1000));
      const phase = sessionPhase(session, live, at, now, closesAt, marks);
      return { ...phase, caption, stats: stats(weekSeconds, built, overview.streak), goal: afterMidnight ? 0 : goalOf(overview.todaySeconds) };
    });

  const set = `s${hash(
    JSON.stringify([look.theme, frames.map((frame) => [frame.plots, frame.site]), (city?.landmarks ?? []).map((landmark) => [landmark.key, landmark.seconds, landmark.completed])]),
  )}`;
  const state: WidgetState = {
    v: 1,
    set,
    frames: frames.map((frame) => ({ city: `${frame.id}-city`, site: `${frame.id}-site` })),
    phases,
  };
  return { set, state, look, frames: frames.map((frame, index) => ({ ...frame, landmarks: index === empty ? [] : (city?.landmarks ?? []) })) };
}

type Mark = { seconds: number; building: string; progress: number };

/**
 * Elk beeld van het gebouw waaraan je werkt, met vanaf hoeveel netto seconden het te zien
 * is. Bij een timer de vier werven en het gebouw dat af is; bij een stopwatch eerst het
 * kleinste gebouw, en daarna telkens het grotere dat je haalt.
 */
function liveMarks(session: AppStudySession | null, now: number): Mark[] {
  const build = session?.build;
  if (!session || !build) return [];
  if (build.targetSeconds !== null) {
    const target = build.targetSeconds;
    return BUILDING_STEPS.map((step) => ({ seconds: step * target, building: build.building, progress: step }));
  }
  const first = STUDY_BUILDINGS[0];
  const marks: Mark[] = BUILDING_STEPS.map((step) => ({ seconds: step * first.minutes * 60, building: first.key, progress: step }));
  for (const minutes of new Set(STUDY_BUILDINGS.map((entry) => entry.minutes))) {
    if (minutes > first.minutes) marks.push({ seconds: minutes * 60, building: stopwatchBuilding(minutes * 60, build.id), progress: 1 });
  }
  const counted = liveBuild(session, (now - overviewAt) / 1000)?.seconds ?? 0;
  const from = Math.max(0, marks.findLastIndex((mark) => mark.seconds <= counted));
  return marks.slice(from, from + STOPWATCH_FRAMES);
}

/** Wanneer de klok op `goal` netto seconden staat, of `null` als dat niet meer voor het sluiten is. */
function whenCounted(session: AppStudySession, live: LiveBuild, now: number, closesAt: number, goal: number): number | null {
  if (session.paused) return null;
  const left = (goal - live.seconds) * 1000;
  if (left <= 0) return now;
  if (!autoCycle(session.build)) return now + left < closesAt ? now + left : null;
  let rest = left;
  for (const [begin, end] of focusWindows(session, overviewAt, closesAt)) {
    const from = Math.max(begin, now);
    if (end <= from) continue;
    if (end - from >= rest) return from + rest;
    rest -= end - from;
  }
  return null;
}

/** Wanneer je werkblok om is als je de pauze van een pomodoro zelf neemt, anders `null`. */
function breakDueAt(session: AppStudySession): number | null {
  const pomodoro = session.build?.pomodoro;
  return pomodoro?.manual ? overviewAt + (pomodoro.focusSeconds - pomodoro.position) * 1000 : null;
}

function sessionPhase(
  session: AppStudySession,
  live: LiveBuild | null,
  at: number,
  now: number,
  closesAt: number,
  marks: Mark[],
): Omit<Phase, 'caption' | 'stats' | 'goal'> {
  const subtitle = session.subject ?? '';
  const sec = (time: number) => time / 1000;
  if (!live) {
    // Een oudere server zonder gebouw: enkel de klok.
    const counted = session.seconds + (session.paused ? 0 : (at - overviewAt) / 1000);
    return {
      from: sec(at),
      state: session.paused ? 'paused' : 'running',
      frame: 0,
      title: t('Samen blokken', 'Study together'),
      subtitle,
      hint: session.paused ? t('Gepauzeerd', 'Paused') : t('aan het studeren', 'studying'),
      clock: session.paused ? { frozen: counted } : { start: sec(at - counted * 1000), end: sec(closesAt), down: false },
      bar: null,
    };
  }
  const frame = 1 + Math.max(0, marks.findLastIndex((mark) => mark.seconds <= live.seconds + 0.5));
  const build = session.build;
  const target = build?.targetSeconds ?? null;
  const common = { from: sec(at), frame, title: buildingName(live.building), subtitle };
  const pomodoro = live.pomodoro;
  // Wie zelf pauze neemt, heeft geen cyclus: zie `breakDueAt`.
  const cycle = autoCycle(build);

  if (session.paused) {
    return { ...common, state: 'paused', hint: t('Gepauzeerd', 'Paused'), clock: { frozen: live.seconds }, bar: { value: live.progress } };
  }
  if (pomodoro && cycle) {
    // Ook na het einde loopt de pomodoro door; de klok telt dan de ronde of de pauze af.
    const end = at + pomodoro.secondsLeft * 1000;
    const length = (pomodoro.resting ? cycle.restSeconds : cycle.focusSeconds) * 1000;
    const clock = { start: sec(at), end: sec(end), down: true };
    if (target !== null && live.finished) {
      return {
        ...common,
        state: 'done',
        hint: pomodoro.resting ? t('Af. Nu pauze.', 'Finished. Break time.') : t('Af. Deze ronde loopt nog.', 'Finished. This round is still on.'),
        clock,
        bar: { value: 1 },
      };
    }
    return {
      ...common,
      state: pomodoro.resting ? 'break' : 'running',
      hint: pomodoro.resting
        ? t(`Pauze na ronde ${pomodoro.round} van ${pomodoro.rounds}`, `Break after round ${pomodoro.round} of ${pomodoro.rounds}`)
        : t(`Ronde ${pomodoro.round} van ${pomodoro.rounds}`, `Round ${pomodoro.round} of ${pomodoro.rounds}`),
      clock,
      bar: { start: sec(end - length), end: sec(end) },
    };
  }
  if (target !== null && live.finished) {
    return {
      ...common,
      state: 'done',
      hint: t('Af. Je tijd telt verder.', 'Finished. Your time keeps counting.'),
      clock: { start: sec(at - live.seconds * 1000), end: sec(closesAt), down: false },
      bar: { value: 1 },
    };
  }
  const due = breakDueAt(session);
  if (due !== null && build?.pomodoro) {
    // Zoals Blokken zelf: aftellen tot je pauze, daarna optellen hoelang je langer doorwerkt (intake #56).
    return at < due
      ? {
          ...common,
          state: 'running',
          hint: t('tot je pauze', 'until your break'),
          clock: { start: sec(at), end: sec(due), down: true },
          bar: { start: sec(due - build.pomodoro.focusSeconds * 1000), end: sec(due) },
        }
      : {
          ...common,
          state: 'running',
          hint: t('langer dan je werkblok', 'past your work block'),
          clock: { start: sec(due), end: sec(closesAt), down: false },
          bar: { value: 1 },
        };
  }
  if (target !== null) {
    const done = whenCounted(session, liveBuild(session, (now - overviewAt) / 1000) ?? live, now, closesAt, target) ?? closesAt;
    return {
      ...common,
      state: 'running',
      hint: t('tot het af is', 'until it is finished'),
      clock: { start: sec(at), end: sec(done), down: true },
      bar: { start: sec(done - target * 1000), end: sec(done) },
    };
  }
  // Een stopwatch: optellen, en de balk loopt naar het volgende gebouw.
  const next = nextBuilding(live.seconds);
  const previous = STUDY_BUILDINGS.filter((entry) => entry.minutes * 60 <= live.seconds).pop();
  const from = previous ? previous.minutes * 60 : 0;
  return {
    ...common,
    state: 'running',
    hint: !next
      ? t('Je grootste gebouw', 'Your biggest building')
      : next.key === live.building
        ? t('aan het bouwen', 'building')
        : t(`op weg naar ${buildingName(next.key)}`, `on the way to ${buildingName(next.key)}`),
    clock: { start: sec(at - live.seconds * 1000), end: sec(closesAt), down: false },
    bar: next ? { start: sec(at - (live.seconds - from) * 1000), end: sec(at + (next.minutes * 60 - live.seconds) * 1000) } : { value: 1 },
  };
}

// ── De beelden ──────────────────────────────────────────────────────────────

type DrawFrame = Frame & { landmarks: AppStudyLandmark[] };

/**
 * Elk beeld als lagen op elkaar. Een tekening die in meer beelden staat (de bodem, een
 * gebouw), gaat één keer over de brug.
 */
function artOf(frames: DrawFrame[], day: Look) {
  const sources: Record<string, string> = {};
  const ids = new Map<string, string>();
  const source = (sprite: Sprite) => {
    const known = ids.get(sprite.uri);
    if (known) return known;
    const id = `p${ids.size}`;
    ids.set(sprite.uri, id);
    sources[id] = sprite.uri.slice(sprite.uri.indexOf(',') + 1);
    return id;
  };

  const layer = (sprite: Sprite, x: number, y: number) => ({ source: source(sprite), x: Math.floor(x), y: Math.floor(y), w: sprite.w, h: sprite.h });

  const pieces: ArtPiece[] = [];
  // Elke werf even hoog, zodat het gebouw niet verspringt wanneer het groeit.
  const siteHeight = Math.max(
    ...frames.flatMap(({ site }) => [siteSprite(site, day).h, hasCrane(site) ? craneSprite(day).h : 0]),
  );

  for (const night of [false, true]) {
    const look = { ...day, night };
    const suffix = night ? 'night' : 'day';
    for (const frame of frames) {
      // De stad, met een kraan achter de werf.
      const { ground, buildings, headroom } = islandLayout(frame.plots, frame.landmarks, look, 6);
      const crane = craneSprite(look);
      const live = buildings.find((building) => building.key === 'live');
      const withCrane = live && hasCrane(frame.site) ? live.top + live.sprite.h - crane.h : 0;
      const room = Math.max(headroom, -withCrane);
      const layers = [layer(ground, 0, room)];
      for (const building of [...buildings].sort((a, b) => a.order - b.order)) {
        if (building === live && hasCrane(frame.site)) layers.push(layer(crane, building.left, withCrane + room));
        layers.push(layer(building.sprite, building.left, building.top + room));
      }
      pieces.push({ name: `${frame.id}-city-${suffix}`, width: ground.w, height: ground.h + room, scale: 1, maxPixels: CITY_PIXELS, layers });

      // De werf alleen.
      const sprite = siteSprite(frame.site, look);
      const site = [layer(sprite, 0, siteHeight - sprite.h)];
      if (hasCrane(frame.site)) site.unshift(layer(crane, 0, siteHeight - crane.h));
      pieces.push({ name: `${frame.id}-site-${suffix}`, width: sprite.w, height: siteHeight, scale: SITE_SCALE, maxPixels: 0, layers: site });
    }
  }
  return { sources, pieces };
}

const hasCrane = (site: Frame['site']) => site.progress < 1 && !site.ruin && site.building !== 'leeg';
const siteSprite = (site: Frame['site'], look: Look) =>
  site.ruin ? ruinSprite(site.building, site.progress, look) : buildingSprite(site.building, site.progress, look);

// ── Hulp ────────────────────────────────────────────────────────────────────

/** Middernacht in Brussel na de dag `key` (`yyyy-mm-dd`), in milliseconden. */
function dayAfter(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  const utc = Date.UTC(year, month - 1, day + 1);
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', hour: 'numeric', hourCycle: 'h23' }).format(new Date(utc)));
  return utc - hour * 60 * 60 * 1000;
}

/** FNV-1a: kort en genoeg om te zien of de beelden veranderden. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value.toString(36);
}
