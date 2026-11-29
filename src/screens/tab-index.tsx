import { Image } from 'expo-image';
import { ExternalLink } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AppCalendarEvent, AppLocale, AppPublication } from '../api/contract';
import { mediaUrl } from '../api/client';
import { fetchCalendar, fetchMedia, fetchToday } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AlmaToday } from '../components/AlmaToday';
import { Columns } from '../components/Columns';
import { CroppedPhoto } from '../components/CroppedPhoto';
import { GlassButton } from '../components/glass/GlassButton';
import { GlassScroll } from '../components/head';
import { HomeShortcut } from '../components/HomeShortcut';
import { HomeSection } from '../components/HomeSection';
import { Broodje } from '../components/icons/Broodje';
import { UpcomingLessonsList, useUpcomingLessons } from '../components/planning/UpcomingLessons';
import { Prose } from '../components/Prose';
import { RewardCoins } from '../components/RewardCoins';
import { ServiceList } from '../components/ServiceList';
import { KURT_URL } from '../components/planning/BlokView';
import { MagazineReader } from '../components/MagazineReader';
import { LinkCard, TaskCard, THEOKOT_CARD_PHOTO } from '../components/TaskCard';
import { Button, Card, ErrorState, Loading, StaleNotice } from '../components/ui';
import { WEEK_DAYS, WeekHero } from '../components/WeekHero';
import { formatDay, formatDayShort, formatTime, formatVouchers } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { displayStart } from '../moments';
import { addDays } from '../planning/grid';
import { askPushOnce } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Zoveel evenementen staan er onder "Ook binnenkort"; de rest staat in Kalender. */
const MAX_LATER = 30;
/** Zo ver kijkt Home vooruit: de strook toont er zeven dagen van, "Ook binnenkort" de rest. */
const AHEAD_DAYS = 60;

/**
 * Home: **vandaag**.
 *
 * Dit scherm beantwoordt de twee vragen waarmee iemand de app opent: *wat is er
 * open* en *wat wacht er op mij*, en daarnaast wat VTK deze week doet.
 *
 * Sinds Glas (eind november 2026) opent Home zoals elk tabscherm met een grote
 * titel op papier: de datum erboven en "Dag <naam>" als titel. De snelknop en je
 * bonnetjes staan als glazen knoppen rechtsboven. De volgorde ligt vast:
 *
 * - de merkkaart, het enige gele vlak van de app: "Deze week bij VTK" met de
 *   komende zeven dagen, en eronder op papier de evenementen van de gekozen dag
 *   als kaarten die je opzij veegt (`WeekHero`);
 * - de openingsuren van Theokot, cudi en 't ElixIr als gegroepeerde lijst met hun
 *   logo (`ServiceList`);
 * - je lessen in één kaart (`UpcomingLessonsList`), voor wie een lessenrooster
 *   koppelde. **Daar staat enkel les**: broodjes en shiften horen onder "Voor jou";
 * - "Voor jou" als witte kaarten (`TaskCard`), en altijd een kaart naar KURT;
 * - de vier Alma's op campus Arenberg (`AlmaToday`);
 * - "Ook binnenkort": de evenementen vanaf morgen als schuiflijst. Wat de kop
 *   vandaag al toont, staat hier niet nog eens;
 * - "Snel naar".
 *
 * Daarvoor (voorstel G.1, november 2026) stond dit alles in een geel vlak over de
 * volle breedte, met het logo; en nog daarvoor (F1) een foto die om de zeven
 * seconden doorschoof.
 *
 * Op een tablet staan de delen in kolommen (`Columns`): de merkkaart naast de
 * openingsuren en je lessen, "Voor jou" naast de Alma's, in drie kolommen
 * wanneer het breed is. Op een telefoon onder elkaar, in de volgorde hierboven.
 */
