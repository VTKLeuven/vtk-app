import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { AppStudyOverview, AppStudySession } from './api/contract';
import { syncAlarms } from './blokken/alarms';
import { buildingName } from './blokken/buildings';
import { countedSince, focusWindows, liveBuild } from './blokken/clock';
import { t } from './i18n';
import { clearPref, getPref, setPref } from './storage';
import { trackEvent } from './usage';

/**
 * De andere apps op slot zolang je blokt, en de widget met de teller.
 *
 * De native kant is de eigen module `modules/vtk-focus`. In Expo Go en in een
 * oudere build bestaat ze niet; dan is er geen slot en geen widget, en werkt
 * Blokken zoals voordien (`requireOptionalNativeModule`, zoals `src/wallet.ts`).
 * Op een iPhone zit het slot enkel in een build met `VTK_FAMILY_CONTROLS=1`.
 *
 * **Een slot gaat altijd vanzelf open.** Het krijgt `session.closesAt` mee, het
 * moment waarop de server de sessie sluit. Elk levensteken schuift dat op.
 *
 * **Bij een pomodoro gaat het slot eraf in de pauze en vanzelf weer aan**, ook met de
 * app dicht. Daarvoor krijgt de native kant `windows` mee: `[begin, einde, begin,
 * einde, ...]` van de rondes in milliseconden. Leeg betekent: de hele tijd op slot.
 * In zo'n pauze is het slot niet weggevallen, en `lockState` zegt dan `locked`.
 *
 * **Enkel het toestel dat het slot zette, zegt er iets over.** Open je de app ook
 * op een tweede toestel, dan zwijgt dat (`lockReport` geeft `{}`); anders zou het
 * de sessie van het eerste als "zonder slot" melden. Zie `docs/blokken-slot.md`.
 */

type TimerState = 'idle' | 'running' | 'paused';

type VtkFocusModule = {
  canLock(): boolean;
  setLabels(labels: Record<string, string>): void;
  /**
   * De teller voor de widget en het vergrendelscherm. `target` is tot waar er afgeteld wordt:
   * het einde van het gebouw, of je pauze als je die zelf neemt (seconden, 0 = optellen).
   */
  setTimer(state: TimerState, seconds: number, closesAt: number, title: string, target: number, windows: number[]): void;
  /**
   * De beelden van de widgets (`src/blokken/widget.ts`): elk stuk wordt één PNG in de app
   * group, onder `art/<set>/`. Andere sets dan `set` en `keep` gaan weg. Ontbreekt in een
   * build van voor december 2026.
   */
  drawArt?(set: string, keep: string[], sources: Record<string, string>, pieces: ArtPiece[]): Promise<boolean>;
  /** Wat de widgets tonen, als JSON; leeg vergeet alles. Ontbreekt in een oudere build. */
  setWidget?(json: string): void;
  /** De widget met je lessen (`src/lessonsWidget.ts`), als JSON; leeg vergeet ze. Sinds december 2026. */
  setLessons?(json: string): void;
  // Alles hieronder bestaat enkel wanneer `canLock()` waar is.
  permissions(): Record<string, boolean>;
  /**
   * Op iOS sinds 21 december 2026 welke poging van het plan Schermtijd aannam (0 is de
   * gewone, zie `monitor` in `FocusLock.swift`); een oudere build en Android geven niets.
   */
  lock(until: number, windows: number[]): Promise<number | void>;
  extend(until: number, windows: number[]): void;
  unlock(): void;
  lockState(): { locked: boolean; lostAt: number };
  // Android
  openPermission(which: 'usage' | 'overlay'): void;
  listApps(): Promise<FocusApp[]>;
  getAllowed(): string[];
  setAllowed(ids: string[]): void;
  // iOS
  requestPermission(): Promise<boolean>;
  allowedCount(): number;
  pickAllowed(title: string, done: string): Promise<number>;
};

export type FocusApp = { id: string; label: string };
/**
 * Eén beeld voor de widgets: lagen op elkaar, in blokjes vanaf linksboven. Een tekening is
 * een PNG van vier pixels per blokje (`maak.py`); `scale` zegt hoeveel pixels per blokje het
 * beeld krijgt.
 */
export type ArtPiece = {
  name: string;
  width: number;
  height: number;
  scale: number;
  /** Groter dan zoveel pixels wordt het beeld verkleind; 0 = nooit. */
  maxPixels: number;
  layers: { source: string; x: number; y: number; w: number; h: number }[];
};
export type FocusPermission = 'screenTime' | 'usage' | 'overlay';

