import { useScrollToTop } from 'expo-router';
import { Sandwich } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import type {
  AppCalendarEvent,
  AppLocale,
  AppMyOrder,
  AppPublication,
  AppTheokotSession,
  AppTodayTask,
} from '../api/contract';
import { mediaUrl } from '../api/client';
import { fetchCalendar, fetchMedia, fetchMyTickets, fetchTheokot, fetchToday } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AlmaToday } from '../components/AlmaToday';
import { syncBlokReminders } from '../blokReminders';
import { syncLessonReminders } from '../lessonReminders';
import { BlokToday } from '../components/BlokToday';
import { CroppedPhoto } from '../components/CroppedPhoto';
import { ExamLine, examLineOf, useExamPromptDeclined } from '../components/ExamLine';
import { ForYouSheet } from '../components/ForYouSheet';
import { HomeShortcut } from '../components/HomeShortcut';
import { HomeSection } from '../components/HomeSection';
import { UpcomingLessonsList, useUpcomingLessons } from '../components/planning/UpcomingLessons';
import { Prose } from '../components/Prose';
import { RewardCoins } from '../components/RewardCoins';
import { ServiceList } from '../components/ServiceList';
import { SpelHome } from '../components/spel/SpelHome';
import { LibraryCard } from '../components/LibraryCard';
import { ExamsCard } from '../components/ExamsCard';
import { MagazineReader } from '../components/MagazineReader';
import { CudiPickupCard } from '../components/CudiPickupCard';
import { LinkCard, TaskCard, THEOKOT_CARD_PHOTO, THEOKOT_CARD_POSITION } from '../components/TaskCard';
import { ScreenState } from '../components/ScreenState';
import { Button, Card, Loading, StaleNotice } from '../components/ui';
import { hasWeekEvents, WEEK_DAYS, WeekHero } from '../components/WeekHero';
import { QuickLinks } from '../components/QuickLinks';
import { TrainCard } from '../components/TrainCard';
import { TicketZoom } from './tab-tickets';
import { useForYouShown, type ForYouKey } from '../homeLayout';
import { formatDayShort, formatTime, formatVouchers } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { displayStart, eventDayKeys } from '../moments';
import { addDays } from '../planning/grid';
import { capital } from '../components/planning/BlokForms';
import { askPushOnce } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { IS_NAVY } from '../theme/mode';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';
import { TWO_COLUMNS_MIN, useScreenSize, useWide } from '../layout';
import { useKeepFresh } from '../useKeepFresh';

/** Zoveel evenementen staan er onder "Ook binnenkort"; de rest staat in Kalender. */
const MAX_LATER = 30;
/** Zo ver kijkt "Ook binnenkort" vooruit. */
const AHEAD_DAYS = 60;
/**
 * Zo ver kijkt de kop vooruit: is er deze week niets, dan springt de strook naar de
 * week van het volgende evenement (na de blok in januari is dat pas februari), en
 * komt er binnen deze tijd niets, dan is de kop enkel je naam en de knoppen.
 */
const HERO_AHEAD_DAYS = 120;

