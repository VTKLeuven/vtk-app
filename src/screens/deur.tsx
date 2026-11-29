import { useFocusEffect } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchScanEvents } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Button, CardList, Empty, ErrorState, Loading } from '../components/ui';
import { formatDayShort, formatTime } from '../format';
import { useTabRouter } from '../navigation';
import { queueSizes } from '../scanner/storage';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Tickets scannen (vroeger "Aan de deur"): de evenementen die jij mag scannen.
 *
 * Hier landen het scanicoon in de balk van Tickets en de regel onder Meer, en
 * beide bestaan enkel voor wie iets te scannen heeft (`abilities.scanTickets`).
 * Een gewone student ziet dit scherm dus niet, tot een organisator hem de
 * uitnodigings-QR toont; daarna staat dat event hier, tot twaalf uur na afloop.
 * Welke events dat zijn, beslist de server (`listScannableTicketEvents`), met
 * dezelfde regels als `/scan` op de site.
 *
 * Een tik opent de scanner zelf (`/scan/<id>`), die als volledig scherm over de
 * tabbalk ligt. Bij het terugkeren komen de stand en de wachtrij opnieuw binnen:
 * die zijn net veranderd.
 */
export default function DeurScreen() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const [waiting, setWaiting] = useState<Map<string, number>>(() => queueSizes());

  const events = useResource(
    'scan-events',
    () => (viewer ? fetchScanEvents(locale) : Promise.resolve([])),
    `${locale}:${viewer?.id ?? 'anon'}`,
  );

  // Terug uit de scanner: de stand en de wachtrij zijn net veranderd. De eerste
  // keer niet, want dan haalt `useResource` zelf al op.
  const { reload } = events;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setWaiting(queueSizes());
      void reload();
    }, [reload]),
  );

  const title = t('Tickets scannen', 'Scan tickets');

  if (!viewer) {
    return (
      <GlassScroll title={title} contentContainerStyle={styles.content}>
        <Empty
          flush
          title={t('Log eerst in', 'Log in first')}
          hint={t('Scanrechten hangen aan je account.', 'Scan rights are linked to your account.')}
          action={{ label: t('Inloggen', 'Log in'), onPress: () => router.push('/inloggen') }}
        />
      </GlassScroll>
    );
  }

  return (
    <GlassScroll
      title={title}
      subtitle={t('Kies het evenement waar je scant', 'Choose the event you are scanning')}
      refreshing={events.refreshing}
      onRefresh={() => void events.refresh()}
      contentContainerStyle={styles.content}
    >
      {events.loading ? (
        <Loading label={t('Evenementen ophalen', 'Loading events')} />
      ) : !events.data ? (
        <ErrorState message={messageFor(events.error)} onRetry={() => void events.refresh()} />
      ) : events.data.length === 0 ? (
        <View style={styles.empty}>
          <Empty
            flush
            title={t('Niets om te scannen', 'Nothing to scan')}
            hint={t('Kom je helpen aan de deur? Vraag wie het evenement organiseert om de uitnodigings-QR te tonen in de scanner, en scan die hier.', 'Coming to help at the door? Ask the event organiser to show the invitation QR in the scanner, and scan it here.')}
          />
          <Button label={t('Uitnodiging scannen', 'Scan invitation')} onPress={() => router.push('/scannen')} />
        </View>
      ) : (
        // Een gegroepeerde lijst: één witte cel, met haarlijnen tussen de events.
        <CardList inset={0}>
          {events.data.map((event) => {
            const pending = waiting.get(event.id) ?? 0;
            return (
              <Pressable
                key={event.id}
                accessibilityRole="button"
                accessibilityLabel={t(`Scannen: ${event.title}`, `Scan: ${event.title}`)}
                onPress={() => router.push(`/scan/${event.id}`)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.text}>
                  <Text style={styles.kicker}>
                    {formatDayShort(event.startsAt, locale)}, {formatTime(event.startsAt, locale)}
                  </Text>
                  <Text style={styles.title}>{event.title}</Text>
                  {event.location ? <Text style={styles.detail}>{event.location}</Text> : null}
                  <Text style={styles.detail}>
                    {t(`${event.checkedIn} van ${event.total} binnen`, `${event.checkedIn} of ${event.total} in`)}
                  </Text>
                  {pending > 0 ? (
                    <Text style={styles.pending}>
                      {pending === 1 ? t('1 scan wacht op dit toestel', '1 scan waiting on this device') : t(`${pending} scans wachten op dit toestel`, `${pending} scans waiting on this device`)}
                    </Text>
                  ) : null}
                </View>
                <ChevronRight color={COLORS.muted} size={18} strokeWidth={2} />
              </Pressable>
            );
          })}
        </CardList>
      )}
    </GlassScroll>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  empty: { gap: SPACING.md },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  pressed: { backgroundColor: COLORS.wash },
  text: { flex: 1, gap: 2 },
  kicker: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  title: { ...TYPE.headline, color: COLORS.ink },
  detail: { ...TYPE.subhead, color: COLORS.muted },
  pending: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
});
