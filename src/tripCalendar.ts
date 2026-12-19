import { Alert, Platform } from 'react-native';

import { planningOperation } from './api/endpoints';
import { messageFor } from './api/useResource';
import { shortPlace, trainArrives, trainDeparts, type TripPlan } from './bus';
import { formatTime } from './format';
import { t } from './i18n';
import { writeCache } from './storage';
import type { Train, Trip } from './trains';

type DeviceCalendarModule = typeof import('./deviceCalendar');

/**
 * "In agenda" (10 december 2026): wie ingelogd is, kiest tussen de weekplanning van VTK
 * (Kalender › Planning, als eigen item) en de agenda van de telefoon. Zonder login is er
 * enkel de telefoon.
 */
export function chooseTripCalendar(train: Train, plan: TripPlan | null, trip: Trip | null, locale: 'nl' | 'en', signedIn: boolean) {
  if (!signedIn) {
    void addTripToCalendar(train, plan, trip, locale);
    return;
  }
  Alert.alert(t('Waar zetten?', 'Add where?'), t('Kies waar deze rit komt te staan.', 'Choose where this journey goes.'), [
    { text: t('VTK-planning', 'VTK planning'), onPress: () => void addTripToPlanning(train, plan, trip, locale) },
    { text: Platform.OS === 'web' ? t('Agendabestand (.ics)', 'Calendar file (.ics)') : t('Agenda van je gsm', 'Phone calendar'), onPress: () => void addTripToCalendar(train, plan, trip, locale) },
    { text: t('Annuleer', 'Cancel'), style: 'cancel' },
  ]);
}

const brusselsParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Een moment als dag en uur in Brussel, zoals de planning ze bewaart. */
function inBrussels(ms: number): { date: string; time: string } {
  const parts = brusselsParts.formatToParts(new Date(ms));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

/**
 * De rit als eigen item in je weekplanning, met dezelfde notitie als in de agenda. Een item
 * staat op één dag: loopt de rit over middernacht, dan eindigt het om 24:00.
 */
export async function addTripToPlanning(train: Train, plan: TripPlan | null, trip: Trip | null, locale: 'nl' | 'en'): Promise<void> {
  const event = tripEvent(train, plan, trip, locale);
  const start = inBrussels(Date.parse(event.start));
  const end = inBrussels(Date.parse(event.end));
  const endTime = end.date !== start.date ? '24:00' : end.time > start.time ? end.time : null;
  if (!endTime) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), t('Deze rit heeft geen duur.', 'This journey has no duration.'));
    return;
  }
  try {
    const next = await planningOperation(locale, {
      op: 'addPersonal',
      item: {
        title: event.title.slice(0, 200),
        location: event.location ? event.location.slice(0, 200) : null,
        note: event.notes.slice(0, 2000),
        date: start.date,
        allDay: false,
        start: start.time,
        end: endTime,
      },
    });
    // Dezelfde sleutel als `usePlanning`, zodat Kalender de rit meteen toont.
    writeCache(`planning:${locale}`, next);
    Alert.alert(t('In je planning', 'In your planning'), t('De rit staat in Kalender › Planning.', 'The journey is in Calendar › Planning.'));
  } catch (error) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
  }
}

/**
 * Een treinrit, met de bus ervoor en erna, in de agenda van je telefoon (december 2026).
 * Van wanneer je weg moet tot wanneer je aankomt, met elke stap in de notitie en een
 * herinnering een kwartier vooraf.
 *
 * `deviceCalendar.ts` haalt `expo-calendar` binnen, een native module. Het reisblad hangt
 * aan de treinkaart op Home, en wat bij de start geladen wordt, mag geen native module
 * laden (zie `AGENTS.md`); daarom pas hier, bij de tik.
 */