/**
 * Home: **vandaag**.
 *
 * Dit scherm beantwoordt de twee vragen waarmee iemand de app opent: *wat is er
 * open* en *wat wacht er op mij*, en daarnaast wat VTK deze week doet.
 *
 * De opbouw is voorstel G.1 van november 2026, "geel vlak". De volgorde ligt vast:
 *
 * - bovenaan een geel vlak met het logo, je naam en je bonnetjes, "Deze week bij
 *   VTK", een strook met de komende zeven dagen en de evenementen van de gekozen
 *   dag als kaarten die je opzij veegt (`WeekHero`);
 * - Theokot, cudi en 't ElixIr als drie witte tegels met hun logo (`ServiceList`);
 * - je lessen in één kaart (`UpcomingLessonsList`), voor wie een lessenrooster
 *   koppelde. **Daar staat enkel les**: broodjes en shiften horen onder "Voor jou";
 * - "Voor jou" als witte kaarten (`TaskCard`), en altijd je favoriete bib met
 *   hoe vol ze nu zit (`LibraryCard`), die opent in KURT. De volgorde van de
 *   blokken daarin kies je zelf, en je kan er verbergen (december 2026, `src/homeLayout.ts`). De broodjes
 *   staan er enkel bij een open verkoop of een bestelling, het Bakske tien dagen,
 *   en "Toon ticket" zet de QR meteen groot (`TicketZoom`);
 * - de vier Alma's op campus Arenberg (`AlmaToday`);
 * - "Ook binnenkort": de evenementen vanaf morgen als schuiflijst. Wat de kop
 *   vandaag al toont, staat hier niet nog eens;
 * - "Spelen": het weetje van de dag, de quiz en de spelletjes (`SpelHome`,
 *   december 2026);
 * - "Snel naar", met de tegels die je zelf kiest (`QuickLinks`).
 *
 * Tot dan (voorstel F1) opende Home met een foto over de volle breedte die om de
 * zeven seconden doorschoof. Geel is hier meer dan een accent; dat is een keuze
 * voor dit ene scherm en geen nieuwe regel voor de rest van de app.
 */