const native = requireOptionalNativeModule<VtkFocusModule>('VtkFocus');

/** Of deze build de andere apps op slot kan zetten. */
export const CAN_LOCK = native?.canLock() ?? false;

const OWNER_PREF = 'focus.owner';
const CHOICE_PREF = 'focus.choice';
const UNLOCKED_PREF = 'focus.unlockedAt';
const SYNCED_PREF = 'focus.syncedAt';
/** Eigenaar zolang het slot er al staat maar de server de sessie nog niet kent. */
const PENDING = 'pending';
/** Tot het eerste antwoord van de server: zolang telt een sessie zonder levensteken. */
const FIRST_LOCK_MS = 3 * 60 * 60 * 1000;

/**
 * Tot wanneer een gewone verversing van het slot afblijft. Tussen het zetten of
 * pauzeren van het slot en het antwoord van de server kan er nog een oudere stand
 * binnenkomen, en die zou het slot meteen weer kunnen omzetten.
 */
let holdUntil = 0;
/** Of deze run van de app het slot zelf gezet heeft en nog niet ontgrendeld. */
let lockActive = false;
/** Wanneer `native.unlock()` laatst aangeroepen werd (ms), tegen de asynchrone `clearAllSettings()` op iOS. */
let lastUnlockAt = 0;
/** Korte marge na `lockApps` (ms): op Android start `FocusService` asynchroon. */
let lockedUntilGrace = 0;

/** Of de app nu net bezig is met het slot aan- of uit te zetten. */
export function isFocusTransitioning(): boolean {
  return Date.now() < holdUntil;
}

/** Laat verversingen weer door zodra een pauze- of hervatstap afgerond is. */
export function releaseFocusHold(): void {
  holdUntil = 0;
}

function nativeUnlock(): void {
  if (!native || !CAN_LOCK) return;
  native.unlock();
  lockActive = false;
  lockedUntilGrace = 0;
  lastUnlockAt = Date.now();
}

/**
 * Ontgrendelt enkel wanneer het slot ook echt staat. Op iOS werkt `clearAllSettings()`
 * asynchroon door in `FamilyControlsAgent`; tijdens een pauze bij elk levensteken opnieuw
 * ontgrendelen kan een slot dat je vlak daarna bij hervatten zet weer wegvegen.
 */
function unlockIfLocked(): void {
  if (!native || !CAN_LOCK) return;
  if (!lockActive && !native.lockState().locked) return;
  nativeUnlock();
}

/** Wat er onder de klok van de teller staat; `showTimer` kiest. */
const TIMER_LABELS = {
  'widget.running': t('aan het studeren', 'studying'),
  'widget.target': t('tot je gebouw af is', 'until your building is finished'),
  'widget.stale': t('Kijk in de app', 'See the app'),
};
/** Wie de pauze van een pomodoro zelf neemt. `stale` staat er wanneer de klok op 0:00 bleef. */
const MANUAL_LABELS = {
  'widget.running': t('langer dan je werkblok', 'past your work block'),
  'widget.target': t('tot je pauze', 'until your break'),
  'widget.stale': t('Tijd voor een pauze. Je tijd telt door.', 'Time for a break. Your time keeps counting.'),
};

native?.setLabels({
  ...TIMER_LABELS,
  'widget.idle': t('Tik om te beginnen', 'Tap to start'),
  'widget.paused': t('Gepauzeerd', 'Paused'),
  'widget.break': t('Pauze', 'Break'),
  'widget.city': t('Mijn Leuven', 'My Leuven'),
  'widget.empty': t('Open Blokken in de app', 'Open Studying in the app'),
  'gallery.site': t('Je werf', 'Your building site'),
  'gallery.siteText': t('Het gebouw dat je nu bouwt, met de tijd tot het af is.', 'The building you are working on, with the time until it is finished.'),
  'gallery.city': t('Mijn Leuven', 'My Leuven'),
  'gallery.cityText': t('Je stad van deze week, die groeit terwijl je blokt.', 'Your city this week, growing while you study.'),
  'gallery.lessons': t('Je lessen', 'Your classes'),
  'gallery.lessonsText': t('Je volgende lessen, met het lokaal en hoelang nog.', 'Your next classes, with the room and how long until they start.'),
  'gallery.day': t('Je dag', 'Your day'),
  'gallery.dayText': t('Je lessen van vandaag als strook, met je gaten ertussen.', 'Today\'s classes as a strip, with the gaps in between.'),
  'lessons.empty': t('Geen lessen', 'No classes'),
  'lessons.emptyHint': t('Open je planning in de app.', 'Open your planning in the app.'),
  channel: t('Samen blokken', 'Study together'),
  notificationTitle: t('Je bent aan het blokken', 'You are studying'),
  notificationBody: t('Je andere apps staan op slot', 'Your other apps are locked'),
  notificationBreak: t('Pauze, je apps zijn open', 'Break, your apps are open'),
  shieldTitle: t('Je bent aan het blokken', 'You are studying'),
  shieldBody: t('Deze app staat op slot. Pauzeer of stop de teller in VTK.', 'This app is locked. Pause or stop the timer in VTK.'),
  shieldButton: t('Naar VTK', 'Open VTK'),
  shieldClose: t('Sluiten', 'Close'),
});

