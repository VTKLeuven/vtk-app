import * as Notifications from 'expo-notifications';

import type { AppStudySession } from '../api/contract';
import { t } from '../i18n';
import { buildingName } from './buildings';
import { focusWindows, liveBuild } from './clock';

/**
 * Een melding wanneer je gebouw af is (of wanneer de app te lang weg was en je teller wacht), bij het begin en het einde van de pauze
 * van een pomodoro (of, wie zelf pauze neemt, na elk werkblok en wanneer je pauze om is), en tijdens een pauze voor je werf
 * instort. Met geluid, ook wanneer de app openstaat (`src/push.ts`). Lokaal, dus ook zonder netwerk en in Expo Go.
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
/** Zo lang voor een pauze je werf doet instorten, vragen we om de app even te openen. */
const REMIND_MS = 15 * 60_000;
/** De server noemt een gebouw af wanneer er hoogstens zoveel seconden ontbreken. */
const MARGIN_SECONDS = 10;

let current: Alarm[] = [];
let queue: Promise<void> = Promise.resolve();

export function syncAlarms(session: AppStudySession | null, closesAt: number): void {
  // Wacht de sessie op de vraag of je je timer vergat, dan telt er niets: geen "Klaar" meer.
  const next = !session || session.awaySince ? [] : session.paused ? pausedAlarms(session, closesAt) : alarmsFor(session, closesAt);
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
 * Wanneer de server een gepauzeerde sessie sluit zonder dat de werf af is: ze is dan een
 * ruïne (17 december 2026). Tot dan zei niets het, en een lid vond pas bij het openen dat
 * zijn gebouw weg was.
 */
function collapsed(name: string, closesAt: number): Alarm {
  return {
    at: closesAt,
    title: t(`${name} is ingestort`, `${name} collapsed`),
    body: t(
      'Je pauze duurde drie uur, dus je teller stopte. Je tijd tot dan telt wel.',
      'Your break lasted three hours, so your timer stopped. Your time until then still counts.',
    ),
    slack: 5 * 60_000,
  };
}

/**
 * Wanneer de teller aan het maximum van een sessie komt (`maxSeconds`) en dus echt stopt (23
 * december 2026). Tot dan zei niets het, en een lid vroeg zich af waarom haar teller na een
 * hele dag vanzelf gestopt was. Bij een pomodoro tellen de pauzes niet mee, dus dan valt het later.
 */
function capped(session: AppStudySession): Alarm {
  const now = Date.now();
  const hours = Math.round(session.maxSeconds / 3600);
  let left = Math.max(0, session.maxSeconds - session.seconds) * 1000;
  let at = now + left;
  for (const [begin, end] of focusWindows(session, now, now + 2 * left)) {
    const from = Math.max(begin, now);
    if (end - from >= left) {
      at = from + left;
      break;
    }
    left -= end - from;
  }
  return {
    at,
    title: t(`Je teller stopt na ${hours} uur`, `Your timer stops after ${hours} hours`),
    body: t(
      `Eén keer telt hoogstens ${hours} uur, en die tijd is bewaard. Studeer je nog, begin dan opnieuw.`,
      `One session counts for at most ${hours} hours, and that time is saved. Still studying? Start a new one.`,
    ),
    slack: 5 * 60_000,
  };
}

/**
 * Wanneer een lopende teller niet meer vanzelf verder telt, omdat de app te lang wegbleef
 * (20 december 2026, intake #44). De server sluit hem dan niet meer: hij wacht tot je de
 * app opent en zegt of je doorstudeerde (`BlokVergeten`). De app openen voor dit moment
 * schuift `closesAt` op (`src/blokken/keepAlive.ts`), en dan plant `syncAlarms` dit later.
 * Komt het maximum van een sessie eerst, dan stopt de teller echt, en dat zegt `capped`.
 */
function stillThere(session: AppStudySession, closesAt: number): Alarm[] {
  const capAt = Date.now() + (session.maxSeconds - session.seconds) * 1000;
  if (closesAt >= capAt - 60_000) return [capped(session)];
  return [
    {
      at: closesAt,
      title: t('Studeer je nog?', 'Still studying?'),
      body: t(
        'Je opende de app al een tijd niet, dus je teller wacht. Open hem even: studeerde je door, dan telt al je tijd mee.',
        'You have not opened the app for a while, so your timer is waiting. Open it: if you kept studying, all your time still counts.',
      ),
      slack: 5 * 60_000,
    },
  ];
}

/**
 * Tijdens een pauze telt er niets, dus komt er ook geen "Klaar". Maar blijft de app drie uur
 * stil, dan sluit de server de sessie en stort een gebouw dat nog niet af was in. Een lid
 * verloor zo zijn werf zonder het te weten (december 2026); dit is het seintje vooraf.
 */
function pausedAlarms(session: AppStudySession, closesAt: number): Alarm[] {
  const build = session.build;
  const live = liveBuild(session, 0);
  // Wie zelf pauze neemt, hoort wanneer die pauze om is (intake #43). Hervatten doe je zelf.
  const pomodoro = build?.pomodoro;
  const over: Alarm[] =
    pomodoro?.manual && session.pausedAt
      ? [
          {
            at: new Date(session.pausedAt).getTime() + pomodoro.restSeconds * 1000,
            title: t('Je pauze is om', 'Your break is over'),
            body: t(
              `${Math.round(pomodoro.restSeconds / 60)} minuten pauze gehad. Hervat wanneer je klaar bent.`,
              `${Math.round(pomodoro.restSeconds / 60)} minutes of break. Resume when you are ready.`,
            ),
            slack: SLACK,
          },
        ]
      : [];
  if (!build?.targetSeconds || !live || live.finished) return over;
  const name = buildingName(build.building);
  return [
    ...over,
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
  const away = stillThere(session, closesAt);
  if (!build?.targetSeconds || !live) return away;
  const name = buildingName(build.building);
  const done = (at: number): Alarm => ({
    at,
    title: t(`Klaar: ${name}`, `Finished: ${name}`),
    body: t('Je tijd telt verder tot je stopt.', 'Your time keeps counting until you stop.'),
    slack: SLACK,
  });
  // Drie uur na het laatste teken van de app telt de server niet verder tot je antwoordt
  // (`stillThere`). Een "Klaar" na dat moment zou over een teller gaan die wacht.

  // Zelf pauze nemen (intake #43) telt zoals een timer, met een seintje na elk werkblok.
  const breakDue: Alarm[] = [];
  if (build.pomodoro?.manual && live.pomodoro && live.pomodoro.secondsLeft > 0) {
    const at = now + live.pomodoro.secondsLeft * 1000;
    const minutes = Math.round(build.pomodoro.focusSeconds / 60);
    if (at < closesAt) {
      breakDue.push({
        at,
        title: t('Tijd voor een pauze', 'Time for a break'),
        body: t(
          `${minutes} minuten gewerkt. Tik op pauze wanneer je wil; tot dan telt je tijd door.`,
          `${minutes} minutes of work. Tap pause whenever you like; until then your time keeps counting.`,
        ),
        slack: SLACK,
      });
    }
  }

  if (!build.pomodoro || build.pomodoro.manual) {
    if (live.finished) return [...away, ...breakDue].sort((a, b) => a.at - b.at);
    const end = now + (build.targetSeconds - live.seconds) * 1000;
    const alarms = end <= closesAt + MARGIN_SECONDS * 1000 ? [done(end), ...away] : away;
    // Valt het werkblok samen met het einde van het gebouw, dan is "Klaar" genoeg.
    return [...alarms, ...breakDue.filter((alarm) => Math.abs(alarm.at - end) > 60_000)].sort((a, b) => a.at - b.at);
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
  alarms.unshift(...away);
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
      // Met geluid (intake #43): op iOS is een lokale melding zonder `sound` stil.
      content: { title: alarm.title, body: alarm.body, sound: 'default', data: { path: '/studies?tab=blokken' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(alarm.at),
        channelId: 'default',
      },
    });
  }
}
