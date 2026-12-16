import { CalendarDays, Clock, MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Switch, Text, View } from 'react-native';

import { t } from '../../i18n';
import {
  askCalendarAccess,
  calendarAccess,
  chosenCalendars,
  phoneCalendars,
  setChosenCalendars,
  type Access,
  type PhoneCalendar,
  type PhoneEvent,
} from '../../phoneAgenda';
import { shortDay } from '../../planning/grid';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Button } from '../ui';
import { MetaLine, Sheet } from './PlanningSheets';

/**
 * Welke agenda's van je toestel in de planning staan. De toestemming wordt pas hier
 * gevraagd, op een tik, en nooit vanzelf.
 */
export function PhoneCalendarsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [access, setAccess] = useState<Access | null>(null);
  const [calendars, setCalendars] = useState<PhoneCalendar[] | null>(null);
  const [chosen, setChosen] = useState<string[]>(chosenCalendars);

  const load = useCallback(async (next: Access) => {
    setAccess(next);
    if (next !== 'granted') return;
    setCalendars(await phoneCalendars().catch(() => []));
  }, []);

  // Bij elke keer openen: de keuze opnieuw lezen, en nakijken of de toestemming
  // intussen in de instellingen veranderde.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setChosen(chosenCalendars());
  }
  useEffect(() => {
    if (visible) void calendarAccess().then(load);
  }, [visible, load]);

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...chosen.filter((known) => known !== id), id] : chosen.filter((known) => known !== id);
    setChosen(next);
    setChosenCalendars(next);
  };

  const groups = new Map<string, PhoneCalendar[]>();
  for (const calendar of calendars ?? []) {
    const list = groups.get(calendar.source) ?? [];
    list.push(calendar);
    groups.set(calendar.source, list);
  }

  return (
    <Sheet visible={visible} title={t("Agenda's van je gsm", 'Calendars on your phone')} onClose={onClose}>
      <Text style={styles.text}>
        {t(
          'Zie je afspraken uit je eigen agenda tussen je lessen. Ze blijven op je gsm: niemand anders ziet ze.',
          'See events from your own calendar between your classes. They stay on your phone: nobody else sees them.',
        )}
      </Text>
      {access === 'ask' ? (
        <Button label={t('Toegang geven', 'Allow access')} onPress={() => void askCalendarAccess().then(load)} />
      ) : null}
      {access === 'denied' ? (
        <>
          <Text style={styles.hint}>
            {t('VTK mag nu niet aan je agenda. Zet dat aan in je instellingen.', "VTK can't access your calendar right now. Turn it on in your settings.")}
          </Text>
          <Button label={t('Naar instellingen', 'Open settings')} variant="ghost" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}
      {access === 'granted' && calendars?.length === 0 ? (
        <Text style={styles.hint}>{t('Geen agenda gevonden op je gsm.', 'No calendars found on your phone.')}</Text>
      ) : null}
      {[...groups].map(([source, list]) => (
        <View key={source || '-'} style={styles.group}>
          {source ? <Text style={styles.source}>{source}</Text> : null}
          {list.map((calendar) => {
            const on = chosen.includes(calendar.id);
            return (
              <View key={calendar.id} style={styles.row}>
                <View style={[styles.dot, { backgroundColor: calendar.color ?? COLORS.controlBorder }]} />
                <Text style={styles.label} numberOfLines={2}>
                  {calendar.title}
                </Text>
                <Switch
                  value={on}
                  onValueChange={(value) => toggle(calendar.id, value)}
                  trackColor={{ true: COLORS.ink, false: COLORS.line2 }}
                  accessibilityLabel={calendar.title}
                  style={styles.switch}
                />
              </View>
            );
          })}
        </View>
      ))}
    </Sheet>
  );
}

function whenOf(event: PhoneEvent): string {
  if (event.allDay) {
    return event.endDate > event.date
      ? t(`${shortDay(event.date)} tot ${shortDay(event.endDate)}`, `${shortDay(event.date)} to ${shortDay(event.endDate)}`)
      : `${shortDay(event.date)}, ${t('hele dag', 'all day')}`;
  }
  if (event.endDate > event.date) {
    return t(
      `${shortDay(event.date)} ${event.start} tot ${shortDay(event.endDate)} ${event.end}`,
      `${shortDay(event.date)} ${event.start} to ${shortDay(event.endDate)} ${event.end}`,
    );
  }
  return `${shortDay(event.date)}, ${event.start} - ${event.end}`;
}

/** De agenda-app van het toestel op die afspraak (iOS: op die dag). */
function openInCalendar(event: PhoneEvent) {
  const url =
    Platform.OS === 'ios'
      ? // `calshow:` telt seconden sinds 1 januari 2001.
        `calshow:${Math.round((Date.parse(`${event.date}T12:00:00Z`) - Date.UTC(2001, 0, 1)) / 1000)}`
      : `content://com.android.calendar/events/${event.id}`;
  void Linking.openURL(url).catch(() =>
    Alert.alert(t('Lukt niet', "Couldn't open it"), t('Open je agenda-app zelf.', 'Open your calendar app yourself.')),
  );
}

/** Een afspraak van je toestel: enkel lezen, aanpassen doe je in je agenda-app. */
export function PhoneEventSheet({ event, onClose }: { event: PhoneEvent | null; onClose: () => void }) {
  // Het blad blijft tijdens het wegschuiven de laatste afspraak tonen.
  const [shown, setShown] = useState(event);
  if (event && event !== shown) setShown(event);
  return (
    <Sheet visible={event !== null} title={shown?.title || t('Afspraak', 'Event')} onClose={onClose}>
      {shown ? (
        <>
          <View style={styles.meta}>
            <MetaLine icon={Clock} text={whenOf(shown)} />
            <MetaLine icon={MapPin} text={shown.location} />
            <MetaLine icon={CalendarDays} text={shown.calendar || null} />
          </View>
          {shown.notes ? (
            <Text style={styles.hint} numberOfLines={8}>
              {shown.notes}
            </Text>
          ) : null}
          <Button label={t('Open in je agenda', 'Open in your calendar')} variant="ghost" onPress={() => openInCalendar(shown)} />
        </>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  text: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  meta: { gap: 6 },
  group: { gap: 0 },
  source: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.muted,
    marginTop: SPACING.sm,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  // Op iOS geeft React Native een Switch `alignSelf: 'flex-start'` mee.
  switch: { alignSelf: 'center' },
});