// ── Toestemming en toegelaten apps ──────────────────────────────────────────

/** Wat er nog ontbreekt voor het slot kan werken, in de volgorde waarin je het vraagt. */
export function missingPermissions(): FocusPermission[] {
  if (!native || !CAN_LOCK) return [];
  const granted = native.permissions();
  const needed: FocusPermission[] = Platform.OS === 'ios' ? ['screenTime'] : ['usage', 'overlay'];
  return needed.filter((item) => !granted[item]);
}

/** iOS vraagt het meteen; Android opent de instellingen en je komt zelf terug. */
export async function askPermission(which: FocusPermission): Promise<void> {
  if (!native) return;
  if (which === 'screenTime') await native.requestPermission();
  else native.openPermission(which);
}

export function listApps(): Promise<FocusApp[]> {
  return native?.listApps() ?? Promise.resolve([]);
}

export function getAllowed(): string[] {
  return native?.getAllowed() ?? [];
}

export function setAllowed(ids: string[]): void {
  native?.setAllowed(ids);
}

export function allowedCount(): number {
  if (!native || !CAN_LOCK) return 0;
  return Platform.OS === 'ios' ? native.allowedCount() : native.getAllowed().length;
}

/** Het venster van Apple. De app krijgt enkel te horen hoeveel apps je koos. */
export function pickAllowedOnIos(): Promise<number> {
  return native?.pickAllowed(t('Toegelaten apps', 'Allowed apps'), t('Bewaren', 'Save')) ?? Promise.resolve(0);
}

const LABELS_PREF = 'focus.allowedLabels';

