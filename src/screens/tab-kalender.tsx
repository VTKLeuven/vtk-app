import { useLocalSearchParams, useScrollToTop } from 'expo-router';
import { Bell, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import type { AppCalendarEvent } from '../api/contract';
import { fetchCalendar } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AGENDA_WEEKS, AgendaGrid } from '../components/AgendaGrid';
import { EventRow, MyEventCard } from '../components/EventRow';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead, YellowHeadButton, YellowRoundButton, YellowSegmented } from '../components/YellowHead';
import { PlanningView } from '../components/planning/PlanningView';
import { TabPager } from '../components/TabPager';
import type { HeadTab } from '../components/PageHead';
import { Button, Card, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDay } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { displayStart, eventDayKeys } from '../moments';
import { addDays, mondayOf } from '../planning/grid';
import { getPref, setPref } from '../storage';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, HEAD, SPACING, TYPE } from '../theme/tokens';
import { useTabParam } from '../useTabParam';
import { useTrackView } from '../usage';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';
import { useKeepFresh } from '../useKeepFresh';
import { saveInterest } from '../interest';

/** De tabbladen in de kop. */
type Tab = 'planning' | 'agenda' | 'mijn';
/** Hoe Evenementen getoond wordt: als lijst of als agenda van vier weken. */
type Weergave = 'lijst' | 'agenda';

const VIEW_KEY = 'kalender-weergave';

/**
 * De kalender, sinds november 2026 in de stijl van Home (voorstel G.1): een geel
 * vlak met de titel, de bel en de tabbladen als pillen (`YellowHead`), en
 * daaronder witte kaarten op papier.
 *
 * **Evenementen** heeft twee weergaven, gekozen in het geel: **Lijst** (per dag,
 * elk evenement even groot, `EventRow`) en **Agenda** (vier weken als vierkantjes,
 * één terug en twee verder, met de gekozen dag eronder; `AgendaGrid`). Agenda
 * heette tot dan Maand en toonde zes weken. De keuze blijft bewaard; een oude
 * bewaarde "maand" opent de agenda.
 *
 * Lijst is wat je meestal wil: wat komt er nu. Agenda is wat je wil wanneer je
 * een datum in gedachten hebt of iets plant en wil zien welke avonden al vol
 * zitten. De lijst vraagt alles vanaf nu, de agenda precies haar vier weken,
 * inclusief de week die voorbij is.
 *
 * **Planning** is de planning van Burgieclan (lessenrooster, deadlines en de
 * VTK-evenementen die je erin zette); zie `PlanningView`. Die tekent de gele kop
 * zelf (`renderHead`), omdat ze er de dagen die je ziet of je voortgang in zet.
 * Wie ze kan zien, komt er standaard op uit; dat wordt bewust niet bewaard.
 *
 * **Mijn lijst** toont wat je met de ster aanduidde, groter dan in de lijst
 * (`MyEventCard`), met hoe lang het nog duurt.
 *
 * **De ster is geen inschrijving.** Ze zet een evenement in Mijn lijst en hangt er
 * de herinnering van de dag ervoor aan. Wat ze niet doet: een plaats reserveren,
 * een ticket kopen of iemand laten weten dat je komt. De bel in de kop opent de
 * meldingen, waar je een hele categorie volgt.
 */
