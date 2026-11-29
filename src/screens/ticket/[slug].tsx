import { Clock, MapPin } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { AppTicketEventDetail } from '../../api/contract';
import { fetchCalendar, fetchTicketEvent } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { DatePin } from '../../components/DatePin';
import { GlassScroll } from '../../components/head';
import { Prose } from '../../components/Prose';
import { TicketOrderBar, TicketTypes, useTicketSelection } from '../../components/TicketShop';
import { CardList, ErrorState, Loading, Section } from '../../components/ui';
import { formatEventWhen } from '../../format';
import { dayKeyOf } from '../../monthGrid';
import { addDays } from '../../planning/grid';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { encodeQuantities } from '../../ticketOrder';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { EventView } from '../evenement/[id]';
import { t } from '../../i18n';

/**
 * Tickets kopen, stap één: welke tickets en hoeveel.
 *
 * **Hangt de verkoop aan een evenement in de kalender, dan is dit die pagina**
 * (november 2026), zoals op de site: het evenement met de tickets erin
 * (`EventView`). Een aparte ticketpagina naast een evenementpagina voor
 * hetzelfde feest was twee keer dezelfde affiche met elk de helft van de
 * informatie. Het evenement zoeken we in de kalender van die dag, want het
 * contract zegt het niet rechtstreeks; een verkoop zonder evenement blijft deze
 * ticketpagina.
 *
 * In Glas (eind november 2026) ziet die eruit als de pagina van een evenement:
 * de banner over de volle breedte met de witte datumpin op de rand, de titel op
 * papier eronder, wanneer en waar in een cel, de tickets, en "Over dit event".
 *
 * Zodra er iets gekozen is, zweeft boven de tabbalk een glazen balk met het
 * totaal en "Bestellen", de gele knop van dit scherm. Die opent
 * `ticket-bestellen/[slug]`, waar je de namen en je gegevens invult en betaalt.
 */
export default function TicketShopScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const { slug } = useLocalSearchParams<{ slug: string }>();

  const resource = useResource(`ticket:${slug}`, () => fetchTicketEvent(locale, slug), `${locale}:${slug}`);
  const day = resource.data ? dayKeyOf(resource.data.startsAt) : '';
  const linked = useResource(
    'ticket-evenement',
    () =>
      fetchCalendar(locale, { van: day, tot: addDays(day, 1), audience: 'all' }).then((calendar) => ({
        id: calendar.events.find((event) => event.ticketSlug === slug)?.id ?? null,
      })),
    `${locale}:${slug}:${day}`,
    day !== '',
  );

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading || (linked.loading && !linked.data)) {
    return (
      <GlassScroll title="">
        <Loading />
      </GlassScroll>
    );
  }
  if (!resource.data) {
    return (
      <GlassScroll title="">
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </GlassScroll>
    );
  }
  if (linked.data?.id) return <EventView id={linked.data.id} />;

  return (
    <Shop
      event={resource.data}
      locale={locale}
      onNeedsLogin={() => router.push('/inloggen')}
      onOrder={(quantities) =>
        router.push({
          pathname: `/ticket-bestellen/${slug}`,
          params: { aantallen: encodeQuantities(quantities) },
        })
      }
    />
  );
}

function Shop({
  event,
  locale,
  onNeedsLogin,
  onOrder,
}: {
  event: AppTicketEventDetail;
  locale: 'nl' | 'en';
  onNeedsLogin: () => void;
  onOrder: (quantities: Record<string, number>) => void;
}) {
  const selection = useTicketSelection(event);

  return (
    <GlassScroll
      title={event.title}
      subtitle={event.ownerGroupName}
      // De banner van /tickets over de volle breedte, met de witte datumpin op de rand.
      // Zonder banner gewoon de grote titel.
      photo={
        event.imageUrl
          ? { image: { uri: event.imageUrl }, pin: <DatePin iso={event.startsAt} locale={locale} shadow /> }
          : undefined
      }
      contentContainerStyle={styles.body}
      floating={<TicketOrderBar selection={selection} onOrder={() => onOrder(selection.quantities)} />}
    >
      {/* Wanneer en waar in één cel, met een haarlijn ertussen. */}
      <CardList>
        <View style={styles.fact}>
          <Clock color={COLORS.muted} size={17} />
          <Text style={styles.factText}>{formatEventWhen(event.startsAt, event.endsAt, false, locale)}</Text>
        </View>
        {event.location ? (
          <View style={styles.fact}>
            <MapPin color={COLORS.muted} size={17} />
            <Text style={styles.factText}>{event.location}</Text>
          </View>
        ) : null}
      </CardList>

      {/* Eerst de tickets en dan de uitleg: wie hier komt, wil kopen. */}
      <TicketTypes event={event} selection={selection} onNeedsLogin={onNeedsLogin} />

      {event.description ? (
        <Section title={t('Over dit event', 'About this event')} style={styles.about}>
          <Prose>{event.description}</Prose>
        </Section>
      ) : null}
    </GlassScroll>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: SPACING.md, gap: SPACING.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 },
  factText: { ...TYPE.bodyText, color: COLORS.ink, flexShrink: 1 },
  about: { marginTop: SPACING.md },
});
