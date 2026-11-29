import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import type { AppLibrary } from './api/contract';
import { IS_EN, t } from './i18n';
import { favoriteLibrary, favoriteZone, KURT_URL, kurtPlaceUrl, LIBRARY_ZONES, onLibraryPrefsChange } from './library';
import { getPref, setPref } from './storage';

/**
 * Twee meldingen voor de bib, allebei standaard uit (eind november 2026):
 *
 * - **Reserveren**: elke dag om 18:00. Dan zet KURT de plaatsen open voor over
 *   acht dagen (zondag 18:00 voor maandag van de week erna). Een tik opent KURT
 *   op je voorkeurslocatie: een bib en een zaal die je hier apart kiest, of
 *   anders je favoriete bib met haar zaal.
 * - **Inchecken**: 25 minuten na het uur waarop je reservatie meestal begint.
 *   Na 30 minuten zonder inchecken vervalt een reservatie in KURT.
 *
 * Het zijn **lokale meldingen**: je favoriete bib, zaal en uur staan op het
 * toestel, en de site hoeft ze niet te kennen. Ze werken dus ook zonder
 * pushtoken en in Expo Go. Er staan telkens twee weken klaar, per dag apart: zo
 * slaan we een dag over waarop de bib dicht is (als de uren gekend zijn), en elke
 * keer dat de app opent, worden ze opnieuw gepland.
 *
 * Een tik volgt geen URL uit de melding (zie `app/_layout.tsx`): de app berekent
 * het adres zelf uit `data.kind`.
 */

const RESERVE_KEY = 'bib-melding-reserveren';
const CHECKIN_KEY = 'bib-melding-inchecken';
const HOUR_KEY = 'bib-inchecken-uur';
const PLACE_KEY = 'bib-melding-plek';
const ID_PREFIX = 'bib-';

/** Om 18:00 komen de nieuwe plaatsen online. */
const RESERVE_AT = 18 * 60;
/** Zoveel dagen na vandaag kan je om 18:00 reserveren. */
const RESERVE_AHEAD = 8;
/** De melding om in te checken komt zoveel minuten na het begin; na 30 vervalt ze. */
const CHECKIN_AFTER = 25;
/** Zoveel dagen vooruit staan er meldingen klaar. iOS houdt er hoogstens 64 bij. */
const DAYS = 14;

export const DEFAULT_CHECKIN_HOUR = 9 * 60;
export const CHECKIN_MIN = 7 * 60;
export const CHECKIN_MAX = 22 * 60;

export type LibraryReminderKind = 'bib-reserveren' | 'bib-inchecken';

/** Waar de melding van 18:00 KURT opent: een bib, en een zaal als die er een heeft. */
export type ReminderPlace = { library: string; zone: number | null };

export type LibraryReminderSettings = {
  reserve: boolean;
  checkIn: boolean;
  /** Minuten na middernacht. */
  checkInAt: number;
  /**
   * Je voorkeurslocatie voor de melding, los van de bib op Home. Zolang je er
   * geen koos, is het je favoriete bib met haar zaal.
   */
  place: ReminderPlace;
};

const listeners = new Set<() => void>();
let snapshot: LibraryReminderSettings = readSettings();

function readPlace(): ReminderPlace {
  const [library, zoneText] = (getPref(PLACE_KEY) ?? '').split(':');
  if (library && library in LIBRARY_ZONES) {
    const zone = Number(zoneText);
    const known = LIBRARY_ZONES[library].some((item) => item.id === zone);
    return { library, zone: known ? zone : null };
  }
  const favorite = favoriteLibrary();
  return { library: favorite, zone: favoriteZone(favorite)?.id ?? null };
}

function readSettings(): LibraryReminderSettings {
  const hour = Number(getPref(HOUR_KEY));
  return {
    place: readPlace(),
    reserve: getPref(RESERVE_KEY) === '1',
    checkIn: getPref(CHECKIN_KEY) === '1',
    checkInAt: Number.isFinite(hour) && hour >= CHECKIN_MIN && hour <= CHECKIN_MAX ? hour : DEFAULT_CHECKIN_HOUR,
  };
}

export function useLibraryReminders(): LibraryReminderSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
}

/** Bewaart de keuze en plant de meldingen opnieuw. */
export function updateLibraryReminders(next: Partial<LibraryReminderSettings>): void {
  if (next.reserve !== undefined) setPref(RESERVE_KEY, next.reserve ? '1' : '0');
  if (next.checkIn !== undefined) setPref(CHECKIN_KEY, next.checkIn ? '1' : '0');
  if (next.checkInAt !== undefined) setPref(HOUR_KEY, String(next.checkInAt));
  if (next.place) setPref(PLACE_KEY, next.place.zone === null ? next.place.library : `${next.place.library}:${next.place.zone}`);
  snapshot = readSettings();
  listeners.forEach((listener) => listener());
  void syncLibraryReminders();
}

/**
 * Vraagt toestemming voor meldingen, zonder pushtoken. Op Android moet er een
 * kanaal zijn, hetzelfde als voor de pushberichten.
 */
export async function allowLibraryReminders(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  const granted = existing.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (granted && Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'VTK',
      // Zie `src/push.ts` voor waarom deze regel uit staat.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#FFD23F',
    });
  }
  return granted;
}