function savedLabels(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(getPref(LABELS_PREF) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** De namen van de apps die je toeliet, zodat ze niet telkens opnieuw opgezocht moeten worden. */
export function rememberAppLabels(apps: FocusApp[]): void {
  const labels = savedLabels();
  for (const app of apps) labels[app.id] = app.label;
  setPref(LABELS_PREF, JSON.stringify(labels));
}

/**
 * Welke apps open blijven met het slot erop, voor je groepsgenoten (december 2026). Op
 * Android de namen, op een iPhone enkel hoeveel: Apple geeft de app geen namen.
 */
export async function allowedAppsReport(): Promise<{ allowedApps?: string[]; allowedAppCount?: number }> {
  if (!native || !CAN_LOCK) return {};
  if (Platform.OS === 'ios') return { allowedAppCount: native.allowedCount() };
  const ids = native.getAllowed();
  let labels = savedLabels();
  if (ids.some((id) => !labels[id])) {
    rememberAppLabels(await listApps().catch(() => []));
    labels = savedLabels();
  }
  const names = ids.map((id) => labels[id]).filter((label): label is string => Boolean(label));
  return { allowedApps: names.slice(0, 40), allowedAppCount: ids.length };
}

/** Wat je koos bij het beginnen: met slot, zonder, of nog niets. */
export type FocusChoice = 'on' | 'off' | null;

export function focusChoice(): FocusChoice {
  const value = getPref(CHOICE_PREF);
  return value === 'on' || value === 'off' ? value : null;
}

export function setFocusChoice(choice: 'on' | 'off'): void {
  setPref(CHOICE_PREF, choice);
}

// ── Het slot ────────────────────────────────────────────────────────────────

/**
 * Zet het slot. Geeft `false` wanneer het niet lukte; de sessie loopt dan zonder.
 * `windowsUntil` geeft de rondes van een pomodoro tot dat moment.
 */
export async function lockApps(
  until?: string | null,
  windowsUntil?: (until: number) => [number, number][],
): Promise<boolean> {
  lastLockError = null;
  if (!native || !CAN_LOCK) return false;
  if (missingPermissions().length > 0) {
    lastLockError = 'toestemming';
    return false;
  }
  holdUntil = Date.now() + 30_000;
  if (getPref(OWNER_PREF) === null) setPref(OWNER_PREF, PENDING);
  // Op iOS werkt `clearAllSettings()` asynchroon door in `FamilyControlsAgent`: vlak na
  // ontgrendelen wachten we even zodat dat wissen het nieuwe slot niet overschrijft.
  if (Platform.OS === 'ios') {
    const wait = 400 - (Date.now() - lastUnlockAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  }
  const attempt = async () => {
    const end = until ? new Date(until).getTime() : Date.now() + FIRST_LOCK_MS;
    const planned = await native.lock(end, (windowsUntil?.(end) ?? []).flat());
    // Lukte het pas met een andere vorm van het plan (`invalidDateComponents`), dan willen we
    // weten welke: zo zien we of het vermoeden over middernacht of de kalender klopt.
    if (typeof planned === 'number' && planned > 0) trackEvent(`slot:poging-${planned}`);
  };
  try {
    try {
      await attempt();
    } catch (error) {
      // Feedback 34 (16 december 2026): op een iPhone met Schermtijd aan lukte het slot
      // niet. Soms kent Schermtijd de toestemming nog niet in deze run van de app; ze
      // opnieuw vragen toont geen venster wanneer ze er al is. Dan één keer opnieuw.
      if (Platform.OS !== 'ios') throw error;
      await native.requestPermission().catch(() => false);
      await attempt();
    }
    lockActive = true;
    lockedUntilGrace = Date.now() + 2_500;
    clearPref(UNLOCKED_PREF);
    return true;
  } catch (error) {
    holdUntil = 0;
    if (getPref(OWNER_PREF) === PENDING) clearPref(OWNER_PREF);
    lastLockError = lockErrorCode(error);
    // Zonder crashrapporten is dit de enige weg om te zien waarom: de gebruiksteller.
    trackEvent(`slot:${lastLockError}`.slice(0, 40));
    return false;
  }
}

/** Waarom het laatste slot niet aan kon, als korte code; `null` als het lukte. */
let lastLockError: string | null = null;

export function lockError(): string | null {
  return lastLockError;
}

/**
 * Een korte code uit de fout van de module, enkel `[a-z0-9-]`: de server weigert een
 * gebeurtenis met iets anders, en dan het hele rapport. Een build van na december 2026
 * zegt welke fout Schermtijd gaf (`SCHEDULE:excessiveActivities`); een oudere geeft de
 * tekst van iOS, met een nummer.
 */
function lockErrorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('PERMISSION')) return 'toestemming';
  const named = /SCHEDULE:(\w+)/.exec(message);
  if (named) return named[1].toLowerCase().slice(0, 30);
  const numbered = /(\w+)\s+error\s+(-?\d+)/i.exec(message);
  const code = numbered ? `${numbered[1]}-${numbered[2]}` : 'onbekend';
  return code.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'onbekend';
}

/**
 * Haalt het slot er voor een pauze meteen af (ook zonder netwerk), zonder het eigendom of
 * het verliesmoment te wissen. Houdt tussentijdse levenstekens tegen tot de pauze klaar is.
 */
export function pauseApps(): void {
  if (!native || !CAN_LOCK) return;
  holdUntil = Date.now() + 30_000;
  unlockIfLocked();
}

/**
 * Haalt het slot eraf, ook zonder netwerk: stoppen moet altijd kunnen. Het moment
 * blijft bewaard, zodat het volgende levensteken zegt tot wanneer het er stond.
 */
export function unlockApps(): void {
  if (!native || !CAN_LOCK) return;
  holdUntil = 0;
  nativeUnlock();
  if (getPref(OWNER_PREF) === PENDING) clearPref(OWNER_PREF);
  else setPref(UNLOCKED_PREF, String(Date.now()));
}

/**
 * Wie het slot heeft, hangt aan het gebouw en niet aan de sessie (16 december 2026,
 * feedback 33). De server knipt een sessie in twee wanneer je van vak wisselt of
 * achteraf een vak geeft, en het nieuwe stuk heeft een ander id. Hing het slot aan dat
 * id, dan dacht dit toestel na de knip dat het niet meer de eigenaar was: het haalde
 * het slot eraf en zette het bij hervatten niet terug, terwijl de app "op slot" bleef
 * tonen. Het gebouw blijft over een knip hetzelfde.
 */
function ownerKey(session: AppStudySession): string {
  return session.build?.id ?? session.id;
}

export function ownsLock(session: AppStudySession | null): boolean {
  if (session === null) return false;
  const owner = getPref(OWNER_PREF);
  // `session.id`: wat een vorige versie bewaarde, voor een sessie die nog loopt.
  return owner === ownerKey(session) || owner === session.id;
}

/**
 * Of het slot op dit toestel ook echt actief is, en niet enkel eigendom op papier.
 * Net na `lockApps` krijgt Android even marge omdat `FocusService` asynchroon start.
 */
export function isLockedHere(session: AppStudySession | null): boolean {
  if (!native || !CAN_LOCK || !session || !session.locked || !ownsLock(session)) return false;
  if (Date.now() < lockedUntilGrace) return true;
  return native.lockState().locked || relockOnIos(session);
}

/**
 * Intake #54 (21 december 2026): op een iPhone viel het scherm van Schermtijd soms weg vlak
 * na hervatten, terwijl het slot er hoorde. Een build van daarna zet het zelf terug
 * (`isLocked` in `FocusLock.swift`); voor een oudere build doet de app dat hier. Enkel voor
 * een slot dat deze run van de app zelf zette en niet ontgrendelde (`lockActive`), van een
 * sessie die loopt. Lukt het niet (de toestemming is weg), dan meldt het volgende levensteken
 * het slot als weggevallen, zoals voordien. Geeft `true` wanneer het slot terug gezet wordt.
 */
function relockOnIos(session: AppStudySession): boolean {
  if (Platform.OS !== 'ios' || !native || !lockActive || session.paused || session.awaySince) return false;
  if (Date.now() < holdUntil) return false;
  const closesAt = session.closesAt ? new Date(session.closesAt).getTime() : 0;
  if (closesAt <= Date.now() + 60_000) return false;
  lockedUntilGrace = Date.now() + 2_500;
  native.lock(closesAt, focusWindows(session, Date.now(), closesAt).flat()).catch(() => {
    lockActive = false;
    lockedUntilGrace = 0;
  });
  trackEvent('slot:hersteld');
  return true;
}

/**
 * Wat dit toestel bij een levensteken over het slot meldt. Viel het weg zonder dat
 * we weten wanneer, dan sturen we een heel oud moment; de server knipt dan op het
 * laatste levensteken, toen het er zeker nog stond.
 */
export function lockReport(session: AppStudySession | null): { locked?: boolean; lockLostAt?: string } {
  if (!native || !session || session.paused || !session.locked || !ownsLock(session)) return {};
  if (Date.now() < holdUntil) return {};
  if (Date.now() < lockedUntilGrace) return { locked: true };
  const state = native.lockState();
  if (state.locked || relockOnIos(session)) return { locked: true };
  const lostAt = state.lostAt || Number(getPref(UNLOCKED_PREF) ?? 0);
  return { locked: false, lockLostAt: new Date(lostAt).toISOString() };
}

/**
 * Na elk antwoord van de server: het slot en de widget gelijk met de sessie.
 * `claim` zet dit toestel als eigenaar van het slot van deze sessie.
 * `local`: de stand bevat nog lokale offline stappen (`withPending`), dus haar klok
 * komt van het toestel en mag `SYNCED_PREF` (servertijd) niet opschuiven.
 *
 * Een stand die niet nieuwer is dan de vorige (de leescache, een traag antwoord)
 * doet niets; die zou een slot van daarna openen.
 */
export function syncFocus(overview: AppStudyOverview, claim = false, local = false): void {
  if (claim) holdUntil = 0;
  else if (Date.now() < holdUntil) return;
  if (!local) {
    const at = new Date(overview.now).getTime();
    const prev = Number(getPref(SYNCED_PREF) ?? 0);
    if (!claim && at <= prev) return;
    if (at > prev) setPref(SYNCED_PREF, String(at));
  }

  const session = overview.session;
  const closesAt = session?.closesAt ? new Date(session.closesAt).getTime() : Date.now() + FIRST_LOCK_MS;
  // De meldingen bij het einde van een timer of een ronde werken ook zonder de module.
  syncAlarms(session, closesAt);
  if (!native) return;
  const windows = session ? focusWindows(session, Date.now(), closesAt).flat() : [];

  if (CAN_LOCK) {
    if (session?.locked && (claim || ownsLock(session)) && getPref(OWNER_PREF) !== ownerKey(session)) {
      setPref(OWNER_PREF, ownerKey(session));
    }
    if (!session?.locked || !ownsLock(session)) {
      // Gestopt, gesloten door de server, of verdergezet zonder slot.
      if (getPref(OWNER_PREF) !== null) {
        clearPref(OWNER_PREF);
        nativeUnlock();
      }
    } else if (session.paused || session.awaySince) {
      // Ook wie op de vraag "Vergeten je timer af te zetten?" moet antwoorden: het slot ging al open.
      unlockIfLocked();
    } else {
      native.extend(closesAt, windows);
    }
  }

  lastTimer = { session, at: Date.now(), closesAt, windows };
  showTimer();
}

/** Wat de server laatst over de teller zei, om het vergrendelscherm later opnieuw te tekenen. */
let lastTimer: { session: AppStudySession | null; at: number; closesAt: number; windows: number[] } | null = null;
let breakTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * De teller op het vergrendelscherm en in de melding, op de stand van nu.
 *
 * Neem je de pauze van een pomodoro zelf (`manual`), dan telt ze zoals Blokken af tot je
 * pauze en daarna op hoelang je al langer doorwerkt (intake #56, 22 december 2026; tot dan
 * telde ze af tot het hele gebouw af was, "4:29:.." in plaats van "30:00"). Een Live Activity
 * blijft met de app dicht op 0:00 staan, dus dan zegt de tekst dat het tijd is voor een
 * pauze; `breakTimer` zet ze goed zodra de app weer draait, ook zonder netwerk.
 */
function showTimer(): void {
  if (breakTimer) clearTimeout(breakTimer);
  breakTimer = null;
  if (!native || !lastTimer) return;
  const { session, at, closesAt, windows } = lastTimer;
  if (!session) {
    native.setTimer('idle', 0, 0, '', 0, []);
    return;
  }
  // Wacht de sessie op een antwoord (`awaySince`), dan telt de teller niet: als een pauze.
  const paused = session.paused || Boolean(session.awaySince);
  const elapsed = paused ? 0 : Math.max(0, (Date.now() - at) / 1000);
  const build = session.build;
  const live = liveBuild(session, elapsed);
  let seconds = live?.seconds ?? session.seconds + countedSince(session, elapsed);
  let target = build?.targetSeconds ?? 0;
  let labels = TIMER_LABELS;
  if (!paused && live?.pomodoro?.manual && !live.finished) {
    const { secondsLeft, over } = live.pomodoro;
    labels = MANUAL_LABELS;
    if (secondsLeft > 0) {
      target = seconds + secondsLeft;
      breakTimer = setTimeout(showTimer, secondsLeft * 1000 + 500);
    } else {
      seconds = over;
      target = 0;
    }
  }
  native.setLabels(labels);
  // Bij een stopwatch ligt het gebouw nog niet vast.
  const title = session.subject ?? (build?.targetSeconds ? buildingName(build.building) : '');
  native.setTimer(paused ? 'paused' : 'running', seconds, closesAt, title, target, windows);
}

/**
 * De weg naar de widgets, voor `src/blokken/widget.ts`. `null` in Expo Go en in een build
 * zonder widgets van de stad; dan blijft de widget wat hij was.
 */
export function widgetBridge() {
  const { drawArt, setWidget } = native ?? {};
  if (!native || typeof drawArt !== 'function' || typeof setWidget !== 'function') return null;
  return {
    drawArt: (set: string, keep: string[], sources: Record<string, string>, pieces: ArtPiece[]) =>
      drawArt.call(native, set, keep, sources, pieces),
    setWidget: (json: string) => {
      setWidget.call(native, json);
      // De teller op het vergrendelscherm neemt het beeld van de werf mee.
      showTimer();
    },
  };
}

/** De weg naar de widget met je lessen. `null` in Expo Go en in een build van voor die widget. */
export function lessonsWidgetBridge() {
  const setLessons = native?.setLessons;
  if (!native || typeof setLessons !== 'function') return null;
  return { setLessons: (json: string) => setLessons.call(native, json) };
}

/** Bij uitloggen: niets blijft op slot en de widget vergeet de teller. */
export function resetFocus(): void {
  syncAlarms(null, 0);
  clearPref(SYNCED_PREF);
  lastUnlockAt = 0;
  if (!native) return;
  unlockApps();
  clearPref(OWNER_PREF);
  clearPref(UNLOCKED_PREF);
  lastTimer = null;
  showTimer();
  native.setTimer('idle', 0, 0, '', 0, []);
  if (typeof native.setWidget === 'function') native.setWidget('');
  if (typeof native.setLessons === 'function') native.setLessons('');
}
