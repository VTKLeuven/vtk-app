import { ApiError, NetworkError } from '../api/client';
import type { AppStudyOverview, AppStudySession, AppStudyStopResult } from '../api/contract';
import { stopStudySession, updateStudySession } from '../api/endpoints';
import { clearPref, getPref, setPref } from '../storage';
import { countedSince } from './clock';

/**
 * Pauzeren, hervatten en stoppen zonder netwerk (december 2026, uit de feedback: "als
 * je al je apps op slot doet en je hebt geen bereik, krijg je ze niet meer los").
 *
 * **Op het toestel gebeurt het meteen**: het slot gaat eraf of weer aan, de teller staat
 * stil of verdwijnt, de widget volgt. Lukt het doorsturen niet, dan gaat de stap in een
 * wachtrij op het toestel en vertrekt hij, in volgorde, zodra er weer netwerk is, met het
 * moment waarop hij echt gebeurde (`at`). De server legt dat moment tussen het laatste
 * levensteken en nu (`actionMoment` op de site), dus een stap die later aankomt, levert
 * nooit meer tijd op dan niets doen. Regel 1 blijft: wat de sessie waard is, rekent de
 * server. Een stap draagt ook zijn gebouw mee (`build`): begon je intussen ergens anders
 * aan een ander, dan laat de server dat staan.
 *
 * **Beginnen vraagt netwerk**: daar maakt de server het gebouw. Een pauze van een
 * pomodoro overslaan en het slot achteraf aanzetten ook; die sluiten je nergens op.
 *
 * Elke stap hoort bij één gebruiker. Een stap van iemand anders (een gedeelde telefoon)
 * vertrekt nooit.
 */

type UpdateInput = Parameters<typeof updateStudySession>[0];

export type StepAction = { kind: 'update'; input: Omit<UpdateInput, 'at' | 'build'> } | { kind: 'stop'; stopwatch: boolean };

export type PendingStep = StepAction & {
  userId: string;
  /** Het gebouw van de sessie, of de sessie zelf zonder gebouw (`sessionKey`). */
  key: string;
  /** Het gebouw, voor de server. */
  build?: string;
  /** Wanneer het op het toestel gebeurde, in milliseconden. */
  at: number;
};

/** Blijft gelijk wanneer de server de sessie knipt op het slot; het gebouw verandert dan niet. */
export function sessionKey(session: AppStudySession): string {
  return session.build?.id ?? session.id;
}

const KEY = 'blokken.wachtrij';