/** "11:00" */
export function clockOf(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** De bibs zoals de site ze laatst gaf, om de uren te kennen bij het plannen. */
let lastLibraries: AppLibrary[] | null = null;

/**
 * Zet de meldingen voor de komende twee weken klaar, en haalt de oude weg. Mag
 * vaak geroepen worden: elke dag heeft een vaste id, dus opnieuw plannen
 * vervangt in plaats van verdubbelt.
 */
export async function syncLibraryReminders(libraries?: AppLibrary[]): Promise<void> {
  if (libraries) lastLibraries = libraries;
  // Een andere favoriete bib kan de standaardplek wijzigen.
  snapshot = readSettings();
  const { place } = snapshot;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((item) => item.identifier.startsWith(ID_PREFIX))
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    );

    const settings = snapshot;
    if (!settings.reserve && !settings.checkIn) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;

    const library = lastLibraries?.find((item) => item.id === place.library) ?? null;
    const name = library?.shortName ?? place.library.toUpperCase();
    const zone = LIBRARY_ZONES[place.library]?.find((item) => item.id === place.zone) ?? null;
    const where = zone ? `${zone.name} (${name})` : name;
    const now = Date.now();
    const today = brusselsKey(new Date());

    for (let offset = 0; offset < DAYS; offset++) {
      const day = addDays(today, offset);

      if (settings.reserve) {
        const at = brusselsInstant(day, RESERVE_AT);
        const target = addDays(day, RESERVE_AHEAD);
        // Niet voor een dag waarop de bib dicht is; onbekend plannen we wel.
        if (at.getTime() > now && openOn(library, target) !== false) {
          const date = longDate(target);
          await schedule(`${ID_PREFIX}reserveren-${day}`, at, 'bib-reserveren', {
            title: t('Reserveer je bibplaats', 'Book your library seat'),
            body: t(
              `De plaatsen voor ${date} staan open in KURT. Tik om te reserveren in ${where}.`,
              `Seats for ${date} are open in KURT. Tap to book in ${where}.`,
            ),
          });
        }
      }

      if (settings.checkIn) {
        const at = brusselsInstant(day, settings.checkInAt + CHECKIN_AFTER);
        if (at.getTime() > now && openAt(library, day, settings.checkInAt) !== false) {
          const clock = clockOf(settings.checkInAt);
          await schedule(`${ID_PREFIX}inchecken-${day}`, at, 'bib-inchecken', {
            title: t('Inchecken in KURT', 'Check in on KURT'),
            body: t(
              `Vergeet je reservatie van ${clock} niet in te checken. Na een halfuur vervalt ze.`,
              `Don't forget to check in for your ${clock} booking. It expires after 30 minutes.`,
            ),
          });
        }
      }
    }
  } catch (error) {
    // Plannen mag Home nooit meenemen; de volgende start probeert opnieuw.
    console.warn('Bibmeldingen plannen mislukte', error);
  }
}

// Een andere favoriete bib of zaal: de standaardplek en de tekst wijzigen mee.
onLibraryPrefsChange(() => {
  snapshot = readSettings();
  listeners.forEach((listener) => listener());
  void syncLibraryReminders();
});

async function schedule(
  identifier: string,
  date: Date,
  kind: LibraryReminderKind,
  content: { title: string; body: string },
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { ...content, data: { kind } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      channelId: 'default',
    },
  });
}

/** Waar een tik op een bibmelding naartoe gaat, of `null` als het er geen is. */
export function libraryReminderTarget(kind: unknown): string | null {
  if (kind === 'bib-reserveren') {
    const { library, zone } = readPlace();
    return kurtPlaceUrl(library, zone);
  }
  // Inchecken gebeurt bij je reservaties in KURT, niet in een zaal.
  if (kind === 'bib-inchecken') return KURT_URL;
  return null;
}

/** `false` als de bib die dag zeker dicht is, `null` als we het niet weten. */
function openOn(library: AppLibrary | null, day: string): boolean | null {
  const entry = library?.days?.find((item) => item.date === day);
  if (!entry) return null;
  return entry.windows.length > 0;
}

/** `false` als de bib op dat uur zeker dicht is, `null` als we het niet weten. */
function openAt(library: AppLibrary | null, day: string, minutes: number): boolean | null {
  const entry = library?.days?.find((item) => item.date === day);
  if (!entry) return null;
  return entry.windows.some((window) => window.start <= minutes && (window.end ?? 1440) > minutes);
}

const KEY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function brusselsKey(date: Date): string {
  return KEY_FORMAT.format(date);
}

function addDays(key: string, days: number): string {
  const noon = new Date(`${key}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Hoeveel minuten Brussel voorloopt op UTC op dat moment. */
function brusselsOffset(instant: Date): number {
  const parts = Object.fromEntries(PARTS.formatToParts(instant).map((part) => [part.type, part.value]));
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return Math.round((wall - instant.getTime()) / 60_000);
}

/**
 * Een uur op een Brusselse dag als tijdstip, ook op een telefoon in een andere
 * tijdzone. Twee keer bijstellen vangt een zomertijdsprong op.
 */
function brusselsInstant(day: string, minutes: number): Date {
  const [year, month, date] = day.split('-').map(Number);
  const wall = Date.UTC(year, month - 1, date, Math.floor(minutes / 60), minutes % 60);
  let instant = new Date(wall - brusselsOffset(new Date(wall)) * 60_000);
  instant = new Date(wall - brusselsOffset(instant) * 60_000);
  return instant;
}

const LONG_DATE = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', {
  timeZone: 'Europe/Brussels',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** "maandag 7 december" */
function longDate(day: string): string {
  return LONG_DATE.format(new Date(`${day}T12:00:00Z`));
}
