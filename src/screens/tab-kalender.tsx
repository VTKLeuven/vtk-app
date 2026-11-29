import { useLocalSearchParams } from 'expo-router';
import { Bell, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Children, isValidElement, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppCalendarEvent } from '../api/contract';
import { fetchCalendar, setEventInterest } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AGENDA_WEEKS, AgendaGrid } from '../components/AgendaGrid';
import { EventRow, MyEventCard } from '../components/EventRow';
import { GlassButton } from '../components/glass/GlassButton';
import { GlassScroll } from '../components/head';
import { IconButton } from '../components/IconButton';
import { PlanningView } from '../components/planning/PlanningView';
import { SegmentedControl } from '../components/SegmentedControl';
import { Button, Card, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDay } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { displayStart, eventDayKeys } from '../moments';
import { addDays, mondayOf } from '../planning/grid';
import { getPref, setPref } from '../storage';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { useTabParam } from '../useTabParam';
import { useTrackView } from '../usage';
import { t } from '../i18n';

/** De tabbladen onder de titel. */
type Tab = 'planning' | 'agenda' | 'mijn';
/** Hoe Evenementen getoond wordt: als lijst of als agenda van vier weken. */
type Weergave = 'lijst' | 'agenda';

const VIEW_KEY = 'kalender-weergave';

/** Zo breed moet een evenement minstens zijn voor er twee naast elkaar staan. */
const MIN_EVENT_WIDTH = 330;
const ROW_GAP = 10;

/**
 * De kalender, in Glas (eind november 2026): de grote titel met de bel rechts in
 * de balk, de tabbladen eronder als segmented control, en daaronder witte cellen
 * op papier. Tot dan een geel vlak met de tabbladen als pillen (`YellowHead`).
 *
 * **Evenementen** heeft twee weergaven, gekozen onder de tabbladen: **Lijst** (per
 * dag, elk evenement even groot, `EventRow`) en **Agenda** (vier weken als
 * vierkantjes, één terug en twee verder, met de gekozen dag eronder;
 * `AgendaGrid`). Agenda heette tot dan Maand en toonde zes weken. De keuze blijft
 * bewaard; een oude bewaarde "maand" opent de agenda. Een filter op categorie is
 * er niet meer.
 *
 * Lijst is wat je meestal wil: wat komt er nu. Agenda is wat je wil wanneer je
 * een datum in gedachten hebt of iets plant en wil zien welke avonden al vol
 * zitten. De lijst vraagt alles vanaf nu, de agenda precies haar vier weken,
 * inclusief de week die voorbij is.
 *
 * **Planning** is de planning van Burgieclan (lessenrooster, deadlines en de
 * VTK-evenementen die je erin zette); zie `PlanningView`. Die tekent de kop zelf,
 * met deze tabbladen erin: de week heeft een eigen scroll en dus een vaste balk,
 * de andere weergaven scrollen onder de grote titel. Wie ze kan zien, komt er
 * standaard op uit; dat wordt bewust niet bewaard.
 *
 * **Mijn lijst** toont wat je met de ster aanduidde, groter dan in de lijst
 * (`MyEventCard`), met hoe lang het nog duurt.
 *
 * Op een tablet staan de evenementen twee naast elkaar zodra ze passen; de
 * tabbladen en de agenda worden niet breder dan een leeskolom.
 *
 * **De ster is geen inschrijving.** Ze zet een evenement in Mijn lijst en hangt er
 * de herinnering van de dag ervoor aan. Wat ze niet doet: een plaats reserveren,
 * een ticket kopen of iemand laten weten dat je komt. De bel in de balk opent de
 * meldingen, waar je een hele categorie volgt.
 */
