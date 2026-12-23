import { useLocalSearchParams } from 'expo-router';

import * as WebBrowser from 'expo-web-browser';
import { CalendarCheck, CalendarPlus, Info, QrCode, Smartphone, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../../api/client';
import { fetchCalendarEvent, fetchMyTickets, fetchTicketEvent } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { Prose } from '../../components/Prose';
import { DatePin } from '../../components/DatePin';
import { HeadButton, PageHead, PhotoHead } from '../../components/PageHead';
import { TicketOrderBar, TicketTypes, useTicketSelection } from '../../components/TicketShop';
import { ScreenState } from '../../components/ScreenState';
import { Button, CardList, SectionHeading, StaleNotice } from '../../components/ui';
import { addEventToDeviceCalendar, addResultMessage } from '../../deviceCalendar';
import { formatDayShort, formatEventWhen, formatTimeRange } from '../../format';
import { markdownToPlainText } from '../../markdown';
import { leadMoment } from '../../moments';
import { usePlanning } from '../../planning/usePlanning';
import { useApp } from '../../state/app';
import { getPref, setPref } from '../../storage';
import { useTabRouter } from '../../navigation';
import { encodeQuantities } from '../../ticketOrder';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../../components/HomeSection';
import { t } from '../../i18n';
import { TabBarSpacer } from '../../components/TabBar';
import { useKeepFresh } from '../../useKeepFresh';
import { saveInterest } from '../../interest';
import { TicketZoom, type Enlarged } from '../tab-tickets';

/** In de browser (app.vtk.be) wordt "In agenda" een .ics-bestand (`deviceCalendar.web.ts`). */
const WEB = Platform.OS === 'web';

/**
 * Eén evenement.
 *
 * Opgebouwd zoals de eventpagina van de site (`/kalender/<slug>`): de donkere
 * paginakop met de titel, de affiche als plaat zonder waas eronder, de feiten als
 * gelabelde rijen (geen kaart) en "Over dit event" met de gele lijn.
 *
 * **Hangt er een ticketverkoop aan, dan staan de tickets hier zelf** (november
 * 2026), met de stappers en de balk onderaan, zoals de eventpagina op de site.
 * De ticketpagina van die verkoop toont omgekeerd deze pagina (`ticket/[slug]`).
 * Inschrijven gaat nog naar de site: een
 * formulier met eigen validatie is fase 4 werk, en een knop naar de echte pagina
 * is tot dan eerlijker dan geen knop.
 *
 * Twee knoppen die enkel een app kan hebben, en dus precies de reden dat dit
 * scherm bestaat naast de website:
 *
 * - **De ster** zet dit in je eigen lijst en levert de herinnering een dag
 *   vooraf. Het is geen inschrijving; de tekst eronder zegt dat ook, want een
 *   sterretje dat aanvoelt als een plaats reserveren is een misverstand met
 *   gevolgen.
 * - **In de agenda van je telefoon** schrijft de afspraak in de agenda van je
 *   telefoon, met plaats en een herinnering. Dat is iets anders dan de ICS-feed
 *   op de site: die abonneert je op álles, dit is dit ene ding.
 *
 * - **In je planning** zet het in de planning van Burgieclan, naast je lessen
 *   (Kalender, tabblad Planning) en in de agenda die die planning exporteert.
 *   Enkel zichtbaar wanneer je een lessenrooster koppelde: zonder is er geen
 *   planning om het in te zetten.
 *
 * Die twee staan als regels onder elkaar, elk met een zin uitleg, en niet als
 * twee knoppen naast elkaar: "Zet in agenda" en "Zet in mijn planning" lazen
 * als hetzelfde.
 *
 * Bij een **alumni-evenement** staat er onderaan wie er komt. Die lijst bevat
 * enkel wie op de site zelf aanvinkte zichtbaar te willen zijn; wie dat niet deed
 * telt mee in het getal en staat er niet in. Aanduiden dat je komt zonder account
 * kan enkel op de site: in de app ben je per definitie ingelogd, en dan is de
 * ster de juiste knop.
 */
/** Zoveel dagen van een reeks staan er meteen; zeven past een loopweek, zoals op de site. */
const MOMENTS_VISIBLE = 7;

/** Voorkeur: de uitleg bij "in je agenda" en "in je planning" is gelezen. */
const SAVE_EXPLAINED = 'evenement:uitleg-bewaren';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventView id={id} />;
}