function read(): PendingStep[] {
  try {
    const parsed: unknown = JSON.parse(getPref(KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as PendingStep[]) : [];
  } catch {
    return [];
  }
}

function write(steps: PendingStep[]): void {
  if (steps.length === 0) clearPref(KEY);
  else setPref(KEY, JSON.stringify(steps));
}

/** Wat nog naar de server moet, van deze gebruiker. */
export function pendingSteps(userId: string): PendingStep[] {
  return read().filter((step) => step.userId === userId);
}

export function queueStep(step: PendingStep): void {
  write([...read(), step]);
}

/** Geen antwoord gekregen. */
export function isOffline(error: unknown): boolean {
  return error instanceof NetworkError || (error instanceof Error && error.name === 'NetworkError');
}

/**
 * Geen netwerk, een storing van de server, te veel aanvragen of een verlopen login: de stap blijft
 * bewaard. Ook bij een 403 zonder uitleg: zo antwoordt de inlogpagina van een wifi, niet vtk.be.
 */
export function shouldWait(error: unknown): boolean {
  if (isOffline(error)) return true;
  if (!(error instanceof ApiError)) return false;
  return error.status >= 500 || error.status === 429 || error.isUnauthenticated || (error.status === 403 && error.unexplained);
}

export type Flushed = {
  overview: AppStudyOverview | null;
  /** Een stop die aankwam, met wat hij opleverde. */
  stopped: { result: AppStudyStopResult; stopwatch: boolean } | null;
  /** Een stap uit de wachtrij die de server weigerde; die is weg. */
  refused: Error | null;
};

/**
 * Stuurt één stap. `late`: hij komt uit de wachtrij, en dan gaan het moment en het
 * gebouw mee. Meteen doorgestuurd telt de klok van de server, zoals altijd.
 */
export async function sendStep(step: PendingStep, late: boolean): Promise<Flushed> {
  const when = late ? { at: new Date(step.at).toISOString(), build: step.build } : {};
  if (step.kind === 'stop') {
    const result = await stopStudySession(when);
    return { overview: result.overview, stopped: { result, stopwatch: step.stopwatch }, refused: null };
  }
  return { overview: await updateStudySession({ ...step.input, ...when }), stopped: null, refused: null };
}

let running: Promise<Flushed> | null = null;

/**
 * Stuurt de wachtrij door, in volgorde. Gooit wanneer er nog altijd geen netwerk is;
 * wat al aankwam, is dan van de wachtrij af.
 */
export function flushPending(userId: string): Promise<Flushed> {
  running ??= (async () => {
    // Een stap van iemand anders vertrekt nooit; die valt hier weg.
    write(pendingSteps(userId));
    const flushed: Flushed = { overview: null, stopped: null, refused: null };
    for (let step = read()[0]; step; step = read()[0]) {
      try {
        const sent = await sendStep(step, true);
        flushed.overview = sent.overview;
        flushed.stopped = sent.stopped ?? flushed.stopped;
      } catch (error) {
        if (shouldWait(error)) throw error;
        flushed.refused = error instanceof Error ? error : new Error(String(error));
      }
      write(read().slice(1));
    }
    return flushed;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Een sessie zoals ze `seconds` seconden later staat, als ze loopt. */
function advance(session: AppStudySession, seconds: number): AppStudySession {
  if (session.paused || seconds <= 0) return session;
  const counted = countedSince(session, seconds);
  const build = session.build;
  const pomodoro = build?.pomodoro;
  return {
    ...session,
    seconds: session.seconds + counted,
    build: build && {
      ...build,
      seconds: build.seconds + counted,
      pomodoro: pomodoro ? {
        ...pomodoro,
        // Wie zelf pauze neemt, heeft geen cyclus: de ronde loopt door tot je pauzeert.
        position: pomodoro.manual
          ? pomodoro.position + seconds
          : (pomodoro.position + seconds) % (pomodoro.focusSeconds + pomodoro.restSeconds),
      } : null,
    },
  };
}

/**
 * Wat de server laatst zei, met de stappen die nog niet aankwamen erover. Zonder stappen
 * blijft het overzicht wat het was. Met stappen staat het op nu, zodat `syncFocus` het
 * slot en de widget meteen gelijkzet.
 */
export function withPending(overview: AppStudyOverview, userId: string): AppStudyOverview {
  let session = overview.session;
  let clock = new Date(overview.now).getTime();
  let changed = false;
  for (const step of pendingSteps(userId)) {
    if (!session || step.key !== sessionKey(session)) continue;
    changed = true;
    session = advance(session, (step.at - clock) / 1000);
    clock = Math.max(clock, step.at);
    if (step.kind === 'stop') {
      session = null;
      continue;
    }
    const { action, locked } = step.input;
    if (locked !== undefined) session = { ...session, locked };
    if (action === 'pause' && !session.paused) session = { ...session, paused: true, pausedAt: new Date(step.at).toISOString() };
    if (action === 'resume' && session.paused) {
      // Zoals de site: na een pauze die je zelf nam, begint een nieuwe ronde.
      const pomodoro = session.build?.pomodoro;
      const build = session.build && pomodoro?.manual ? { ...session.build, pomodoro: { ...pomodoro, position: 0 } } : session.build;
      session = { ...session, paused: false, pausedAt: null, build };
    }
  }
  if (!changed) return overview;
  const now = Math.max(clock, Date.now());
  if (session) session = advance(session, (now - clock) / 1000);
  return { ...overview, now: new Date(now).toISOString(), session };
}