export default function KalenderScreen() {
  // Een tik op de tab waar je al staat, scrolt naar boven.
  const topRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(topRef);
  const router = useTabRouter();
  const { locale, viewer, bootstrap } = useApp();
  // Enkel wanneer de server met Burgieclan gekoppeld is; zie `abilities.planning`.
  const planningAvailable = viewer !== null && bootstrap?.abilities?.planning === true;
  // Uitgelogd staat de planning er ook, en opent de kalender erop: met de vraag
  // om eerst in te loggen, zodat je weet dat je er je lessenrooster in krijgt.
  const planningTab = viewer === null || planningAvailable;

  // `week=1` (van Home): de planning in de week, en met `les` meteen die les open (`deadline`: die deadline).
  // `blok=1` (de examenlijn op Home): de planning in Blok, waar je examens invult, en met `vak`
  // (de sleutel uit de planning) meteen het blad van dat vak.
  const params = useLocalSearchParams<{ tab?: string; n?: string; week?: string; les?: string; deadline?: string; blok?: string; vak?: string; vriend?: string; blad?: string }>();
  // Een tik op een naam in Vrienden (`vriend`). Het adres houdt een parameter vast, dus enkel bij de opdracht die ze meegaf.
  const friend = params.n?.startsWith('vriend-') ? params.vriend : undefined;
  // Een instelling van de planning, geopend vanaf Meer › Instellingen of Zoeken (`blad`).
  const sheet = params.n?.startsWith('blad-') ? (params.blad === 'agenda' ? ('agenda' as const) : ('instellingen' as const)) : undefined;
  const focus = useMemo(
    () =>
      params.blok === '1' && params.n
        ? { nonce: params.n, mode: 'blok' as const, course: params.vak }
        : params.week === '1' && params.n
          ? { session: params.les, item: params.deadline, friend, sheet, nonce: params.n }
          : null,
    [params.week, params.blok, params.n, params.les, params.deadline, params.vak, friend, sheet],
  );
  const [chosen, setChosen] = useState<Tab | null>(() =>
    params.tab === 'planning' || params.tab === 'agenda' || params.tab === 'mijn' ? params.tab : null,
  );
  useTabParam<Tab>(params.tab, ['planning', 'agenda', 'mijn'], setChosen, params.n);
  const fallback: Tab = planningTab ? 'planning' : 'agenda';
  const allowed = (option: Tab | null) =>
    option !== null && !(option === 'planning' && !planningTab) && !(option === 'mijn' && !viewer);
  const tab: Tab = chosen !== null && allowed(chosen) ? chosen : fallback;

  const tabs: KalenderTabs = {
    value: tab,
    onChange: setChosen,
    options: [
      ...(planningTab ? [{ value: 'planning' as const, label: 'Planning' }] : []),
      { value: 'agenda' as const, label: t('Evenementen', 'Events') },
      ...(viewer ? [{ value: 'mijn' as const, label: t('Mijn lijst', 'My list') }] : []),
    ],
  };
  // De tabbladen liggen naast elkaar, in de volgorde van de pillen; zie `TabPager`.
  const tabOrder = tabs.options.map((option) => option.value);
  // Vanaf je planning meteen bij de meldingen over je lessen, niet bovenaan bij de broodjes.
  const bellTo = (part?: 'lessen') =>
    viewer ? (
      <YellowHeadButton
        label={t('Meldingen instellen', 'Notification settings')}
        onPress={() => router.push(part ? { pathname: '/meldingen', params: { deel: part } } : '/meldingen')}
      >
        <Bell color={HEAD.onButton} size={19} />
      </YellowHeadButton>
    ) : undefined;
  const bell = bellTo();

  // De planning heeft haar eigen verticale scroll (de uren van de dag) en tekent
  // de kop zelf.
  const planningPage = () =>
    viewer ? (
      <PlanningView
        locale={locale}
        focus={focus}
        renderHead={(extra) => (
          <YellowHead title={t('Kalender', 'Calendar')} tabs={tabs} right={bellTo('lessen')}>
            {extra}
          </YellowHead>
        )}
        onOpenEvent={(id) => router.push(`/evenement/${id}`)}
        onOpenCourse={(id) => router.push(`/vak/${id}`)}
        onOpenFriends={() => router.push('/vrienden')}
        onOpenRoom={(location) => router.push({ pathname: '/lokalen', params: { waar: location } })}
      />
    ) : (
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.overscroll} />
        <YellowHead title={t('Kalender', 'Calendar')} tabs={tabs} />
        <View style={styles.content}>
          <Card>
            <Text style={styles.loginTitle}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.loginBody}>
              {t('Daarna kan je je lessenrooster van KU Leuven importeren, en zie je hier je lessen naast de evenementen van VTK.', 'Then you can import your KU Leuven timetable and see your classes here next to the VTK events.')}
            </Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
        </View>
        <TabBarSpacer />
      </ScrollView>
    );

  return (
    <TabPager
      style={styles.root}
      value={tab}
      options={tabOrder}
      onChange={setChosen}
      renderPage={(page, active) => {
        // Elk tabblad toont de pil van het open tabblad: zo staat de kop stil tijdens een
        // veeg, en verspringt de pil pas wanneer de nieuwe pagina op haar plaats staat.
        return page === 'planning' ? (
          planningPage()
        ) : (
          <EventsPage
            mine={page === 'mijn'}
            active={active}
            tabs={tabs}
            bell={bell}
            scrollRef={page === 'agenda' ? topRef : undefined}
          />
        );
      }}
    />
  );
}

