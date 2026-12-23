import { Alert, Platform } from 'react-native';

import { planningOperation } from './api/endpoints';
import { messageFor } from './api/useResource';
import { t } from './i18n';
import { writeCache } from './storage';

type DeviceCalendarModule = typeof import('./deviceCalendar');

/** Wat er in een agenda komt; `start` en `end` als ISO. */
export type CalendarEntry = {
  title: string;
  start: string;
  end: string;
  location: string | null;
  notes: string | null;
};

/**
 * "In agenda" voor een reis, een shift of een uur aan de piano: wie een planning heeft, kiest
 * tussen de weekplanning van VTK (Kalender › Planning, als eigen item) en de agenda van de
 * telefoon. Anders is er enkel de telefoon. Het blijft een kopie: verandert het origineel,
 * dan verhuist ze niet mee.
 */
export function chooseCalendar(entry: CalendarEntry, locale: 'nl' | 'en', planning: boolean, alarmMinutes?: number) {
  if (!planning) {
    void addToDevice(entry, alarmMinutes);
    return;
  }
  Alert.alert(t('Waar zetten?', 'Add where?'), entry.title, [
    { text: t('VTK-planning', 'VTK planning'), onPress: () => void addToPlanning(entry, locale) },
    { text: Platform.OS === 'web' ? t('Agendabestand (.ics)', 'Calendar file (.ics)') : t('Agenda van je gsm', 'Phone calendar'), onPress: () => void addToDevice(entry, alarmMinutes) },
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
 * Als eigen item in je weekplanning. Een item staat op één dag: loopt het over middernacht,
 * dan eindigt het om 24:00.
 */
async function addToPlanning(entry: CalendarEntry, locale: 'nl' | 'en'): Promise<void> {
  const start = inBrussels(Date.parse(entry.start));
  const end = inBrussels(Date.parse(entry.end));
  const endTime = end.date !== start.date ? '24:00' : end.time > start.time ? end.time : null;
  if (!endTime) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), t('Dit heeft geen duur.', 'This has no duration.'));
    return;
  }
  try {
    const next = await planningOperation(locale, {
      op: 'addPersonal',
      item: {
        title: entry.title.slice(0, 200),
        location: entry.location ? entry.location.slice(0, 200) : null,
        note: (entry.notes ?? '').slice(0, 2000),
        date: start.date,
        allDay: false,
        start: start.time,
        end: endTime,
      },
    });
    // Dezelfde sleutel als `usePlanning`, zodat Kalender het meteen toont.
    writeCache(`planning:${locale}`, next);
    Alert.alert(t('In je planning', 'In your planning'), t('Het staat in Kalender › Planning.', 'It is in Calendar › Planning.'));
  } catch (error) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
  }
}

/**
 * In de agenda van je telefoon.
 *
 * `deviceCalendar.ts` haalt `expo-calendar` binnen, een native module. Het reisblad hangt
 * aan de treinkaart op Home, en wat bij de start geladen wordt, mag geen native module
 * laden (zie `AGENTS.md`); daarom pas hier, bij de tik.
 */
export async function addToDevice(entry: CalendarEntry, alarmMinutes?: number): Promise<void> {
  let module: DeviceCalendarModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    module = require('./deviceCalendar') as DeviceCalendarModule;
  } catch {
    Alert.alert(t('Dat lukte niet', 'That did not work'), t('Deze versie van de app kan niet aan je agenda.', 'This version of the app cannot access your calendar.'));
    return;
  }
  const result = await module.addEventToDeviceCalendar({ ...entry, allDay: false, alarmMinutes });
  if (result.ok) {
    Alert.alert(t('In je agenda', 'In your calendar'), t(`Het staat in ${result.calendarTitle}.`, `It is in ${result.calendarTitle}.`));
  } else {
    Alert.alert(t('Dat lukte niet', 'That did not work'), module.addResultMessage(result));
  }
}