export default function KalenderScreen() {
  const router = useTabRouter();
  const layout = useLayout();
  const { locale, viewer, bootstrap } = useApp();
  // Enkel wanneer de server met Burgieclan gekoppeld is; zie `abilities.planning`.
  const planningAvailable = viewer !== null && bootstrap?.abilities?.planning === true;
  // Uitgelogd staat de planning er ook, en opent de kalender erop: met de vraag
  // om eerst in te loggen, zodat je weet dat je er je lessenrooster in krijgt.
  const planningTab = viewer === null || planningAvailable;

  // `week=1` (van Home): de planning in de week, en met `les` meteen die les open.
  const params = useLocalSearchParams<{ tab?: string; n?: string; week?: string; les?: string }>();
  const focus = useMemo(
    () => (params.week === '1' && params.n ? { session: params.les, nonce: params.n } : null),
    [params.week, params.n, params.les],
  );
  const [chosen, setChosen] = useState<Tab | null>(() =>
    params.tab === 'planning' || params.tab === 'agenda' || params.tab === 'mijn' ? params.tab : null,
  );
  useTabParam<Tab>(params.tab, ['planning', 'agenda', 'mijn'], setChosen, params.n);
  const fallback: Tab = planningTab ? 'planning' : 'agenda';
  const allowed = (option: Tab | null) =>
    option !== null && !(option === 'planning' && !planningTab) && !(option === 'mijn' && !viewer);
  const tab: Tab = chosen !== null && allowed(chosen) ? chosen : fallback;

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

  const planning = tab === 'planning';
  const mine = tab === 'mijn';
  const agenda = tab === 'agenda' && view === 'agenda';
  useTrackView(planning ? null : mine ? 'kalender:mijn' : agenda ? 'kalender:evenementen:agenda' : 'kalender:evenementen');

  const range = agenda
    ? { from: `${addDays(agendaStart, -1)}T00:00:00.000Z`, to: `${addDays(agendaEnd, 2)}T00:00:00.000Z` }
    : null;
  const resource = useResource(
    'kalender',
    () => fetchCalendar(locale, { interesse: mine, van: range?.from, tot: range?.to }),
    `${locale}:${mine ? 'mijn' : ''}:${range ? `${range.from}-${range.to}` : 'nu'}`,
    !planning,
  );

  /**
   * De ster meteen omzetten en pas daarna verversen. Wachten op het rondje zou
   * betekenen dat een tik op een trage verbinding een seconde lang niets lijkt te
   * doen, en dan tikt iedereen twee keer.
   */
  const toggleInterest = (id: string, next: boolean) => {
    void setEventInterest(id, next)
      .catch(() => undefined)
      .then(() => resource.reload());
  };
  const interest = (event: AppCalendarEvent) => (viewer ? (next: boolean) => toggleInterest(event.id, next) : undefined);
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
  const dayEvents = events
    .filter((event) => eventDayKeys(event).includes(day))
    .map((event) => ({
      event,
      // Bij een reeks het moment van die dag, niet het eerstvolgende.
      at: event.moments?.find((moment) => dayKeyOf(moment.start) === day)?.start,
    }));

  const title = t('Kalender', 'Calendar');
  // Op een tablet niet breder dan een leeskolom: een segmented control of een
  // agenda over 1100 pt leest niet meer als één ding.
  const readable = layout.regular ? { maxWidth: layout.readingWidth } : null;
  // Twee evenementen naast elkaar zodra er voor elk genoeg plaats is (een tablet).
  const listWidth = layout.regular ? Math.min(layout.width - 2 * layout.inset, layout.dashboardWidth) : 0;
  const columns = listWidth >= 2 * MIN_EVENT_WIDTH + ROW_GAP ? 2 : 1;

  const tabs = (
    <SegmentedControl<Tab>
      accessibilityLabel={title}
      value={tab}
      onChange={setChosen}
      segments={[
        ...(planningTab ? [{ value: 'planning' as const, label: 'Planning' }] : []),
        { value: 'agenda' as const, label: t('Evenementen', 'Events') },
        ...(viewer ? [{ value: 'mijn' as const, label: t('Mijn lijst', 'My list') }] : []),
      ]}
    />
  );
  const bell = viewer ? (
    <GlassButton
      icon={Bell}
      accessibilityLabel={t('Meldingen instellen', 'Notification settings')}
      onPress={() => router.push('/meldingen')}
    />
  ) : undefined;

  // De planning heeft in de week haar eigen verticale scroll (de uren van de dag)
  // en tekent de kop zelf.
  if (planning) {
    if (viewer) {
      return (
        <PlanningView
          locale={locale}
          focus={focus}
          title={title}
          right={bell}
          tabs={tabs}
          onOpenEvent={(id) => router.push(`/evenement/${id}`)}
          onOpenCourse={(id) => router.push(`/vak/${id}`)}
          onOpenStudies={() => router.push({ pathname: '/studies', params: { tab: 'blokken' } })}
        />
      );
    }
    return (
      <GlassScroll
        title={title}
        size="large"
        back={false}
        width="dashboard"
        headChildren={<View style={[styles.head, readable]}>{tabs}</View>}
        contentContainerStyle={styles.content}
      >
        <Card style={readable}>
          <Text style={styles.loginTitle}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.loginBody}>
            {t('Daarna kan je je lessenrooster van KU Leuven importeren, en zie je hier je lessen naast de evenementen van VTK.', 'Then you can import your KU Leuven timetable and see your classes here next to the VTK events.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  const switcher = (
    <SegmentedControl<Weergave>
      size="small"
      accessibilityLabel={t('Weergave', 'View')}
      value={view}
      onChange={(next) => {
        setView(next);
        setSelectedDay(null);
      }}
      segments={[
        { value: 'lijst', label: t('Lijst', 'List') },
        { value: 'agenda', label: 'Agenda' },
      ]}
    />
  );

  const headExtra = mine ? (
    resource.data ? (
      <Text style={styles.headNote}>
        {events.length === 0
          ? t('Nog niets aangeduid', 'Nothing marked yet')
          : events.length === 1
            ? t('1 evenement aangeduid', '1 event marked')
            : t(`${events.length} evenementen aangeduid`, `${events.length} events marked`)}
      </Text>
    ) : null
  ) : agenda ? (
    <>
      {switcher}
      <View style={styles.agendaNav}>
        <IconButton
          icon={ChevronLeft}
          size={36}
          accessibilityLabel={t('Vorige weken', 'Previous weeks')}
          onPress={() => setPage(page - 1)}
        />
        <Text style={styles.rangeLabel} numberOfLines={1}>
          {shortRange(agendaStart, agendaEnd, locale)}
        </Text>
        <IconButton
          icon={ChevronRight}
          size={36}
          accessibilityLabel={t('Volgende weken', 'Next weeks')}
          onPress={() => setPage(page + 1)}
        />
      </View>
      <AgendaGrid
        start={agendaStart}
        today={today}
        selected={day}
        counts={counts}
        locale={locale}
        onSelect={setSelectedDay}
      />
    </>
  ) : (
    <>
      {switcher}
      <Text style={styles.headNote}>{t('Vanaf vandaag', 'From today')}</Text>
    </>
  );

  let body: React.ReactNode;
  if (resource.loading && !resource.data) {
    body = <Loading label={t('Kalender ophalen', 'Loading calendar')} />;
  } else if (!resource.data) {
    body = <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;
  } else if (agenda) {
    body = (
      <View style={styles.group}>
        <DayTitle day={day} today={today} locale={locale} count={dayEvents.length} />
        {dayEvents.length === 0 ? (
          <Text style={styles.hint}>{t('Niets gepland op deze dag.', 'Nothing planned on this day.')}</Text>
        ) : (
          <EventGrid columns={columns}>
            {dayEvents.map(({ event, at }) => (
              <EventRow
                key={event.id}
                event={event}
                at={at}
                locale={locale}
                onPress={() => open(event)}
                onToggleInterest={interest(event)}
                style={styles.fill}
              />
            ))}
          </EventGrid>
        )}
      </View>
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
    body = (
      <EventGrid columns={columns} gap={SPACING.lg}>
        {events.map((event) => (
          <MyEventCard
            key={event.id}
            event={event}
            today={today}
            locale={locale}
            onPress={() => open(event)}
            onTickets={event.ticketSlug ? () => router.push(`/ticket/${event.ticketSlug}`) : undefined}
            onToggleInterest={interest(event)}
            style={styles.fill}
          />
        ))}
      </EventGrid>
    );
  } else {
    body = (
      <>
        {days.map((group) => (
          <View key={group.key} style={styles.group}>
            <DayTitle day={group.key} today={today} locale={locale} />
            <EventGrid columns={columns}>
              {group.items.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  at={event.moments?.find((moment) => dayKeyOf(moment.start) === group.key)?.start}
                  locale={locale}
                  onPress={() => open(event)}
                  onToggleInterest={interest(event)}
                  style={styles.fill}
                />
              ))}
            </EventGrid>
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
    <GlassScroll
      title={title}
      size="large"
      back={false}
      width="dashboard"
      right={bell}
      headChildren={
        <View style={[styles.head, readable]}>
          {tabs}
          {headExtra}
        </View>
      }
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {body}
    </GlassScroll>
  );
}

/**
 * Evenementen onder elkaar, of op een tablet twee naast elkaar. Rij per rij en
 * niet kolom per kolom: zo leest de volgorde van links naar rechts, en zijn twee
 * evenementen naast elkaar even hoog (`flexGrow` in hun `style`).
 */
function EventGrid({
  columns,
  gap = ROW_GAP,
  children,
}: {
  columns: number;
  gap?: number;
  children: React.ReactNode;
}) {
  const items = Children.toArray(children);
  if (columns < 2) return <View style={{ gap }}>{items}</View>;
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap }}>
      {rows.map((row, index) => (
        <View key={index} style={[styles.gridRow, { gap }]}>
          {Array.from({ length: columns }, (_, column) => {
            const item = row[column];
            return (
              <View key={isValidElement(item) && item.key != null ? item.key : `leeg-${column}`} style={styles.gridCell}>
                {item ?? null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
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
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  head: { gap: SPACING.md },
  group: { gap: ROW_GAP },
  gridRow: { flexDirection: 'row', alignItems: 'stretch' },
  gridCell: { flex: 1, minWidth: 0 },
  fill: { flexGrow: 1 },

  headNote: { ...TYPE.footnote, color: COLORS.muted },
  agendaNav: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  rangeLabel: { ...TYPE.headline, flex: 1, textAlign: 'center', color: COLORS.strong, fontVariant: ['tabular-nums'] },

  dayTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  dayTitleText: { ...TYPE.title3, color: COLORS.ink },
  dayTitleDetail: { ...TYPE.footnote, flexShrink: 1, fontFamily: FONTS.medium, color: COLORS.muted, textAlign: 'right' },
  hint: { ...TYPE.subhead, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  loginTitle: { ...TYPE.headline, color: COLORS.ink },
  loginBody: { ...TYPE.bodyText, color: COLORS.body },
  footer: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.xs },
});