export default function HomeScreen() {
  // Breed staan de delen onder de kop in twee kolommen (`src/layout.ts`).
  const wide = useWide();
  const columnWidth = useScreenSize().width;
  const twoColumns = wide && columnWidth >= TWO_COLUMNS_MIN;
  // Een tik op de tab waar je al staat, scrolt naar boven.
  const topRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(topRef);
  const router = useTabRouter();
  const { locale, viewer, bootstrap, refresh: refreshApp } = useApp();
  const resource = useResource('vandaag', () => fetchToday(locale), locale);
  const planningOn = Boolean(viewer) && bootstrap?.abilities?.planning === true;
  const upcoming = useUpcomingLessons(locale, planningOn);

  // Vandaag op de klok van de server: een telefoon die op de verkeerde dag staat,
  // zou anders een andere week tonen.
  const day = todayKey(resource.data ? new Date(resource.data.now) : new Date());
  // De evenementen van de komende twee maanden: de week voor de strook, de rest
  // voor "Ook binnenkort". `/vandaag` geeft er enkel de eerstvolgende tien; met een
  // drukke week viel de rest van de strook weg, en de schuiflijst stopte na acht.
  const week = useResource(
    'home-week',
    () => fetchCalendar(locale, { tot: addDays(day, Math.max(WEEK_DAYS, HERO_AHEAD_DAYS)) }),
    `${locale}:${day}`,
  );

  // Het nieuwste Bakske, voor de kaart onder "Voor jou". Dezelfde cache als het
  // mediascherm, dus wie daarna naar Media gaat, wacht niet.
  const media = useResource('media', () => fetchMedia(locale), locale);
  const bakske = media.data?.publications.find((item) => item.kind === 'bakske') ?? null;
  const [reading, setReading] = useState<{ publication: AppPublication; page: number } | null>(null);

  // Het broodje van de week, voor de ene kaart naar de broodjes. Dezelfde cache
  // als het broodjesscherm; enkel met een login, want `/theokot` vraagt er een.
  const theokot = useResource('theokot', () => fetchTheokot(locale), locale, Boolean(viewer));
  const weeklySpecial = weeklySpecialLine(theokot.data?.sessions ?? []);
  // Je tickets, enkel wanneer er een onder "Voor jou" staat: "Toon ticket" opent de QR
  // dan meteen. Dezelfde cache als Mijn tickets.
  const hasTicketTask = Boolean(resource.data?.tasks.some((task) => task.kind === 'ticket'));
  const myTickets = useResource(
    'mijn-tickets',
    () => fetchMyTickets(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    Boolean(viewer) && hasTicketTask,
  );
  useKeepFresh(resource.reload, week.reload, theokot.reload, myTickets.reload, upcoming.resource.reload);
  const [zoomed, setZoomed] = useState<{ order: AppMyOrder; index: number } | null>(null);

  const { shown: forYouShown } = useForYouShown();
  const [arranging, setArranging] = useState(false);

  const openMagazine = (item: AppPublication) => {
    if (item.pages?.length) setReading({ publication: item, page: 0 });
    else if (item.url) void WebBrowser.openBrowserAsync(item.url);
  };

  // Eén keer vanzelf om meldingen vragen, zodra je ingelogd op Home staat (`push.ts`).
  const viewerId = viewer?.id ?? null;
  useEffect(() => {
    if (viewerId) void askPushOnce();
  }, [viewerId]);

  // Vanaf morgen: wat vandaag gebeurt, staat al in de kop.
  const later = useMemo(
    () =>
      [...(week.data?.events ?? resource.data?.upcomingEvents ?? [])]
        .filter((event) => {
          const key = dayKeyOf(displayStart(event));
          return key > day && key <= addDays(day, AHEAD_DAYS);
        })
        .sort((a, b) => displayStart(a).localeCompare(displayStart(b)))
        .slice(0, MAX_LATER),
    [week.data, resource.data, day],
  );

  // In de blok: je examens als lijn in de kop, wanneer er die week niets van VTK
  // is (`WeekHero` beslist dat). De eindhalte is de eerste dag dat VTK weer iets doet.
  const planning = planningOn ? upcoming.resource.data : null;
  // De meldingen van je blokkalender lopen maar enkele dagen vooruit; Home vult ze aan,
  // ook als "Vandaag blokken" er niet staat.
  const block = planning?.block;
  useEffect(() => {
    if (block) syncBlokReminders(block);
  }, [block]);
  useEffect(() => {
    if (planning) syncLessonReminders(planning);
  }, [planning]);
  // "Nee bedankt" onder de vraag om je examens: dan deze examenperiode niet meer vragen.
  const [examPromptDeclined, declineExamPrompt] = useExamPromptDeclined(day);
  const examLine = useMemo(() => {
    if (!planning?.available) return null;
    const eventDays = (week.data?.events ?? []).flatMap((event) => eventDayKeys(event));
    return examLineOf(planning.block?.exams, day, eventDays, examPromptDeclined);
  }, [planning, week.data, day, examPromptDeclined]);

  if (resource.loading) return <Loading label={t('VTK openen', 'Open VTK')} />;
  if (!resource.data) {
    // Met de kop erbij: anders staat er enkel een fout onder de statusbalk.
    return <ScreenState title="VTK Leuven" resource={resource} />;
  }

  const today = resource.data;
  const greeting = today.greetingName ? t(`Dag ${today.greetingName}`, `Hi ${today.greetingName}`) : 'VTK Leuven';
  // Tot de week binnen is, de eerstvolgende evenementen van `/vandaag`.
  const weekEvents = week.data?.events ?? today.upcomingEvents;

  /** Rechtsboven op het geel: je eigen snelknop en je bonnetjes. */
  const actions = viewer ? (
    <View style={styles.headActions}>
      {/* Een snelknop die je zelf kiest (lang drukken); tot eind november 2026
          was dit "Code scannen", en dat werd niet gebruikt. */}
      <HomeShortcut />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(
          `Bonnetjes, ${formatVouchers(today.vouchers ?? 0, locale)} openstaand`,
          `Vouchers, ${formatVouchers(today.vouchers ?? 0, locale)} available`,
        )}
        onPress={() => router.push('/bonnetjes')}
        hitSlop={6}
        style={({ pressed }) => [styles.pill, pressed && styles.pressedHead]}
      >
        <RewardCoins
          display={formatVouchers(today.vouchers ?? 0, locale)}
          label={t(`${formatVouchers(today.vouchers ?? 0, locale)} bonnetjes`, `${formatVouchers(today.vouchers ?? 0, locale)} vouchers`)}
          onDark
        />
      </Pressable>
    </View>
  ) : undefined;

  // Eén kaart voor het Theokot, enkel wanneer er iets te doen is: een verkoopdag die
  // open staat, of een bestelling die de server als taak stuurt (klaar om af te halen,
  // voor morgen). Zonder verkoop staat het Theokot onder "Snel naar".
  const theokotTask = today.tasks.some((task) => task.kind === 'theokot-order' || task.kind === 'theokot-pickup');
  const sandwich = orderedSandwich(theokot.data?.sessions ?? [], locale);
  const theokotOpen = (theokot.data?.sessions ?? []).some((session) => session.window === 'OPEN');
  const forYou: Record<ForYouKey, React.ReactNode> = {
    // In de blok: wat je vandaag wou doen, en hoe ver je zit met je dagdoel.
    blok: planningOn && viewer ? <BlokToday locale={locale} resource={upcoming.resource} userId={viewer.id} showExam={hasWeekEvents(weekEvents, day)} /> : null,
    // Wie van je groepen vandaag of morgen examen heeft, en wie jou succes wenste.
    examens: <ExamsCard />,
    // Op vrijdag naar huis en in het weekend terug: de volgende vier treinen.
    trein: <TrainCard />,
    broodjes:
      theokotOpen || theokotTask || sandwich ? (
        <LinkCard
          title={sandwich?.title ?? t('Bestel een broodje', 'Order a sandwich')}
          detail={
            sandwich?.detail ??
            weeklySpecial ??
            t('Bij het Theokot, af te halen met je studentenkaart.', 'At the Theokot, pick up with your student card.')
          }
          icon={Sandwich}
          photo={THEOKOT_CARD_PHOTO}
          photoPosition={THEOKOT_CARD_POSITION}
          external={false}
          onPress={() => router.push('/broodjes')}
        />
      ) : null,
    taken: [
      // Je afhaaluur bij de cursusdienst, de dag ervoor en de dag zelf.
      viewer ? <CudiPickupCard key="cudi" /> : null,
      ...today.tasks
        .filter((task) => task.kind !== 'theokot-order' && task.kind !== 'theokot-pickup')
        // Eén kaart per evenement, ook met meerdere tickets: een oudere site stuurde er een per ticket.
        .filter(
          (task, index, all) =>
            task.kind !== 'ticket' ||
            all.findIndex((other) => other.kind === 'ticket' && other.title === task.title && other.at === task.at) === index,
        )
        .map((task, index) => {
          // "Toon ticket" zet de QR meteen over het hele scherm, als de tickets er al zijn.
          const order = task.kind === 'ticket' ? orderForTask(myTickets.data ?? [], task) : null;
          return (
            <TaskCard
              key={`${task.kind}-${task.at ?? index}`}
              task={task}
              onPress={order ? () => setZoomed({ order, index: 0 }) : undefined}
            />
          );
        }),
    ],
    bakske:
      bakske && isRecent(bakske.publishedAt) ? (
        <LinkCard
          title={t('Het nieuwste bakske', 'The latest Bakske')}
          detail={bakske.issue ?? bakske.title}
          photo={bakske.coverUrl ? { uri: mediaUrl(bakske.coverUrl) as string } : null}
          page
          external={!bakske.pages?.length}
          onPress={() => openMagazine(bakske)}
        />
      ) : null,
    // Je favoriete bib en hoe vol ze nu zit; een tik opent ze in KURT.
    bib: <LibraryCard />,
  };

  // De delen onder de kop, als blokken: op een telefoon onder elkaar in deze
  // volgorde, breed (app.vtk.be, een tablet liggend) in twee kolommen.
  const lessonsPart = (
      <>
        {/* Je volgende lessen, voor wie een lessenrooster koppelde. Zonder
            rooster of zonder komende lessen tekent dit niets. */}
        <UpcomingLessonsList
          upcoming={upcoming}
          onOpen={(uid) =>
            // Altijd Planning in de week, ook wie Kalender op Evenementen liet staan.
            router.push({
              pathname: '/kalender',
              params: { tab: 'planning', week: '1', n: String(Date.now()), les: uid ?? '', deadline: '' },
            })
          }
          onDeadline={(id) =>
            router.push({ pathname: '/kalender', params: { tab: 'planning', week: '1', n: String(Date.now()), les: '', deadline: id } })
          }
        />
      </>
  );
  const forYouPart = (
      <>
        {/* Wat op jou wacht, tussen je lessen en de Alma's: na "wat heb ik nu"
            komt "wat moet ik nog doen". De volgorde kies je zelf (`src/homeLayout.ts`). */}
        <HomeSection
          title={t('Voor jou', 'For you')}
          link={{
            label: t('Aanpassen', 'Edit'),
            accessibilityLabel: t('Voor jou aanpassen', 'Edit For you'),
            onPress: () => setArranging(true),
          }}
        >
          <View style={styles.stack}>
            {forYouShown.map((key) => (
              <Fragment key={key}>{forYou[key]}</Fragment>
            ))}
          </View>
          <ForYouSheet visible={arranging} onClose={() => setArranging(false)} />
        </HomeSection>
      </>
  );
  const almaPart = (
      <>
        {/* De Alma's op campus: open of niet, en wat er warm op het menu staat. */}
        <AlmaToday />
      </>
  );
  const announcePart = (
      <>
        {today.announcement ? (
          <View style={styles.block}>
            <Card featured>
              <Text style={styles.cardTitle}>{today.announcement.title}</Text>
              <Prose>{today.announcement.body}</Prose>
              {today.announcement.ctaUrl ? (
                <Button
                  label={today.announcement.ctaLabel ?? t('Meer weten', 'Learn more')}
                  variant="ghost"
                  onPress={() =>
                    void WebBrowser.openBrowserAsync(today.announcement!.ctaUrl as string)
                  }
                />
              ) : null}
            </Card>
          </View>
        ) : null}
      </>
  );
  const laterPart = (
      <>
        {later.length > 0 ? (
          <HomeSection
            title={t('Ook binnenkort', 'Coming up')}
            bleed
            link={{
              label: t('Kalender', 'Calendar'),
              accessibilityLabel: t('Naar de evenementen in de kalender', 'To the events in the calendar'),
              // Het tabblad Evenementen, en niet de planning waarop Kalender opent.
              onPress: () => router.push({ pathname: '/kalender', params: { tab: 'agenda', n: String(Date.now()) } }),
            }}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.laterList}
            >
              {later.map((event) => (
                <LaterCard
                  key={event.id}
                  event={event}
                  today={day}
                  locale={locale}
                  onPress={() => router.push(`/evenement/${event.id}`)}
                />
              ))}
            </ScrollView>
          </HomeSection>
        ) : null}
      </>
  );
  const spelPart = (
      <>
        <SpelHome />
      </>
  );
  const quickPart = (
      <>
        <QuickLinks
          onOpen={(route) => {
            // `/studies?tab=cudi`: de query als parameter, anders komt het vraagteken in het pad.
            const [pathname, query] = route.split('?');
            router.push(query ? { pathname, params: Object.fromEntries(new URLSearchParams(query)) } : pathname);
          }}
          mediaCover={bakske?.coverUrl ? mediaUrl(bakske.coverUrl) : null}
        />
      </>
  );
  const loginPart = (
      <>
        {!viewer ? (
          <View style={styles.block}>
            <Card featured>
              <Text style={styles.cardTitle}>{t('Log in met je VTK-account', 'Log in with your VTK account')}</Text>
              <Text style={styles.cardBody}>
                {t(
                  'Zonder inloggen kan je alles lezen. Broodjes, tickets, je bonnetjes en je shiften vragen een account; hetzelfde als op de site, KU Leuven-login inbegrepen.',
                  'You can read everything without logging in. Sandwiches, tickets, your vouchers and your shifts need an account; the same one as on the website, KU Leuven login included.',
                )}
              </Text>
              <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
            </Card>
          </View>
        ) : null}
      </>
  );

  return (
    <View style={styles.root}>
      <ScrollView ref={topRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={resource.refreshing}
            tintColor={COLORS.strong}
            onRefresh={() => {
              void resource.refresh();
              void week.reload();
              void upcoming.resource.reload();
              void media.reload();
              void theokot.reload();
              void refreshApp();
            }}
          />
        }
      >
        <View style={styles.overscroll} />
        <WeekHero
          events={weekEvents}
          today={day}
          locale={locale}
          greeting={greeting}
          actions={actions}
          quiet={
            examLine ? (
              <ExamLine
                data={examLine}
                onDecline={declineExamPrompt}
                onOpenBlok={() =>
                  router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } })
                }
              />
            ) : undefined
          }
          onOpen={(id) => router.push(`/evenement/${id}`)}
        />

        {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

        {today.services.length > 0 ? (
          <View style={styles.services}>
            <ServiceList services={today.services} locale={locale} />
          </View>
        ) : null}

        {twoColumns ? (
          <>
            <View style={styles.columns}>
              <View style={styles.columnMain}>
                {lessonsPart}
                {forYouPart}
                {announcePart}
              </View>
              <View style={styles.columnSide}>
                {almaPart}
                {spelPart}
                {quickPart}
              </View>
            </View>
            {laterPart}
            {loginPart}
          </>
        ) : (
          <>
            {lessonsPart}
            {forYouPart}
            {almaPart}
            {announcePart}
            {laterPart}
            {spelPart}
            {quickPart}
            {loginPart}
          </>
        )}

        <TabBarSpacer />
      </ScrollView>

      <TicketZoom enlarged={zoomed} locale={locale} onClose={() => setZoomed(null)} />

      <MagazineReader
        publication={reading?.publication ?? null}
        page={reading?.page ?? null}
        onPageChange={(page) => setReading((current) => (current ? { ...current, page } : current))}
        onClose={() => setReading(null)}
      />
    </View>
  );
}