export async function addTripToCalendar(train: Train, plan: TripPlan | null, trip: Trip | null, locale: 'nl' | 'en'): Promise<void> {
  let module: DeviceCalendarModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('./deviceCalendar') as DeviceCalendarModule;
  } catch {
    Alert.alert(t('Dat lukte niet', 'That did not work'), t('Deze versie van de app kan niet aan je agenda.', 'This version of the app cannot access your calendar.'));
    return;
  }
  const event = tripEvent(train, plan, trip, locale);
  const result = await module.addEventToDeviceCalendar({ ...event, allDay: false, alarmMinutes: 15 });
  if (result.ok) {
    Alert.alert(t('In je agenda', 'In your calendar'), t(`De rit staat in ${result.calendarTitle}.`, `The trip is in ${result.calendarTitle}.`));
  } else {
    Alert.alert(t('Dat lukte niet', 'That did not work'), module.addResultMessage(result));
  }
}

/** De afspraak zelf: titel, van wanneer tot wanneer, waar je opstapt, en de stappen. */
export function tripEvent(train: Train, plan: TripPlan | null, trip: Trip | null, locale: 'nl' | 'en') {
  const clock = (ms: number) => formatTime(new Date(ms).toISOString(), locale);
  const firstLeg = train.legs[0];
  const lastLeg = train.legs[train.legs.length - 1];
  const bus = plan?.first?.chosen ?? null;
  const busBack = plan?.last?.chosen ?? null;
  const goal = plan?.last && !plan.last.skipped ? shortPlace(plan.last.spec.place) : (lastLeg?.to.station ?? trip?.to.name ?? '');
  const start = plan ? plan.leaveAt : trainDeparts(train);
  const end = plan ? plan.endAt : trainArrives(train);

  const lines: string[] = [];
  if (bus) {
    if (bus.walk > 0) lines.push(t(`${clock(start)} Vertrekken, ${bus.walk} min stappen naar ${bus.from}`, `${clock(start)} Leave, ${bus.walk} min walk to ${bus.from}`));
    lines.push(t(`${clock(Date.parse(bus.departs))} Bus ${bus.line} aan ${bus.from}, richting ${bus.headsign}`, `${clock(Date.parse(bus.departs))} Bus ${bus.line} from ${bus.from}, towards ${bus.headsign}`));
    lines.push(t(`${clock(Date.parse(bus.arrives))} Uitstappen aan ${bus.to}`, `${clock(Date.parse(bus.arrives))} Get off at ${bus.to}`));
  }
  for (const leg of train.legs) {
    const platform = leg.from.platform ? t(`, spoor ${leg.from.platform}`, `, track ${leg.from.platform}`) : '';
    lines.push(t(`${clock(leg.from.time)} ${leg.name} in ${leg.from.station}${platform}, richting ${leg.direction}`, `${clock(leg.from.time)} ${leg.name} from ${leg.from.station}${platform}, towards ${leg.direction}`));
    lines.push(t(`${clock(leg.to.time)} Aankomst in ${leg.to.station}`, `${clock(leg.to.time)} Arrive in ${leg.to.station}`));
  }
  if (train.legs.length === 0) {
    const platform = train.platform ? t(`, spoor ${train.platform}`, `, track ${train.platform}`) : '';
    lines.push(t(`${clock(train.departs)} Trein ${train.kind}${platform}`, `${clock(train.departs)} Train ${train.kind}${platform}`));
  }
  if (busBack) {
    lines.push(t(`${clock(Date.parse(busBack.departs))} Bus ${busBack.line} aan ${busBack.from}, richting ${busBack.headsign}`, `${clock(Date.parse(busBack.departs))} Bus ${busBack.line} from ${busBack.from}, towards ${busBack.headsign}`));
    lines.push(t(`${clock(Date.parse(busBack.arrives))} Uitstappen aan ${busBack.to}`, `${clock(Date.parse(busBack.arrives))} Get off at ${busBack.to}`));
  }
  lines.push(t(`${clock(end)} Aangekomen`, `${clock(end)} Arrived`));
  lines.push('', t('Vertragingen staan hier niet in; kijk in de app voor je vertrekt.', 'Delays are not included; check the app before you leave.'));

  const where = bus ? bus.from : firstLeg ? `${firstLeg.from.station}${firstLeg.from.platform ? t(`, spoor ${firstLeg.from.platform}`, `, track ${firstLeg.from.platform}`) : ''}` : null;
  return {
    title: t(`Reis naar ${goal}`, `Trip to ${goal}`),
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
    location: where,
    notes: lines.join('\n'),
  };
}