type KalenderTabs = { value: Tab; onChange: (next: Tab) => void; options: HeadTab<Tab>[] };

/**
 * Evenementen of Mijn lijst: elk een eigen tabblad met een eigen lijst, zodat ze
 * in de `TabPager` naast elkaar kunnen liggen. Wordt een tabblad opnieuw het open
 * tabblad, dan ververst het stil: een ster die je op het andere zette, staat dan
 * ook hier goed.
 */
function EventsPage({
  mine,
  active,
  tabs,
  bell,
  scrollRef,
}: {
  mine: boolean;
  active: boolean;
  tabs: KalenderTabs;
  bell: React.ReactNode;
  scrollRef?: React.RefObject<ScrollViewInstance | null>;
}) {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const [view, setViewState] = useState<Weergave>(() => {
    const stored = getPref(VIEW_KEY);
    return stored === 'agenda' || stored === 'maand' ? 'agenda' : 'lijst';
  });
  const setView = (next: Weergave) => {
    setPref(VIEW_KEY, next);
    setViewState(next);
  };

  const today = todayKey();
  // De agenda: blokken van vier weken, standaard vanaf de maandag van vorige week.
  const [page, setPage] = useState(0);
  const agendaStart = addDays(mondayOf(today), -7 + page * AGENDA_WEEKS * 7);
  const agendaEnd = addDays(agendaStart, AGENDA_WEEKS * 7 - 1);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const inAgenda = (day: string) => day >= agendaStart && day <= agendaEnd;
  const day = selectedDay && inAgenda(selectedDay) ? selectedDay : inAgenda(today) ? today : agendaStart;

  const agenda = !mine && view === 'agenda';
  useTrackView(active ? (mine ? 'kalender:mijn' : agenda ? 'kalender:evenementen:agenda' : 'kalender:evenementen') : null);

  const range = agenda
    ? { from: `${addDays(agendaStart, -1)}T00:00:00.000Z`, to: `${addDays(agendaEnd, 2)}T00:00:00.000Z` }
    : null;
  const resource = useResource(
    'kalender',
    () => fetchCalendar(locale, { interesse: mine, van: range?.from, tot: range?.to }),
    `${locale}:${mine ? 'mijn' : ''}:${range ? `${range.from}-${range.to}` : 'nu'}`,
  );

  // Stil verversen wanneer dit tabblad opnieuw open komt; niet bij het eerste tekenen.
  const wasActive = useRef(active);
  const { reload } = resource;
  // Het andere tabblad ververst zodra je het opent, hieronder.
  useKeepFresh(() => (active ? reload() : Promise.resolve()));
  useEffect(() => {
    if (active && !wasActive.current) void reload();
    wasActive.current = active;
  }, [active, reload]);

  /**
   * De ster meteen omzetten en pas daarna verversen. Wachten op het rondje zou
   * betekenen dat een tik op een trage verbinding een seconde lang niets lijkt te
   * doen, en dan tikt iedereen twee keer.
   */
  const toggleInterest = (event: AppCalendarEvent, next: boolean) =>
    saveInterest(event, next, {
      show: (interested) =>
        resource.update((data) => ({ ...data, events: data.events.map((item) => (item.id === event.id ? { ...item, interested } : item)) })),
      reload: resource.reload,
    });
  const interest = (event: AppCalendarEvent) => (viewer ? (next: boolean) => toggleInterest(event, next) : undefined);
  const open = (event: AppCalendarEvent) => router.push(`/evenement/${event.id}`);

  // Een reeks die al loopt, staat op haar eerstvolgende moment; de server sorteert
  // op de start van de reeks, dus hier opnieuw.
  const events = useMemo(
    () => [...(resource.data?.events ?? [])].sort((a, b) => displayStart(a).localeCompare(displayStart(b))),
    [resource.data],
  );

  // De lijst per dag, op de dag waarop een evenement nu staat.
  const days = useMemo(() => {
    const groups: { key: string; items: AppCalendarEvent[] }[] = [];
    for (const event of events) {
      const key = dayKeyOf(displayStart(event));
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.items.push(event);
      else groups.push({ key, items: [event] });
    }
    return groups;
  }, [events]);

  // De agenda: hoeveel er per dag is, en wat er op de gekozen dag staat.
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const event of events) for (const key of eventDayKeys(event)) map.set(key, (map.get(key) ?? 0) + 1);
    return map;
  }, [events]);
  const eventsOn = (key: string) =>
    events
      .filter((event) => eventDayKeys(event).includes(key))
      .map((event) => ({
        event,
        // Bij een reeks het moment van die dag, niet het eerstvolgende.
        at: event.moments?.find((moment) => dayKeyOf(moment.start) === key)?.start,
      }));
  const dayEvents = eventsOn(day);
  // Een lege dag: wat er daarna komt, zodat je niet elke dag moet aantikken.
  const nextDay = dayEvents.length === 0 ? [...counts.keys()].filter((key) => key > day && inAgenda(key)).sort()[0] : undefined;
  const upcoming = nextDay ? { day: nextDay, events: eventsOn(nextDay) } : null;

  const switcher = (
    <YellowSegmented
      value={view}
      onChange={(next) => {
        setView(next);
        setSelectedDay(null);
      }}
      options={[
        { value: 'lijst', label: t('Lijst', 'List') },
        { value: 'agenda', label: 'Agenda' },
      ]}
    />
  );

  // Onder het geel en niet erin (eind november 2026): zo is de kop op elk tabblad
  // van Kalender, Studies en Tickets even hoog, en springt ze niet wanneer je van
  // tabblad wisselt. Mijn lijst heeft geen balk; hoeveel je aanduidde, zie je zo.
  const toolbar = mine ? null : agenda ? (
    <>
      <View style={styles.toolbar}>
        <View style={styles.toolbarNav}>
          <YellowRoundButton label={t('Vorige weken', 'Previous weeks')} onPress={() => setPage(page - 1)}>
            <ChevronLeft size={17} color={COLORS.strong} strokeWidth={2.4} />
          </YellowRoundButton>
          <Text style={styles.toolbarLabel} numberOfLines={1}>
            {shortRange(agendaStart, agendaEnd, locale)}
          </Text>
          <YellowRoundButton label={t('Volgende weken', 'Next weeks')} onPress={() => setPage(page + 1)}>
            <ChevronRight size={17} color={COLORS.strong} strokeWidth={2.4} />
          </YellowRoundButton>
        </View>
        {switcher}
      </View>
      <View style={styles.gridCard}>
        <AgendaGrid
          start={agendaStart}
          today={today}
          selected={day}
          counts={counts}
          locale={locale}
          onSelect={setSelectedDay}
        />
      </View>
    </>
  ) : (
    <View style={styles.toolbar}>
      <Text style={styles.toolbarLabel}>{t('Vanaf vandaag', 'From today')}</Text>
      {switcher}
    </View>
  );

  let body: React.ReactNode;
  if (resource.loading && !resource.data) {
    body = <Loading label={t('Kalender ophalen', 'Loading calendar')} />;
  } else if (!resource.data) {
    body = <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;
  } else if (agenda) {
    body = (
      <>
        <DayTitle day={day} today={today} locale={locale} count={dayEvents.length} />
        {dayEvents.length === 0 ? (
          <>
            <Text style={styles.hint}>{t('Niets gepland op deze dag.', 'Nothing planned on this day.')}</Text>
            {upcoming ? (
              <View style={styles.group}>
                <DayTitle day={upcoming.day} today={today} locale={locale} />
                {upcoming.events.map(({ event, at }) => (
                  <EventRow key={event.id} event={event} at={at} locale={locale} onPress={() => open(event)} onToggleInterest={interest(event)} />
                ))}
              </View>
            ) : null}
          </>
        ) : (
          dayEvents.map(({ event, at }) => (
            <EventRow
              key={event.id}
              event={event}
              at={at}
              locale={locale}
              onPress={() => open(event)}
              onToggleInterest={interest(event)}
            />
          ))
        )}
      </>
    );
  } else if (events.length === 0) {
    body = (
      <Empty
        title={t('Niets gevonden', 'Nothing found')}
        hint={
          mine
            ? t('Je hebt nog niets aangeduid. Tik het sterretje bij een evenement en het komt hier te staan.', 'You have not marked anything yet. Tap the star next to an event and it shows up here.')
            : t('Er staat nog niets gepland.', 'Nothing is planned yet.')
        }
      />
    );
  } else if (mine) {
    body = events.map((event) => (
      <MyEventCard
        key={event.id}
        event={event}
        today={today}
        locale={locale}
        onPress={() => open(event)}
        onTickets={event.ticketSlug ? () => router.push(`/ticket/${event.ticketSlug}`) : undefined}
        onToggleInterest={interest(event)}
      />
    ));
  } else {
    body = (
      <>
        {days.map((group) => (
          <View key={group.key} style={styles.group}>
            <DayTitle day={group.key} today={today} locale={locale} />
            {group.items.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                at={event.moments?.find((moment) => dayKeyOf(moment.start) === group.key)?.start}
                locale={locale}
                onPress={() => open(event)}
                onToggleInterest={interest(event)}
              />
            ))}
          </View>
        ))}
        {viewer && resource.data.filteredByAudience ? (
          <Text style={styles.footer}>
            {t('Je ziet de evenementen die bij jouw studiejaar horen. Activiteiten voor een andere doelgroep staan er niet tussen.', 'You see the events that belong to your year of study. Activities for another audience are not included.')}
          </Text>
        ) : null}
      </>
    );
  }

  return (
    <ScrollView ref={scrollRef}
      style={styles.root}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl
          refreshing={resource.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => void resource.refresh()}
        />
      }
    >
      <View style={styles.overscroll} />
      <YellowHead title={t('Kalender', 'Calendar')} tabs={tabs} right={bell} />
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      <View style={styles.content}>
        {toolbar}
        {body}
      </View>
      <TabBarSpacer />
    </ScrollView>
  );
}