/** Zo lang staat het nieuwste Bakske onder "Voor jou"; daarna staat het enkel nog onder Media. */
const BAKSKE_DAYS = 10;

/** Of een editie de voorbije `BAKSKE_DAYS` dagen verscheen. Een oudere server stuurt geen datum: dan wel. */
function isRecent(publishedAt: string | null | undefined): boolean {
  if (!publishedAt) return true;
  const at = Date.parse(publishedAt);
  return Number.isNaN(at) || Date.now() - at < BAKSKE_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * De bestelling achter een taak "Toon ticket". De taak draagt geen id, wel de titel
 * en het begin van het evenement; die volstaan. Zonder treffer opent de kaart Tickets.
 */
function orderForTask(orders: AppMyOrder[], task: AppTodayTask): AppMyOrder | null {
  if (!task.at) return null;
  const at = Date.parse(task.at);
  const sameTime = orders.filter((order) => Date.parse(order.event.startsAt) === at && order.tickets.length > 0);
  return sameTime.find((order) => order.event.title === task.title) ?? (sameTime.length === 1 ? sameTime[0] : null);
}

/**
 * Wat je bestelde en nog moet afhalen, voor de kaart van het Theokot: wat, welke dag en tussen welke
 * uren. Tot december 2026 stond er ook na je bestelling nog "Bestel een broodje".
 */
function orderedSandwich(sessions: AppTheokotSession[], locale: AppLocale): { title: string; detail: string } | null {
  const now = Date.now();
  const session = [...sessions]
    .sort((a, b) => a.pickupStart.localeCompare(b.pickupStart))
    .find(({ order, pickupEnd }) => {
      const count = order?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
      // Afgehaald of niet opgedaagd is voorbij, en wat je allemaal vrijgaf, is niet meer van jou.
      return order && order.status !== 'PICKED_UP' && order.status !== 'NO_SHOW' && count > (order.releasedCount ?? 0) && Date.parse(pickupEnd) > now;
    });
  if (!session?.order) return null;
  const { lines } = session.order;
  const one = lines.reduce((sum, line) => sum + line.quantity, 0) === 1;
  const key = dayKeyOf(session.pickupStart);
  const today = todayKey();
  const day = key === today ? t('vandaag', 'today') : key === addDays(today, 1) ? t('morgen', 'tomorrow') : formatDayShort(session.pickupStart, locale);
  const ready = Date.parse(session.pickupStart) <= now;
  return {
    title: ready
      ? one ? t('Je broodje ligt klaar', 'Your sandwich is ready') : t('Je broodjes liggen klaar', 'Your sandwiches are ready')
      : one ? t('Je broodje is besteld', 'Your sandwich is ordered') : t('Je broodjes zijn besteld', 'Your sandwiches are ordered'),
    // De uren eerst: een lange naam wordt achteraan afgekapt.
    detail: `${capital(day)} ${formatTime(session.pickupStart, locale)} - ${formatTime(session.pickupEnd, locale)}, ${lines.map((line) => `${line.quantity}x ${line.name}`).join(', ')}`,
  };
}

/**
 * "Broodje van de week: ..." van de eerstvolgende verkoopdag die er een heeft en
 * nog niet voorbij is, of `null`. Staat het er in de naam zelf al bij, dan niet
 * nog eens.
 */
function weeklySpecialLine(sessions: AppTheokotSession[]): string | null {
  const session =
    sessions.find((item) => item.weeklySpecialName && item.window !== 'CLOSED') ??
    sessions.find((item) => item.weeklySpecialName);
  const name = session?.weeklySpecialName?.trim();
  if (!name) return null;
  if (/^(broodje van de week|sandwich of the week)/i.test(name)) return name;
  return t(`Broodje van de week: ${name}`, `Sandwich of the week: ${name}`);
}

/** Een evenement in "Ook binnenkort": de affiche met de dag in het geel erop, daaronder wat en wanneer. */
function LaterCard({
  event,
  today,
  locale,
  onPress,
}: {
  event: AppCalendarEvent;
  today: string;
  locale: AppLocale;
  onPress: () => void;
}) {
  const start = displayStart(event);
  const key = dayKeyOf(start);
  const badge = (key === addDays(today, 1) ? t('Morgen', 'Tomorrow') : formatDayShort(start, locale))
    .replace(/\./g, '')
    .toUpperCase();
  const meta = [event.allDay ? null : formatTime(start, locale), event.location].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[event.title, badge.toLowerCase(), meta].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.later, pressed && styles.pressed]}
    >
      <View style={styles.laterPhoto}>
        <CroppedPhoto source={event.imageUrl ? { uri: event.imageUrl } : null} crop={event.imageCrop} kind="focus" transition={120} />
        <View style={styles.laterBadge}>
          <Text style={styles.laterBadgeText}>{badge}</Text>
        </View>
      </View>
      <Text style={styles.laterTitle} numberOfLines={1}>
        {event.title}
      </Text>
      {meta ? (
        <Text style={styles.laterMeta} numberOfLines={1}>
          {meta}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  scroll: { flex: 1 },
  content: { paddingBottom: SPACING.xxl },
  // Vangt het omlaag trekken op iOS op: daar verschijnt dan de kleur van de kop in plaats van papier.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },

  headActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: RADIUS.pill,
    // Een navy pil op het geel; op de navy kop een licht waas, met dezelfde witte tekst.
    backgroundColor: IS_NAVY ? HEAD.wash : COLORS.band,
  },
  pressedHead: { opacity: 0.7 },

  services: { marginTop: SPACING.xl - 4, paddingHorizontal: SPACING.lg },
  // Breed: links wat op jou wacht, rechts de Alma, spelen en snel naar.
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  columnMain: { flex: 3, minWidth: 0 },
  columnSide: { flex: 2, minWidth: 0 },
  stack: { gap: 10 },
  block: { marginTop: SPACING.xl + 2, paddingHorizontal: SPACING.lg },
  pressed: { opacity: 0.7 },

  laterList: { gap: SPACING.md, paddingHorizontal: SPACING.lg },
  later: { width: 200, gap: 4 },
  laterPhoto: {
    height: 128,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.paper2,
    marginBottom: 4,
  },
  laterBadge: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: COLORS.yellow,
  },
  laterBadgeText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.3, color: COLORS.onYellow },
  laterTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, paddingHorizontal: 2 },
  laterMeta: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: 2 },

  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  cardBody: { ...TYPE.body, color: COLORS.body },
});