/** Eén evenement, ook getekend door de ticketpagina van een gekoppelde verkoop. */
export function EventView({ id }: { id: string }) {
  const router = useTabRouter();
  const { locale, viewer, bootstrap } = useApp();
  const [addingToCalendar, setAddingToCalendar] = useState(false);
  const [allDays, setAllDays] = useState(false);
  // De uitleg bij "in je agenda" en "in je planning" staat er tot je hem wegtikt;
  // daarna zijn het twee knoppen, met een (i) om hem terug te zien.
  const [explain, setExplain] = useState(() => getPref(SAVE_EXPLAINED) !== '1');
  const planning = usePlanning(locale);

  const resource = useResource(
    `evenement:${id}`,
    () => fetchCalendarEvent(locale, id),
    `${locale}:${id}`,
  );
  // De gekoppelde ticketverkoop, met dezelfde cache als de ticketpagina.
  const ticketSlug = resource.data?.ticketSlug ?? null;
  const ticket = useResource(
    `ticket:${ticketSlug}`,
    () => fetchTicketEvent(locale, ticketSlug as string),
    `${locale}:${ticketSlug}`,
    ticketSlug !== null,
  );
  const selection = useTicketSelection(ticket.data);
  // Heb je al een ticket, dan staat dat voor de verkoop: dezelfde cache als Tickets, dus ook aan de deur zonder netwerk.
  const mine = useResource(
    'mijn-tickets',
    () => fetchMyTickets(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    viewer !== null && ticketSlug !== null,
  );
  const [zoomed, setZoomed] = useState<Enlarged>(null);
  useKeepFresh(resource.reload, ticket.reload, mine.reload);

  if (resource.loading) return <ScreenState title={t('Evenement', 'Event')} resource={resource} />;
  if (!resource.data) {
    return <ScreenState title={t('Evenement', 'Event')} resource={resource} />;
  }

  const event = resource.data;
  // Een reeks (een loopweek, drie filmavonden): de dagen die nog komen, zoals het
  // paneel op de eventpagina van de site. Wat voorbij is, telt niet meer mee.
  const now = new Date();
  const moments = event.moments ?? [];
  const upcomingMoments = moments.filter((moment) => new Date(moment.end) >= now);
  const series = moments.length >= 2;
  const shownMoments = allDays ? upcomingMoments : upcomingMoments.slice(0, MOMENTS_VISIBLE);
  const next = leadMoment(event, now);

  const toggleInterest = () =>
    saveInterest(event, !event.interested, {
      show: (interested) => resource.update((data) => ({ ...data, interested })),
      reload: resource.reload,
    });

  const addToCalendar = async () => {
    setAddingToCalendar(true);
    try {
      // Bij een reeks de eerstvolgende keer: een blok van een hele week in je
      // agenda zegt niets over wanneer je er moet zijn.
      const result = await addEventToDeviceCalendar({
        title: next?.label ? `${event.title}: ${next.label}` : event.title,
        start: next?.start ?? event.start,
        end: next?.end ?? event.end,
        allDay: event.allDay,
        location: next?.location ?? event.location,
        notes: event.description ? markdownToPlainText(event.description).slice(0, 600) : null,
      });
      if (result.ok) {
        Alert.alert(t('In je agenda gezet', 'Added to your calendar'), t(`De afspraak staat in ${result.calendarTitle}.`, `The event is in ${result.calendarTitle}.`));
      } else {
        Alert.alert(t('Niet gelukt', 'Did not work'), addResultMessage(result));
      }
    } finally {
      setAddingToCalendar(false);
    }
  };

  const plannable =
    viewer !== null &&
    bootstrap?.abilities?.planning === true &&
    planning.data?.available === true &&
    planning.data.subscribed;
  const inPlanning = planning.data?.vtkEvents.some((item) => item.id === event.id) ?? false;
  const togglePlanning = () =>
    void planning.run({ op: inPlanning ? 'removeVtkEvent' : 'addVtkEvent', vtkEventId: event.id });

  const ownOrders = (mine.data ?? []).filter((order) => order.event.slug === event.ticketSlug && order.tickets.length > 0);

  const themes = event.categories.map((category) => category.name).join(', ');

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={resource.refreshing}
            tintColor={COLORS.strong}
            onRefresh={() => {
              void resource.refresh();
              void ticket.reload();
            }}
          />
        }
      >
        <View style={styles.overscroll} />
        {event.imageUrl ? (
          // De affiche over de volle breedte, met de gele datumpin op de rand.
          <PhotoHead
            image={{ uri: event.imageUrl }}
            crop={event.imageCrop}
            title={event.title}
            subtitle={event.groupName}
            pin={<DatePin iso={leadMoment(event)?.start ?? event.start} locale={locale} shadow />}
          />
        ) : (
          <PageHead title={event.title} subtitle={event.groupName} />
        )}

        <View style={styles.body}>
          {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          <CardList>
            <Fact label={t('Wanneer', 'When')}>
              {series && upcomingMoments.length > 0 ? (
                <View style={styles.moments}>
                  {shownMoments.map((moment, index) => (
                    <View key={moment.start} style={styles.momentRow}>
                      <Text style={[styles.momentDay, index === 0 && styles.momentNext]}>
                        {formatDayShort(moment.start, locale)}
                      </Text>
                      <View style={styles.momentText}>
                        <Text style={styles.momentTime}>
                          {event.allDay ? '' : formatTimeRange(moment.start, moment.end, locale)}
                          {moment.label ? `${event.allDay ? '' : ', '}${moment.label}` : ''}
                        </Text>
                        {moment.location ? (
                          <Text style={styles.momentPlace}>{moment.location}</Text>
                        ) : null}
                      </View>
                    </View>
                  ))}
                  {upcomingMoments.length > MOMENTS_VISIBLE ? (
                    <Pressable accessibilityRole="button" onPress={() => setAllDays(!allDays)} hitSlop={8}>
                      <Text style={styles.momentsToggle}>
                        {allDays ? t('Minder dagen', 'Fewer days') : t(`Toon alle ${upcomingMoments.length} dagen`, `Show all ${upcomingMoments.length} days`)}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.factText}>
                  {formatEventWhen(event.start, event.end, event.allDay, locale)}
                </Text>
              )}
            </Fact>
            {event.location ? (
              <Fact label={t('Waar', 'Where')}>
                <Text style={styles.factText}>{event.location}</Text>
              </Fact>
            ) : null}
            {themes ? (
              <Fact label={t('Thema', 'Theme')}>
                <Text style={styles.factText}>{themes}</Text>
              </Fact>
            ) : null}
          </CardList>

          {ownOrders.map((order) => (
            <View key={order.id} style={styles.owned}>
              <View style={styles.ownedIcon}>
                <QrCode color={COLORS.onYellow} size={20} />
              </View>
              <Text style={styles.ownedText}>
                {order.tickets.length === 1
                  ? t('Je hebt 1 ticket', 'You have 1 ticket')
                  : t(`Je hebt ${order.tickets.length} tickets`, `You have ${order.tickets.length} tickets`)}
              </Text>
              <Button
                label={order.tickets.length === 1 ? t('Toon ticket', 'Show ticket') : t('Toon tickets', 'Show tickets')}
                onPress={() => setZoomed({ order, index: 0 })}
              />
            </View>
          ))}

          {ticket.data ? (
            <TicketTypes event={ticket.data} selection={selection} onNeedsLogin={() => router.push('/inloggen')} />
          ) : event.ticketSlug && !ticket.loading && ownOrders.length === 0 ? (
            // De verkoop kon niet geladen worden: dan toch de weg naar de ticketpagina, tenzij je er al een hebt.
            <Button label="Tickets" onPress={() => router.push(`/ticket/${event.ticketSlug}`)} />
          ) : null}
          {event.formSlug ? (
            <Button
              label={t('Inschrijven', 'Sign up')}
              variant={event.ticketSlug ? 'ghost' : 'primary'}
              onPress={() =>
                void WebBrowser.openBrowserAsync(`${baseUrl()}/formulieren/${event.formSlug}`)
              }
            />
          ) : null}

          {viewer ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: event.interested }}
                accessibilityLabel={event.interested ? t('Uit mijn lijst halen', 'Remove from my list') : t('In mijn lijst zetten', 'Add to my list')}
                onPress={toggleInterest}
                style={({ pressed }) => [
                  styles.action,
                  event.interested ? styles.actionActive : styles.actionPrimary,
                  pressed && styles.actionPressed,
                ]}
              >
                <Star
                  color={event.interested ? COLORS.onYellow : COLORS.paper}
                  fill={event.interested ? COLORS.onYellow : 'transparent'}
                  size={17}
                />
                <Text style={[styles.actionLabel, event.interested ? styles.onYellowText : styles.actionLabelPrimary]}>
                  {event.interested ? t('In mijn lijst', 'In my list') : t('Ik ga misschien', 'I might go')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* De server beslist over de drempel en stuurt hieronder niets mee zolang
              die niet gehaald is; zo tonen de app en de site hetzelfde getal. */}
          {event.interestedCount || (viewer && event.interested) ? (
            <Text style={styles.note}>
              {event.interestedCount
                ? locale === 'en'
                  ? `${event.interestedCount} going. `
                  : `${event.interestedCount} studenten komen. `
                : ''}
              {viewer && event.interested
                ? t('Je krijgt een dag vooraf een bericht. Dit is geen inschrijving en geen ticket.', 'You get a notification a day before. This is not a registration and not a ticket.')
                : ''}
            </Text>
          ) : null}

          {event.url ? (
            // De redacteur kiest zelf wat er op deze knop staat ("Inschrijflink",
            // "Ticketverkoop"); de server stuurt ze al in de juiste taal mee. Bij de
            // andere handelingen bovenaan en niet onder de beschrijving: wie zich
            // wil registreren, zocht die knop onderaan de pagina.
            <Button
              label={event.urlLabel ?? t('Meer info', 'More info')}
              variant="ghost"
              onPress={() => void WebBrowser.openBrowserAsync(event.url as string)}
            />
          ) : null}

          {/* Twee verschillende plaatsen. De eerste keer met een zin uitleg per plaats,
              want als twee knoppen zonder meer was het verschil niet te zien; wie het
              gelezen heeft, krijgt daarna enkel de twee knoppen en een (i). */}
          {explain ? (
            <CardList>
              <SaveRow
                icon={Smartphone}
                label={WEB ? t('In je agenda', 'In your calendar') : t('In de agenda van je telefoon', 'In your phone calendar')}
                hint={
                  WEB
                    ? t('Een agendabestand (.ics) voor Agenda, Outlook of Google Agenda, met een herinnering.', 'A calendar file (.ics) for Calendar, Outlook or Google Calendar, with a reminder.')
                    : t('Eén afspraak in Apple of Google Agenda, met een herinnering. Daarna staat ze los van de app.', 'One event in Apple or Google Calendar, with a reminder. After that it is separate from the app.')
                }
                action={t('Toevoegen', 'Add')}
                busy={addingToCalendar}
                onPress={() => void addToCalendar()}
              />
              {plannable ? (
                <SaveRow
                  icon={inPlanning ? CalendarCheck : CalendarPlus}
                  label={inPlanning ? t('Staat in je planning', 'In your planning') : t('In je planning, naast je lessen', 'In your planning, next to your classes')}
                  hint={
                    inPlanning
                      ? t('Onder Kalender > Planning en in de agenda die je planning exporteert.', 'Under Calendar > Planning and in the calendar your planning exports to.')
                      : t('Komt onder Kalender > Planning tussen je lessen, en in de agenda die je planning exporteert.', 'Shows under Calendar > Planning between your classes, and in the calendar your planning exports to.')
                  }
                  action={inPlanning ? t('Weghalen', 'Remove') : t('Toevoegen', 'Add')}
                  active={inPlanning}
                  busy={planning.busy}
                  onPress={togglePlanning}
                />
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setPref(SAVE_EXPLAINED, '1');
                  setExplain(false);
                }}
                hitSlop={6}
                style={({ pressed }) => [styles.gotIt, pressed && styles.actionPressed]}
              >
                <Text style={styles.gotItLabel}>{t('Begrepen, niet meer uitleggen', 'Got it, do not explain again')}</Text>
              </Pressable>
            </CardList>
          ) : (
            <View style={styles.saveButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={WEB ? t('In je agenda zetten', 'Add to your calendar') : t('In de agenda van je telefoon zetten', 'Add to your phone calendar')}
                accessibilityState={{ busy: addingToCalendar }}
                disabled={addingToCalendar}
                onPress={() => void addToCalendar()}
                style={({ pressed }) => [styles.saveButton, (pressed || addingToCalendar) && styles.actionPressed]}
              >
                <Smartphone color={COLORS.ink} size={18} />
                <Text style={styles.saveButtonLabel} numberOfLines={1}>
                  {t('In je agenda', 'In your calendar')}
                </Text>
              </Pressable>
              {plannable ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={inPlanning ? t('Uit je planning halen', 'Remove from your planning') : t('In je planning zetten, naast je lessen', 'Add to your planning, next to your classes')}
                  accessibilityState={{ selected: inPlanning, busy: planning.busy }}
                  disabled={planning.busy}
                  onPress={togglePlanning}
                  style={({ pressed }) => [
                    styles.saveButton,
                    inPlanning && styles.saveButtonActive,
                    (pressed || planning.busy) && styles.actionPressed,
                  ]}
                >
                  {inPlanning ? <CalendarCheck color={COLORS.onYellow} size={18} /> : <CalendarPlus color={COLORS.ink} size={18} />}
                  <Text style={[styles.saveButtonLabel, inPlanning && styles.onYellowText]} numberOfLines={1}>
                    {inPlanning ? t('In je planning', 'In your planning') : t('In planning', 'In planning')}
                  </Text>
                </Pressable>
              ) : null}
              <HeadButton accessibilityLabel={t('Wat is het verschil?', 'What is the difference?')} onPress={() => setExplain(true)}>
                <Info color={COLORS.ink} size={19} />
              </HeadButton>
            </View>
          )}

          {event.description ? (
            <View style={styles.about}>
              <SectionHeading>{t('Over dit event', 'About this event')}</SectionHeading>
              <Prose>{event.description}</Prose>
            </View>
          ) : null}

          {event.isAlumniEvent && event.attendees.length > 0 ? (
            <View style={styles.about}>
              <SectionHeading>{locale === 'en' ? 'Who is coming' : 'Wie er komt'}</SectionHeading>
              <Text style={styles.note}>
                {locale === 'en'
                  ? 'Only those who chose to be visible. The counter above counts everyone.'
                  : 'Alleen wie zelf aangaf zichtbaar te willen zijn. De teller hierboven telt iedereen.'}
              </Text>
              <CardList>
                {event.attendees.map((attendee) => (
                  <View key={attendee.key} style={styles.attendee}>
                    <Text style={[styles.attendeeName, !attendee.name && styles.attendeeAnon]}>
                      {attendee.name ?? (locale === 'en' ? 'Anonymous' : 'Anoniem')}
                    </Text>
                    <Text style={styles.attendeeMeta}>
                      {[
                        attendee.graduationYear ? String(attendee.graduationYear) : null,
                        attendee.wasInVtk ? 'VTK' : null,
                      ]
                        .filter(Boolean)
                        .join(', ') || '-'}
                    </Text>
                  </View>
                ))}
              </CardList>
            </View>
          ) : null}

        </View>
        <TabBarSpacer />
      </ScrollView>
      {ticket.data && ticketSlug ? (
        <TicketOrderBar
          selection={selection}
          onOrder={() =>
            router.push({
              pathname: `/ticket-bestellen/${ticketSlug}`,
              params: { aantallen: encodeQuantities(selection.quantities) },
            })
          }
        />
      ) : null}
      <TicketZoom enlarged={zoomed} locale={locale} onClose={() => setZoomed(null)} />
    </View>
  );
}