/** "Vandaag" met de datum ernaast, "Morgen", of de weekdag met de datum. */
function DayTitle({
  day,
  today,
  locale,
  count,
}: {
  day: string;
  today: string;
  locale: 'nl' | 'en';
  count?: number;
}) {
  const full = formatDay(`${day}T12:00:00.000Z`, locale);
  const [weekday, ...rest] = full.split(' ');
  const title =
    day === today ? t('Vandaag', 'Today') : day === addDays(today, 1) ? t('Morgen', 'Tomorrow') : weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const detail =
    count !== undefined
      ? count === 1
        ? t('1 evenement', '1 event')
        : t(`${count} evenementen`, `${count} events`)
      : day === today || day === addDays(today, 1)
        ? full
        : rest.join(' ');
  return (
    <View style={styles.dayTitle}>
      <Text accessibilityRole="header" style={styles.dayTitleText}>
        {title}
      </Text>
      <Text style={styles.dayTitleDetail}>{detail}</Text>
    </View>
  );
}

/** "23 nov – 20 dec". */
function shortRange(from: string, to: string, locale: 'nl' | 'en'): string {
  const format = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-BE', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  });
  const label = (key: string) => format.format(new Date(`${key}T12:00:00Z`)).replace('.', '');
  return `${label(from)} – ${label(to)}`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  scrollContent: { paddingBottom: SPACING.xxl },
  // Wat boven de kop verschijnt als je op iOS omlaag trekt: geel, zoals de kop.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  content: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.xl - 2, gap: SPACING.md },
  group: { gap: 10, marginBottom: SPACING.md },

  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  toolbarNav: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  toolbarLabel: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15, color: COLORS.strong },
  gridCard: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.md, marginBottom: SPACING.sm, ...CARD_SHADOW },

  dayTitle: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.sm },
  dayTitleText: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.5, color: COLORS.strong },
  dayTitleDetail: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted, textAlign: 'right' },
  hint: { ...TYPE.small, color: COLORS.muted },
  loginTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  loginBody: { ...TYPE.body, color: COLORS.body },
  footer: { ...TYPE.small, color: COLORS.muted, paddingTop: SPACING.sm },
});