export default function HomeScreen() {
  const router = useTabRouter();
  const layout = useLayout();
  const { locale, viewer, bootstrap, refresh: refreshApp } = useApp();
  const resource = useResource('vandaag', () => fetchToday(locale), locale);
  const upcoming = useUpcomingLessons(locale, Boolean(viewer) && bootstrap?.abilities?.planning === true);

  // Vandaag op de klok van de server: een telefoon die op de verkeerde dag staat,
  // zou anders een andere week tonen.
  const day = todayKey(resource.data ? new Date(resource.data.now) : new Date());
  // De evenementen van de komende twee maanden: de week voor de strook, de rest
  // voor "Ook binnenkort". `/vandaag` geeft er enkel de eerstvolgende tien; met een
  // drukke week viel de rest van de strook weg, en de schuiflijst stopte na acht.
  const week = useResource(
    'home-week',
    () => fetchCalendar(locale, { tot: addDays(day, Math.max(WEEK_DAYS, AHEAD_DAYS)) }),
    `${locale}:${day}`,
  );

  // Het nieuwste Bakske, voor de kaart onder "Voor jou". Dezelfde cache als het
  // mediascherm, dus wie daarna naar Media gaat, wacht niet.
  const media = useResource('media', () => fetchMedia(locale), locale);
  const bakske = media.data?.publications.find((item) => item.kind === 'bakske') ?? null;
  const [reading, setReading] = useState<{ publication: AppPublication; page: number } | null>(null);
  const openMagazine = (item: AppPublication) => {
    if (item.pages?.length) setReading({ publication: item, page: 0 });
    else if (item.url) void WebBrowser.openBrowserAsync(item.url);
  };

  // Eén keer vanzelf om meldingen vragen, zodra je ingelogd op Home staat (`push.ts`).
  const viewerId = viewer?.id ?? null;
  useEffect(() => {
    if (viewerId) void askPushOnce();
  }, [viewerId]);

  // Vanaf morgen: wat vandaag gebeurt, staat al op de merkkaart.
  const later = useMemo(
    () =>
      [...(week.data?.events ?? resource.data?.upcomingEvents ?? [])]
        .filter((event) => dayKeyOf(displayStart(event)) > day)
        .sort((a, b) => displayStart(a).localeCompare(displayStart(b)))
        .slice(0, MAX_LATER),
    [week.data, resource.data, day],
  );

  if (resource.loading || !resource.data) {
    return (
      <GlassScroll title="" size="large" back={false}>
        {resource.loading ? (
          <Loading label={t('VTK openen', 'Open VTK')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const today = resource.data;
  const greeting = today.greetingName ? t(`Dag ${today.greetingName}`, `Hi ${today.greetingName}`) : 'VTK Leuven';
  const dateLine = formatDay(`${day}T12:00:00Z`, locale);
  // Tot de week binnen is, de eerstvolgende evenementen van `/vandaag`.
  const weekEvents = week.data?.events ?? today.upcomingEvents;
  const vouchers = formatVouchers(today.vouchers ?? 0, locale);

  /** Rechtsboven, in de balk: je eigen snelknop en je bonnetjes. */
  const actions = viewer ? (
    <>
      {/* Een snelknop die je zelf kiest (lang drukken); tot eind november 2026
          was dit "Code scannen", en dat werd niet gebruikt. */}
      <HomeShortcut />
      <GlassButton
        capsule
        accessibilityLabel={t(`Bonnetjes, ${vouchers} openstaand`, `Vouchers, ${vouchers} available`)}
        onPress={() => router.push('/bonnetjes')}
      >
        {/* De muntjes zijn een illustratie en houden hun geel. */}
        <RewardCoins display={vouchers} label={t(`${vouchers} bonnetjes`, `${vouchers} vouchers`)} />
      </GlassButton>
    </>
  ) : undefined;

  const brandCard = (
    <WeekHero
      key="week"
      events={weekEvents}
      today={day}
      locale={locale}
      // Op een telefoon lopen de kaarten tot tegen de rand; in een kolom niet.
      bleed={layout.regular ? 0 : layout.inset}
      onOpen={(id) => router.push(`/evenement/${id}`)}
    />
  );
  const services =
    today.services.length > 0 ? (
      <HomeSection key="services" title={t('Openingsuren', 'Opening hours')}>
        <ServiceList services={today.services} locale={locale} />
      </HomeSection>
    ) : null;
  // Je volgende lessen, voor wie een lessenrooster koppelde. Zonder rooster of
  // zonder komende lessen tekent dit niets. **Daar staat enkel les.**
  const lessons =
    upcoming.lessons.length > 0 ? (
      <UpcomingLessonsList
        key="lessons"
        upcoming={upcoming}
        onOpen={(uid) =>
          // Altijd Planning in de week, ook wie Kalender op Evenementen liet staan.
          router.push({
            pathname: '/kalender',
            params: { tab: 'planning', week: '1', n: String(Date.now()), les: uid ?? '' },
          })
        }
      />
    ) : null;

  return (
    <GlassScroll
      title={greeting}
      kicker={dateLine}
      size="large"
      back={false}
      right={actions}
      width="dashboard"
      refreshing={resource.refreshing}
      onRefresh={() => {
        void resource.refresh();
        void week.reload();
        void upcoming.resource.reload();
        void media.reload();
        void refreshApp();
      }}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {/* Breed: merkkaart, openingsuren en lessen naast elkaar. Een tablet staand:
          de merkkaart links, de uren en je lessen rechts onder elkaar. */}
      {layout.wide ? (
        <Columns>
          {brandCard}
          {services}
          {lessons}
        </Columns>
      ) : (
        <Columns max={2}>
          {brandCard}
          {services || lessons ? (
            <View key="right" style={styles.stack}>
              {services}
              {lessons}
            </View>
          ) : null}
        </Columns>
      )}

      <Columns>
        {/* Wat op jou wacht, na je lessen: na "wat heb ik nu" komt "wat moet ik nog
            doen". Onderaan altijd KURT, voor een bibplaats. */}
        <HomeSection key="tasks" title={t('Voor jou', 'For you')}>
          <View style={styles.cards}>
            {today.tasks.map((task, index) => (
              <TaskCard key={`${task.kind}-${task.at ?? index}`} task={task} />
            ))}
            {/* De broodjes staan hier altijd, tenzij er al een taak over je
                broodje staat. Niet meer onder "Snel naar": twee keer is één te veel. */}
            {today.tasks.some((task) => task.kind === 'theokot-order' || task.kind === 'theokot-pickup') ? null : (
              <LinkCard
                title={t('Broodjes bestellen', 'Order sandwiches')}
                detail={t('Bij het Theokot, af te halen met je studentenkaart.', 'At the Theokot, pick up with your student card.')}
                icon={Broodje}
                photo={THEOKOT_CARD_PHOTO}
                external={false}
                onPress={() => router.push('/broodjes')}
              />
            )}
            {bakske ? (
              <LinkCard
                title={t('Het nieuwste bakske', 'The latest Bakske')}
                detail={bakske.issue ?? bakske.title}
                photo={bakske.coverUrl ? { uri: mediaUrl(bakske.coverUrl) as string } : null}
                external={!bakske.pages?.length}
                onPress={() => openMagazine(bakske)}
              />
            ) : null}
            <LinkCard
              title={t('Een bibplaats nodig?', 'Need a library seat?')}
              detail={t('Reserveer een plaats in een bib van KU Leuven via KURT.', 'Book a seat in a KU Leuven library via KURT.')}
              onPress={() => void WebBrowser.openBrowserAsync(KURT_URL)}
            />
          </View>
        </HomeSection>

        {/* De Alma's op campus: open of niet, en wat er warm op het menu staat. */}
        <AlmaToday key="alma" />

        {today.announcement ? (
          <Card key="announcement" featured>
            <Text style={styles.cardTitle}>{today.announcement.title}</Text>
            <Prose>{today.announcement.body}</Prose>
            {today.announcement.ctaUrl ? (
              <Button
                label={today.announcement.ctaLabel ?? t('Meer weten', 'Learn more')}
                variant="ghost"
                onPress={() => void WebBrowser.openBrowserAsync(today.announcement!.ctaUrl as string)}
              />
            ) : null}
          </Card>
        ) : null}
      </Columns>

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
            contentContainerStyle={[styles.laterList, { paddingHorizontal: layout.inset }]}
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

      <HomeSection title={t('Snel naar', 'Quick links')}>
        <Shortcuts
          columns={layout.regular ? 4 : 2}
          onOpen={(route) => {
            // `/studies?tab=cudi`: de query als parameter, anders komt het vraagteken in het pad.
            const [pathname, query] = route.split('?');
            router.push(query ? { pathname, params: Object.fromEntries(new URLSearchParams(query)) } : pathname);
          }}
          onExternal={(url) => void WebBrowser.openBrowserAsync(url)}
          mediaCover={bakske?.coverUrl ? mediaUrl(bakske.coverUrl) : null}
        />
      </HomeSection>

      {!viewer ? (
        <Card featured>
          <Text style={styles.cardTitle}>{t('Log in met je VTK-account', 'Log in with your VTK account')}</Text>
          <Text style={styles.cardBody}>
            {t(
              'Zonder inloggen kan je alles lezen. Broodjes, tickets, je bonnetjes en je shiften vragen een account; hetzelfde als op de site, KU Leuven-login inbegrepen.',
              'Without logging in you can read everything. Sandwiches, tickets, your vouchers and your shifts need an account; the same as on the website, KU Leuven login included.',
            )}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      ) : null}

      <MagazineReader
        publication={reading?.publication ?? null}
        page={reading?.page ?? null}
        onPageChange={(page) => setReading((current) => (current ? { ...current, page } : current))}
        onClose={() => setReading(null)}
      />
    </GlassScroll>
  );
}

/** Een evenement in "Ook binnenkort": de affiche met de dag op een witte pil, daaronder wat en wanneer. */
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
        {event.imageUrl ? (
          <CroppedPhoto source={{ uri: event.imageUrl }} crop={event.imageCrop} kind="focus" transition={120} />
        ) : null}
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

/**
 * De dingen die geen eigen tab hebben maar wel vaak gebruikt worden, als de
 * kaarten van "Wat we doen" op de homepage: een foto bovenaan, de titel eronder
 * (sinds Glas zonder de gele lijn). Twee naast elkaar op een telefoon, vier op
 * een tablet. Lokalen staat er niet bij: dat heeft een eigen plek onder Studies.
 *
 * De cursusdienst opent het tabblad Cudi onder Studies: sinds november 2026 staat
 * cudi in de app zelf en hoort er geen browser meer aan te pas te komen.
 */

const SHORTCUTS: {
  key: string;
  label: string;
  to: string;
  photo: number;
  external?: boolean;
}[] = [
  { key: 'shiften', label: 'Shiften', to: '/shiften', photo: require('../../assets/snel/shiften.jpg') },
  { key: 'fotos', label: "Foto's", to: '/albums', photo: require('../../assets/snel/sport.jpg') },
  // De foto van Media is de kaft van het nieuwste Bakske (zie `Shortcuts`); dit is de terugval.
  { key: 'media', label: 'Media', to: '/media', photo: require('../../assets/snel/sport.jpg') },
  {
    key: 'cursusdienst',
    label: t('Cursusdienst', 'Course shop'),
    to: '/studies?tab=cudi',
    photo: require('../../assets/snel/cursusdienst.jpg'),
  },
];

function Shortcuts({
  columns,
  onOpen,
  onExternal,
  mediaCover,
}: {
  columns: number;
  onOpen: (route: string) => void;
  onExternal: (url: string) => void;
  /** De kaft van het nieuwste Bakske, als foto bij Media. */
  mediaCover?: string | null;
}) {
  // De breedte van het raster zelf, zodat de kaarten precies naast elkaar passen.
  const [width, setWidth] = useState(0);
  const itemWidth = width > 0 ? (width - SPACING.md * (columns - 1)) / columns : 0;
  return (
    <View style={styles.grid} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {SHORTCUTS.map((item) => (
        <Pressable
          key={item.key}
          accessibilityRole="button"
          accessibilityLabel={item.external ? t(`${item.label}, opent cudi.vtk.be`, `${item.label}, opens cudi.vtk.be`) : item.label}
          onPress={() => (item.external ? onExternal(item.to) : onOpen(item.to))}
          style={({ pressed }) => [styles.aanbod, { width: itemWidth }, pressed && styles.aanbodPressed]}
        >
          <Image
            cachePolicy="memory-disk"
            source={item.key === 'media' && mediaCover ? { uri: mediaCover } : item.photo}
            style={styles.aanbodPhoto}
            contentFit="cover"
            contentPosition="top"
          />
          <View style={styles.aanbodBody}>
            <View style={styles.aanbodTitle}>
              <Text style={styles.aanbodLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
            {item.external ? (
              <ExternalLink color={COLORS.muted} size={15} />
            ) : (
              <Text style={styles.ontdek}>{t('Ontdek', 'Discover')}</Text>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl + 4 },
  stack: { gap: SPACING.xl + 4 },
  cards: { gap: 10 },
  pressed: { opacity: 0.7 },

  laterList: { gap: SPACING.md },
  later: { width: 200, gap: 4 },
  laterPhoto: {
    height: 128,
    borderRadius: RADIUS.cell,
    overflow: 'hidden',
    backgroundColor: COLORS.paper2,
    marginBottom: 4,
  },
  // De dag op een witte pil, zoals de datumpin: geel staat enkel nog op de merkkaart.
  laterBadge: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.plate,
  },
  laterBadgeText: { ...TYPE.caption2, fontFamily: FONTS.bold, letterSpacing: 0.3, color: COLORS.onPlate },
  laterTitle: { ...TYPE.headline, color: COLORS.ink, paddingHorizontal: 2 },
  laterMeta: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: 2 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  aanbod: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.cell,
    overflow: 'hidden',
  },
  aanbodPressed: { opacity: 0.85 },
  aanbodPhoto: { width: '100%', aspectRatio: 16 / 9, backgroundColor: COLORS.paper2 },
  aanbodBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  aanbodTitle: { flexShrink: 1 },
  aanbodLabel: { ...TYPE.headline, color: COLORS.ink },
  ontdek: { ...TYPE.footnote, color: COLORS.muted },

  cardTitle: { ...TYPE.headline, color: COLORS.ink },
  cardBody: { ...TYPE.bodyText, color: COLORS.body },
});