/** Een gelabelde rij, zoals een `dl` op de site: het label in kleine kapitalen links. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <View style={styles.factValue}>{children}</View>
    </View>
  );
}

/**
 * Een plaats waar je het evenement kan bewaren: wat het is, in één zin wat het
 * doet, en rechts de handeling. `active` zegt dat het er al staat.
 */
function SaveRow({
  icon: Icon,
  label,
  hint,
  action,
  active = false,
  busy = false,
  onPress,
}: {
  icon: typeof Star;
  label: string;
  hint: string;
  action: string;
  active?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${action}`}
      accessibilityHint={hint}
      accessibilityState={{ selected: active, busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.save, (pressed || busy) && styles.actionPressed]}
    >
      <Icon color={COLORS.strong} size={20} />
      <View style={styles.saveText}>
        <Text style={styles.saveLabel}>{label}</Text>
        <Text style={styles.saveHint}>{hint}</Text>
      </View>
      <View style={[styles.saveAction, active && styles.saveActionActive]}>
        <Text style={[styles.saveActionLabel, active && styles.onYellowText]}>{action}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { paddingBottom: SPACING.xxl },
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.paper,
  },
  body: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.lg, gap: SPACING.md },
  owned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  ownedIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.yellow },
  ownedText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },


  fact: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingVertical: 11,
  },
  factLabel: {
    width: 92,
    paddingTop: 3,
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  factValue: { flex: 1 },
  factText: { ...TYPE.body, color: COLORS.ink },

  moments: { gap: SPACING.sm },
  momentRow: { flexDirection: 'row', gap: SPACING.md, alignItems: 'flex-start' },
  momentDay: { ...TYPE.body, color: COLORS.body, width: 86 },
  // De eerstvolgende keer in het vet, zoals het gele vakje in de strip op de site.
  momentNext: { fontFamily: FONTS.semibold, color: COLORS.ink },
  momentText: { flex: 1 },
  momentTime: { ...TYPE.body, color: COLORS.ink },
  momentPlace: { ...TYPE.small, color: COLORS.muted },
  momentsToggle: { ...TYPE.small, color: COLORS.strong, textDecorationLine: 'underline' },

  actions: { flexDirection: 'row', gap: SPACING.sm },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  actionPrimary: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  actionActive: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  actionPressed: { opacity: 0.8 },
  actionLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  actionLabelPrimary: { color: COLORS.paper },
  // Tekst op een geel vlak blijft navy, ook in het donkere thema.
  onYellowText: { color: COLORS.onYellow },
  note: { ...TYPE.small, color: COLORS.muted },


  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  saveText: { flex: 1, gap: 2 },
  gotIt: { alignSelf: 'flex-start', paddingVertical: SPACING.md },
  gotItLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong, textDecorationLine: 'underline' },
  saveButtons: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  saveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  saveButtonActive: { backgroundColor: COLORS.yellow },
  saveButtonLabel: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  saveLabel: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  saveHint: { ...TYPE.small, color: COLORS.muted },
  saveAction: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  saveActionActive: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  saveActionLabel: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },

  about: { gap: SPACING.md, marginTop: SPACING.md },

  attendee: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  attendeeName: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  attendeeAnon: { color: COLORS.muted, fontStyle: 'italic' },
  attendeeMeta: { ...TYPE.small, color: COLORS.muted },
});
