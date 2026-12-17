import * as Notifications from 'expo-notifications';

import type { AppStudySession } from '../api/contract';
import { t } from '../i18n';
import { buildingName } from './buildings';
import { focusWindows, liveBuild } from './clock';

/**
 * Een melding wanneer je gebouw af is (of wanneer je teller eerder dreigt te stoppen), bij het begin en het einde van de pauze
 * van een pomodoro, en tijdens een pauze voor je werf instort. Lokaal, dus ook zonder netwerk en in Expo Go.
 *
 * Er wordt hier geen toestemming gevraagd: dat doet `askPushOnce` op Home, of je zet
 * ze aan onder Meldingen. De tijden schuiven nauwelijks tussen twee levenstekens, en
 * dan blijft staan wat er al klaarstond.
 */

const ID = 'blok-';
/** iOS houdt er hoogstens 64 bij, en de bibmeldingen staan er ook tussen. */
const MAX = 14;

/** `slack`: zoveel milliseconden mag het uur schuiven zonder dat we opnieuw plannen. */
type Alarm = { at: number; title: string; body: string; slack: number };

const SLACK = 5_000;
/** Zo lang voor je teller vanzelf stopt, vragen we om de app even te openen. */
const REMIND_MS = 15 * 60_000;
/** De server noemt een gebouw af wanneer er hoogstens zoveel seconden ontbreken. */
const MARGIN_SECONDS = 10;

let current: Alarm[] = [];
let queue: Promise<void> = Promise.resolve();

export function syncAlarms(session: AppStudySession | null, closesAt: number): void {
  const next = !session ? [] : session.paused ? pausedAlarms(session, closesAt) : alarmsFor(session, closesAt);
  const same =
    next.length === current.length &&
    next.length > 0 &&
    next.every((alarm, index) => alarm.title === current[index].title && Math.abs(alarm.at - current[index].at) < alarm.slack);
  if (same) return;
  current = next;
  // Na elkaar, zodat een oudere stand nooit na een nieuwere klaar is.
  queue = queue.then(() => replace(next)).catch(() => undefined);
}

/**
 * Wanneer de server de sessie sluit zonder dat de werf af is: ze is dan een ruïne
 * (17 december 2026). Tot dan zei niets het, en een lid vond pas bij het openen dat zijn
 * gebouw weg was. De app openen schuift `closesAt` op (`src/blokken/keepAlive.ts`), en dan
 * plant `syncAlarms` deze opnieuw, later.
 */
function collapsed(name: string, closesAt: number): Alarm {
  return {
    at: closesAt,
    title: t(`${name} is ingestort`, `${name} collapsed`),
    body: t(
      'De app liet drie uur niets van zich horen, dus je teller stopte. Je tijd tot dan telt wel.',
      'The app was silent for three hours, so your timer stopped. Your time until then still counts.',
    ),
    slack: 5 * 60_000,
  };
}

/**
 * Tijdens een pauze telt er niets, dus komt er ook geen "Klaar". Maar blijft de app drie uur
 * stil, dan sluit de server de sessie en stort een gebouw dat nog niet af was in. Een lid
 * verloor zo zijn werf zonder het te weten (december 2026); dit is het seintje vooraf.
 */
function pausedAlarms(session: AppStudySession, closesAt: number): Alarm[] {
  const build = session.build;
  const live = liveBuild(session, 0);
  if (!build?.targetSeconds || !live || live.finished) return [];
  const name = buildingName(build.building);
  return [
    {
      at: closesAt - REMIND_MS,
      title: t('Je pauze duurt lang', 'Your break is running long'),
      body: t(
        `Open de app even, anders stort ${name} binnen een kwartier in.`,
        `Open the app for a moment, or ${name} collapses within fifteen minutes.`,
      ),
      slack: 5 * 60_000,
    },
    collapsed(name, closesAt),
  ];
}

function alarmsFor(session: AppStudySession, closesAt: number): Alarm[] {
  const now = Date.now();
  const build = session.build;
  const live = liveBuild(session, 0);
  if (!build?.targetSeconds || !live) return [];
  const name = buildingName(build.building);
  const done = (at: number): Alarm => ({
    at,
    title: t(`Klaar: ${name}`, `Finished: ${name}`),
    body: t('Je tijd telt verder tot je stopt.', 'Your time keeps counting until you stop.'),
    slack: SLACK,
  });
  // De server sluit een sessie drie uur na het laatste teken van de app. Een gebouw van
  // meer dan drie uur haalt dat niet, en "Klaar" zou dan over een gestopte teller gaan.
  // De app openen schuift de grens op, en dan plant `syncAlarms` alles opnieuw.
  const reminder: Alarm = {
    at: closesAt - REMIND_MS,
    title: t('Open de app even', 'Open the app for a moment'),
    body: t(
      `Anders stopt je teller binnen een kwartier, en is ${name} niet af.`,
      `Otherwise your timer stops within fifteen minutes, and ${name} stays unfinished.`,
    ),
    slack: 5 * 60_000,
  };

  if (!build.pomodoro) {
    if (live.finished) return [];
    const end = now + (build.targetSeconds - live.seconds) * 1000;
    return end <= closesAt + MARGIN_SECONDS * 1000 ? [done(end)] : [reminder, collapsed(name, closesAt)];
  }

  const rest = Math.round(build.pomodoro.restSeconds / 60);
  let left = build.targetSeconds - live.seconds;
  const alarms: Alarm[] = [];
  for (const [begin, end] of focusWindows(session, now, closesAt)) {
    if (begin > now) {
      alarms.push({
        at: begin,
        title: t('De pauze is voorbij', 'The break is over'),
        body: session.locked
          ? t('Je andere apps gaan weer op slot.', 'Your other apps are being locked again.')
          : t('Verder met de volgende ronde.', 'On to the next round.'),
        slack: SLACK,
      });
    }
    const seconds = (end - Math.max(begin, now)) / 1000;
    if (left > 0 && seconds >= left - 1) alarms.push(done(Math.max(begin, now) + left * 1000));
    else if (end < closesAt) {
      alarms.push({
        at: end,
        title: t(`Pauze, ${rest} minuten`, `Break, ${rest} minutes`),
        body: session.locked
          ? t('Je andere apps zijn even open.', 'Your other apps are open for now.')
          : t('De teller staat even stil.', 'The timer is on hold for now.'),
        slack: SLACK,
      });
    }
    left -= seconds;
  }
  // Vooraan, zodat `MAX` nooit net deze laat vallen.
  if (left > MARGIN_SECONDS) alarms.unshift(reminder, collapsed(name, closesAt));
  return alarms.slice(0, MAX);
}

async function replace(alarms: Alarm[]): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith(ID))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
  if (alarms.length === 0 || !(await Notifications.getPermissionsAsync()).granted) return;
  for (const [index, alarm] of alarms.entries()) {
    if (alarm.at <= Date.now() + 1_000) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID}${index}`,
      content: { title: alarm.title, body: alarm.body, data: { path: '/studies?tab=blokken' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(alarm.at),
        channelId: 'default',
      },
    });
  }
}
