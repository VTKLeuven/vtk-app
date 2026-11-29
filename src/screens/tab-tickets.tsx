import { useLocalSearchParams } from 'expo-router';

import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { CircleCheck, Clock, Coins, FileText, MapPin, Maximize2, ScanLine, Wallet, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppLocale, AppMyOrder, AppMyTicket, AppTicketEvent } from '../api/contract';
import { fetchMyTickets, fetchTicketEvents, fetchVouchers } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { Columns } from '../components/Columns';
import { DatePin } from '../components/DatePin';
import { GlassButton } from '../components/glass/GlassButton';
import { GlassScroll } from '../components/head';
import { IconButton } from '../components/IconButton';
import { SegmentedControl } from '../components/SegmentedControl';
import { VtkQr } from '../components/VtkQr';
import {
  Button,
  Card,
  CardList,
  Empty,
  ErrorState,
  ListRow,
  Loading,
  RowIcon,
  Section,
  StaleNotice,
} from '../components/ui';
import { formatDay, formatEuro, formatTime, formatVouchers } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { useApp } from '../state/app';
import { addToAppleWallet, addToGoogleWallet } from '../wallet';
import { useTabRouter } from '../navigation';
import { useLayout, MODAL_ORIENTATIONS } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { useTabParam } from '../useTabParam';
import { useTrackView } from '../usage';
import { t } from '../i18n';

type Tab = 'kopen' | 'mijne';

/** Wat bij de kop hoort: de keuze tussen de twee tabbladen, en rechts in de balk de scanknop. */
type Head = { picker: React.ReactNode; right?: React.ReactNode };

/**
 * Tickets: kopen en tonen, in één tab met twee tabbladen. In Glas (eind november
 * 2026) is dat de grote titel met een segmented control eronder, zoals Kalender
 * en Studies, en de scanknop rechts in de balk.
 *
 * Dat is een van de twee redenen waarom tickets een eigen plaats in de onderbalk
 * kregen. De andere is dat tonen tijdgevoelig is: aan de deur van een cantus wil
 * je niet door een menu moeten. Twee tikken en de code staat op het scherm.
 *
 * **De QR wordt hier getekend uit het `credential` dat de server meestuurt** en
 * niet als afbeelding opgehaald. Dat is niet enkel een rondje minder: aan de
 * ingang van een zaal is het netwerk vaak weg, en een ticket dat dan niet te
 * tonen is, is geen ticket. Wat er in de leescache staat, volstaat om binnen te
 * geraken.
 *
 * **Mijn tickets staat vooraan en is het standaardtabblad.** Wie hier binnenkomt
 * heeft meestal al een ticket en wil het tonen; kopen doe je een keer, tonen doe
 * je aan elke deur. Wie niet ingelogd is, ziet wel de verkoop, want zijn eigen
 * tickets zijn dan enkel een aanmeldscherm.
 *
 * **Wat vandaag is, staat bovenaan, met de ene gele knop van het scherm: "Toon aan
 * de deur".** Eén tik en de code staat over het hele scherm, en je veegt naar het
 * volgende ticket van de bestelling. Wat later komt staat eronder, en dan je
 * bonnetjes: ook die toon je aan een balie (regel 10 in AGENTS.md).
 *
 * De scanknop staat er ook, maar enkel voor wie iets te scannen heeft
 * (`abilities.scanTickets`): een gewone student ziet hem niet. Wie komt shiften,
 * scant onder Meer de uitnodigings-QR die de organisator toont, en heeft vanaf
 * dan deze knop en dat event onder Tickets scannen.
 */
export default function TicketsScreen() {
  const router = useTabRouter();
  const layout = useLayout();
  const params = useLocalSearchParams<{ tab?: string; n?: string }>();
  const { locale, viewer, bootstrap } = useApp();
  const [tab, setTab] = useState<Tab>(() => {
    if (params.tab === 'kopen' || params.tab === 'mijne') return params.tab;
    return viewer ? 'mijne' : 'kopen';
  });
  useTabParam<Tab>(params.tab, ['kopen', 'mijne'], setTab, params.n);
  useTrackView(`tickets:${tab}`);

  const sales = useResource('tickets', () => fetchTicketEvents(locale), locale, tab === 'kopen');
  const mine = useResource(
    'mijn-tickets',
    () => (viewer ? fetchMyTickets(locale) : Promise.resolve([])),
    `${locale}:${viewer?.id ?? 'anon'}`,
  );

  // Het bolletje telt enkel wat er nog komt; voorbije tickets staan standaard verborgen.
  const ticketCount = (mine.data ?? [])
    .filter((order) => !isPast(order))
    .reduce((total, order) => total + order.tickets.length, 0);

  const head: Head = {
    picker: (
      <SegmentedControl<Tab>
        accessibilityLabel="Tickets"
        value={tab}
        onChange={setTab}
        segments={[
          { value: 'mijne', label: t('Mijn tickets', 'My tickets'), badge: ticketCount },
          { value: 'kopen', label: t('Kopen', 'Buy') },
        ]}
        // Op een tablet niet over de hele breedte: twee knoppen van een halve meter lezen niet als keuze.
        style={layout.regular ? styles.pickerWide : undefined}
      />
    ),
    right: bootstrap?.abilities?.scanTickets ? (
      <GlassButton icon={ScanLine} accessibilityLabel={t('Tickets scannen', 'Scan tickets')} onPress={() => router.push('/deur')} />
    ) : undefined,
  };

  return tab === 'kopen' ? (
    <SalesList head={head} resource={sales} locale={locale} onOpen={(slug) => router.push(`/ticket/${slug}`)} />
  ) : (
    <MyTickets
      head={head}
      resource={mine}
      locale={locale}
      viewerId={viewer?.id ?? null}
      onLogin={() => router.push('/inloggen')}
      onShop={() => setTab('kopen')}
      onVouchers={() => router.push('/bonnetjes')}
    />
  );
}

/**
 * De kop van Glas met daaronder het papier: de grote titel, de segmented control
 * eronder en de scanknop in de balk. Omlaag trekken ververst het tabblad dat
 * openstaat; een tik op de tab scrolt naar boven (dat doet `GlassScroll`).
 */
function Frame({
  head,
  refreshing,
  onRefresh,
  stale,
  children,
}: {
  head: Head;
  refreshing?: boolean;
  onRefresh?: () => void;
  stale?: boolean;
  children: React.ReactNode;
}) {
  return (
    <GlassScroll
      title="Tickets"
      size="large"
      back={false}
      // Een overzicht met kolommen op een tablet, geen leeskolom.
      width="dashboard"
      right={head.right}
      headChildren={head.picker}
      refreshing={Boolean(refreshing)}
      onRefresh={onRefresh}
      contentContainerStyle={styles.content}
    >
      {stale && onRefresh ? <StaleNotice onRetry={onRefresh} /> : null}
      {children}
    </GlassScroll>
  );
}

// ── Kopen ───────────────────────────────────────────────────────────────────

function SalesList({
  head,
  resource,
  locale,
  onOpen,
}: {
  head: Head;
  resource: ReturnType<typeof useResource<AppTicketEvent[]>>;
  locale: AppLocale;
  onOpen: (slug: string) => void;
}) {
  if (resource.loading || !resource.data) {
    return (
      <Frame head={head}>
        {resource.loading ? (
          <Loading label={t('Tickets ophalen', 'Loading tickets')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </Frame>
    );
  }

  const intro = t(
    'Nieuwe events verschijnen hier zodra de verkoop opengaat. Duid in de kalender aan wat je interesseert, dan krijg je een bericht.',
    'New events show up here as soon as sales open. Mark what interests you in the calendar and you will get a notification.',
  );

  return (
    <Frame
      head={head}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      stale={resource.stale}
    >
      {resource.data.length === 0 ? (
        <Empty flush title={t('Momenteel geen ticketverkoop', 'No ticket sales at the moment')} hint={intro} />
      ) : (
        <Section title={t('In verkoop', 'On sale')} footer={intro}>
          {/* Op een tablet twee kolommen, op een breed scherm drie. */}
          <Columns gap={SPACING.lg}>
            {resource.data.map((event) => (
              <SaleCard key={event.id} event={event} locale={locale} onOpen={() => onOpen(event.slug)} />
            ))}
          </Columns>
        </Section>
      )}
    </Frame>
  );
}

/**
 * Eén event in de verkoop: de banner met de witte datumpin, wie en waar, de prijs
 * en "Tickets" in navy. Die knop is geen eigen knop: de hele kaart opent de verkoop.
 */
function SaleCard({ event, locale, onOpen }: { event: AppTicketEvent; locale: AppLocale; onOpen: () => void }) {
  const soldOut = !event.requiresLogin && event.fromPriceCents === null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={event.title}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.shot}>
        {event.imageUrl ? (
          <Image cachePolicy="memory-disk" source={{ uri: event.imageUrl }} style={styles.photo} contentFit="cover" transition={120} />
        ) : null}
        <View style={styles.pin}>
          {/* Een schaduw enkel boven een foto; op het lege vlak heeft hij er niets aan. */}
          <DatePin iso={event.startsAt} locale={locale} shadow={Boolean(event.imageUrl)} />
        </View>
      </View>
      <View style={styles.saleBody}>
        <Text style={styles.org} numberOfLines={1}>
          {event.ownerGroupName}
          {event.location ? `, ${event.location}` : ''}
        </Text>
        <Text style={styles.saleTitle} numberOfLines={2}>
          {event.title}
        </Text>
        <View style={styles.buy}>
          <View style={styles.flex}>
            {event.requiresLogin ? (
              <Text style={styles.priceHint}>{t('Log in om de ledentickets te zien', 'Log in to see the member tickets')}</Text>
            ) : soldOut ? (
              <View style={styles.soldOut}>
                <Text style={styles.soldOutLabel}>{t('Uitverkocht', 'Sold out')}</Text>
              </View>
            ) : (
              <>
                <Text style={styles.priceHint}>{event.fromPriceCents === 0 ? t('Prijs', 'Price') : t('Vanaf', 'From')}</Text>
                <Text style={styles.price}>
                  {event.fromPriceCents === 0 ? t('Gratis', 'Free') : formatEuro(event.fromPriceCents ?? 0)}
                </Text>
              </>
            )}
          </View>
          <View style={[styles.cta, soldOut && styles.ctaQuiet]}>
            <Text style={[styles.ctaLabel, soldOut && styles.ctaLabelQuiet]}>{soldOut ? t('Bekijken', 'View') : 'Tickets'}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

// ── Mijn tickets ────────────────────────────────────────────────────────────

type Enlarged = { order: AppMyOrder; index: number } | null;

function MyTickets({
  head,
  resource,
  locale,
  viewerId,
  onLogin,
  onShop,
  onVouchers,
}: {
  head: Head;
  resource: ReturnType<typeof useResource<AppMyOrder[]>>;
  locale: AppLocale;
  /** `null` voor wie niet ingelogd is. */
  viewerId: string | null;
  onLogin: () => void;
  onShop: () => void;
  onVouchers: () => void;
}) {
  const layout = useLayout();
  const [showPast, setShowPast] = useState(false);
  const [enlarged, setEnlarged] = useState<Enlarged>(null);

  if (!viewerId) {
    return (
      <Frame head={head}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>{t('Je tickets hangen aan je account.', 'Your tickets are linked to your account.')}</Text>
          <Button label={t('Inloggen', 'Log in')} onPress={onLogin} />
        </Card>
      </Frame>
    );
  }

  if (resource.loading || !resource.data) {
    return (
      <Frame head={head}>
        {resource.loading ? (
          <Loading label={t('Tickets ophalen', 'Loading tickets')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </Frame>
    );
  }

  const upcoming = resource.data.filter((order) => !isPast(order)).sort(byStart);
  const today = upcoming.filter(isToday);
  const later = upcoming.filter((order) => !isToday(order));
  // Het recentste eerst: wie terugbladert, zoekt meestal vorige week en niet vorig jaar.
  const past = resource.data
    .filter(isPast)
    .sort((a, b) => b.event.startsAt.localeCompare(a.event.startsAt));
  // "Toon aan de deur" opent het eerste evenement van vandaag; een tweede van
  // dezelfde dag vergroot je met zijn eigen code.
  const door = today[0] ?? null;
  // De uitleg staat onder het laatste deel met tickets die nog komen.
  const tapHint = t(
    'Tik op een code om ze over het hele scherm te tonen. Je tickets blijven zichtbaar zonder netwerk.',
    'Tap a code to show it full screen. Your tickets stay visible without a network.',
  );

  const orders = (list: AppMyOrder[], pastList = false) => (
    // Op een tablet staan de bestellingen in twee kolommen.
    <Columns max={2} gap={SPACING.md}>
      {list.map((order) => (
        <Order
          key={order.id}
          order={order}
          locale={locale}
          onEnlarge={(index) => setEnlarged({ order, index })}
          past={pastList}
        />
      ))}
    </Columns>
  );

  return (
    <>
      <Frame
        head={head}
        refreshing={resource.refreshing}
        onRefresh={() => void resource.refresh()}
        stale={resource.stale}
      >
        {upcoming.length === 0 ? (
          <Empty
            flush
            title={past.length > 0 ? t('Geen tickets voor aankomende evenementen', 'No tickets for upcoming events') : t('Nog geen tickets', 'No tickets yet')}
            hint={t('Wat je koopt, komt hier te staan en blijft ook zonder netwerk zichtbaar.', 'What you buy shows up here and stays visible without a network.')}
            action={{ label: t('Naar de verkoop', 'To the sales'), onPress: onShop }}
          />
        ) : null}

        {today.length > 0 ? (
          <Section title={t('Vandaag', 'Today')} footer={later.length === 0 ? tapHint : null}>
            {orders(today)}
            {/* De hoofdactie van het scherm, en de enige gele knop: aan de deur staat er een rij achter je. */}
            {door ? (
              <View style={[styles.door, layout.regular && styles.doorWide]}>
                <Button
                  label={t('Toon aan de deur', 'Show at the door')}
                  variant="prominent"
                  onPress={() => setEnlarged({ order: door, index: 0 })}
                />
              </View>
            ) : null}
          </Section>
        ) : null}

        {later.length > 0 ? (
          <Section title={today.length > 0 ? t('Later', 'Later') : t('Komend', 'Upcoming')} footer={tapHint}>
            {orders(later)}
          </Section>
        ) : null}

        <VouchersRow viewerId={viewerId} locale={locale} onOpen={onVouchers} />

        {past.length > 0 ? (
          <Button
            label={
              showPast
                ? t('Voorbije evenementen verbergen', 'Hide past events')
                : t(`Voorbije evenementen tonen (${past.length})`, `Show past events (${past.length})`)
            }
            variant="ghost"
            onPress={() => setShowPast(!showPast)}
          />
        ) : null}

        {showPast && past.length > 0 ? orders(past, true) : null}
      </Frame>

      <TicketZoom enlarged={enlarged} locale={locale} onClose={() => setEnlarged(null)} />
    </>
  );
}

/**
 * Wanneer een ticket bij "voorbij" hoort: een dag na de start van het evenement.
 * De server stuurt enkel het begin mee, en een cantus die om tien uur begint,
 * loopt tot diep in de nacht; tot de volgende avond staat hij dus nog vooraan.
 */
const PAST_AFTER_MS = 24 * 60 * 60 * 1000;

function isPast(order: AppMyOrder): boolean {
  return Date.parse(order.event.startsAt) < Date.now() - PAST_AFTER_MS;
}

/**
 * Bij "Vandaag": een evenement dat vandaag begint (in Brussel), of dat al bezig
 * is. Die tweede helft is voor wie na middernacht nog aan de deur van de cantus
 * van gisteravond staat; voor hem is het nog altijd vanavond.
 */
function isToday(order: AppMyOrder): boolean {
  return Date.parse(order.event.startsAt) <= Date.now() || dayKeyOf(order.event.startsAt) === todayKey();
}

function byStart(a: AppMyOrder, b: AppMyOrder): number {
  return a.event.startsAt.localeCompare(b.event.startsAt);
}

/** "Woensdag 2 december, 20:00". */
function whenLabel(iso: string, locale: AppLocale): string {
  const when = `${formatDay(iso, locale)}, ${formatTime(iso, locale)}`;
  return when.charAt(0).toUpperCase() + when.slice(1);
}

/**
 * Eén bestelling als witte cel: de titel, wanneer en waar, en na een haarlijn
 * elk ticket als compacte strook met de QR links op een witte plaat (voorstel B,
 * november 2026; in Glas zonder banner en zonder schaduw). Zo past een bestelling
 * voor twee op één scherm; een tik op de QR zet ze groot.
 */
function Order({
  order,
  locale,
  onEnlarge,
  past = false,
}: {
  order: AppMyOrder;
  locale: AppLocale;
  onEnlarge: (index: number) => void;
  past?: boolean;
}) {
  // Vandaag volstaat het uur; een ander moment krijgt de dag erbij.
  const when =
    dayKeyOf(order.event.startsAt) === todayKey()
      ? formatTime(order.event.startsAt, locale)
      : whenLabel(order.event.startsAt, locale);
  return (
    <CardList inset={0} style={past ? styles.orderPast : undefined}>
      <View style={styles.orderHead}>
        <Text accessibilityRole="header" style={styles.orderTitle}>
          {order.event.title}
        </Text>
        <View style={styles.infoRow}>
          <Clock color={COLORS.muted} size={15} />
          <Text style={styles.infoText}>{when}</Text>
        </View>
        {order.event.location ? (
          <View style={styles.infoRow}>
            <MapPin color={COLORS.muted} size={15} />
            <Text style={styles.infoText}>{order.event.location}</Text>
          </View>
        ) : null}
      </View>
      {order.tickets.map((ticket, index) => (
        <TicketStub key={ticket.id} ticket={ticket} onEnlarge={() => onEnlarge(index)} />
      ))}
    </CardList>
  );
}

const STUB_QR = 104;
/** De witte rand rond een QR: in het donkere thema staat de code zo nog altijd donker op wit. */
const PLATE_PAD = 6;
/** Over het hele scherm wordt een QR op een tablet niet breder dan dit; groter scant niet sneller. */
const ZOOM_QR_MAX = 420;

function TicketStub({ ticket, onEnlarge }: { ticket: AppMyTicket; onEnlarge: () => void }) {
  const used = Boolean(ticket.checkedInAt);
  // Enkel de wallet van dit toestel: Apple Wallet bestaat niet op Android en
  // Google Wallet hoort niet op een iPhone.
  const walletUrl = Platform.OS === 'ios' ? ticket.walletAppleUrl : ticket.walletGoogleUrl;
  const enlargeLabel = t(`${ticket.typeName}: vergroten om te laten scannen`, `${ticket.typeName}: enlarge to have it scanned`);

  return (
    <View style={styles.stub}>
      {/* Een tik vergroot de code tot over het hele scherm: aan een deur scant een
          camera een grote QR op wit veel sneller dan een klein vierkant in een cel. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={enlargeLabel}
        onPress={onEnlarge}
        style={({ pressed }) => [styles.plate, pressed && styles.pressed, used && styles.usedQr]}
      >
        <VtkQr value={ticket.credential} size={STUB_QR} />
      </Pressable>
      <View style={styles.stubText}>
        <Text style={styles.title}>{ticket.typeName}</Text>
        {ticket.attendeeName ? <Text style={styles.attendee}>{ticket.attendeeName}</Text> : null}
        <Text style={styles.code}>{ticket.publicId}</Text>
        {used ? (
          <View style={styles.usedRow}>
            <CircleCheck color={COLORS.muted} size={14} />
            <Text style={styles.usedText}>{t('Al gescand', 'Already scanned')}</Text>
          </View>
        ) : null}
        <View style={styles.stubActions}>
          {walletUrl ? (
            <SmallButton
              label="Wallet"
              accessibilityLabel={Platform.OS === 'ios' ? t('Aan Apple Wallet toevoegen', 'Add to Apple Wallet') : t('Aan Google Wallet toevoegen', 'Add to Google Wallet')}
              icon={<Wallet color={COLORS.strong} size={15} />}
              onPress={() =>
                void (Platform.OS === 'ios' ? addToAppleWallet(walletUrl) : addToGoogleWallet(walletUrl))
              }
            />
          ) : null}
          <SmallButton
            label="PDF"
            accessibilityLabel={t('Ticket als PDF', 'Ticket as PDF')}
            icon={<FileText color={COLORS.strong} size={15} />}
            onPress={() => void WebBrowser.openBrowserAsync(ticket.pdfUrl)}
          />
          {/* Zegt dat de code groter kan: zonder dit wist niet iedereen dat je op de QR kon tikken. */}
          <IconButton icon={Maximize2} size={36} accessibilityLabel={enlargeLabel} onPress={onEnlarge} />
        </View>
      </View>
    </View>
  );
}

function SmallButton({
  label,
  accessibilityLabel,
  icon,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.smallButton, pressed && styles.smallButtonPressed]}
    >
      {icon}
      <Text style={styles.smallButtonLabel}>{label}</Text>
    </Pressable>
  );
}

/**
 * Je bonnetjes, als één rij onder je tickets: hoeveel er openstaan, en een tik
 * opent het scherm met je pas. Dezelfde cache als dat scherm, dus wat je hier
 * ziet, staat daar al klaar.
 */
function VouchersRow({ viewerId, locale, onOpen }: { viewerId: string; locale: AppLocale; onOpen: () => void }) {
  const vouchers = useResource('bonnetjes', () => fetchVouchers(locale), `${viewerId}:${locale}`);
  const balance = vouchers.data?.balance;
  return (
    <Section title={t('Bonnetjes', 'Vouchers')}>
      <CardList inset={0}>
        <ListRow
          leading={<RowIcon icon={Coins} />}
          title={
            balance === undefined
              ? t('Bonnetjes', 'Vouchers')
              : `${formatVouchers(balance, locale)} ${balance === 1 ? t('bonnetje open', 'voucher available') : t('bonnetjes open', 'vouchers available')}`
          }
          subtitle={t('Toon je pas aan de toog', 'Show your pass at the bar')}
          onPress={onOpen}
        />
      </CardList>
    </Section>
  );
}

/**
 * Een bestelling over het hele scherm, om te laten scannen.
 *
 * De code op een witte plaat en zo groot als het scherm toelaat (op een tablet
 * hoogstens 420 breed), met het event, het type en de naam erbij zodat wie aan
 * de deur staat ook kan lezen wat hij scant. Zitten er meer tickets in de
 * bestelling, dan veeg je opzij naar het volgende: wie voor een groep kocht,
 * toont ze zo na elkaar zonder terug naar de lijst te moeten. Het scherm blijft
 * aan zolang dit openstaat (`expo-keep-awake` zit in `expo` zelf, dus in elke
 * build). De helderheid zetten we niet hoger: daar is een native module voor
 * nodig die niet in elke APK zit.
 */
function TicketZoom({
  enlarged,
  locale,
  onClose,
}: {
  enlarged: Enlarged;
  locale: AppLocale;
  onClose: () => void;
}) {
  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={enlarged !== null} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {enlarged ? <TicketZoomBody {...enlarged} locale={locale} onClose={onClose} /> : null}
    </Modal>
  );
}

function TicketZoomBody({
  order,
  index,
  locale,
  onClose,
}: {
  order: AppMyOrder;
  index: number;
  locale: AppLocale;
  onClose: () => void;
}) {
  useKeepAwake();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(index);
  const pager = useRef<ScrollViewInstance>(null);
  const size = Math.min(width - SPACING.xl * 2 - SPACING.md * 2, height * 0.45, ZOOM_QR_MAX);
  const count = order.tickets.length;
  const next = order.tickets[current + 1];

  return (
    <Pressable
      accessibilityLabel={t('Sluiten', 'Close')}
      onPress={onClose}
      style={[styles.zoom, { paddingTop: insets.top + SPACING.sm, paddingBottom: insets.bottom + SPACING.xl }]}
    >
      <View style={styles.zoomTop}>
        <IconButton icon={X} accessibilityLabel={t('Sluiten', 'Close')} onPress={onClose} />
      </View>

      <View style={styles.zoomBody}>
        <View style={styles.zoomHead}>
          <Text style={styles.zoomTitle} numberOfLines={2}>
            {order.event.title}
          </Text>
          <Text style={styles.zoomWhen}>
            {whenLabel(order.event.startsAt, locale)}
            {order.event.location ? `, ${order.event.location}` : ''}
          </Text>
        </View>

        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          ref={pager}
          // Open op het ticket waarop je tikte. `contentOffset` alleen werkt
          // enkel op iOS, dus op Android schuiven we er bij de eerste layout heen.
          contentOffset={{ x: index * width, y: 0 }}
          onLayout={() => {
            if (index > 0) pager.current?.scrollTo({ x: index * width, animated: false });
          }}
          onMomentumScrollEnd={(event) => setCurrent(Math.round(event.nativeEvent.contentOffset.x / width))}
          style={styles.zoomPager}
        >
          {order.tickets.map((ticket) => (
            <Pressable key={ticket.id} onPress={onClose} accessibilityLabel={t('Sluiten', 'Close')} style={[styles.zoomPage, { width }]}>
              <Text style={styles.zoomType}>
                {ticket.typeName}
                {ticket.attendeeName ? `, ${ticket.attendeeName}` : ''}
              </Text>
              <View style={styles.zoomPlate}>
                <VtkQr value={ticket.credential} size={size} />
              </View>
              <Text style={styles.zoomCode}>{ticket.publicId}</Text>
              {ticket.checkedInAt ? (
                <View style={styles.usedRow}>
                  <CircleCheck color={COLORS.muted} size={16} />
                  <Text style={styles.hint}>{t('Al gescand', 'Already scanned')}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>

        {count > 1 ? (
          <View style={styles.zoomPaging}>
            <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {order.tickets.map((ticket, dot) => (
                <View key={ticket.id} style={[styles.dot, dot === current && styles.dotActive]} />
              ))}
            </View>
            <Text style={styles.hint}>
              {t(`Ticket ${current + 1} van ${count}`, `Ticket ${current + 1} of ${count}`)}
              {next
                ? t(`, veeg voor ${next.attendeeName || 'het volgende'}`, `, swipe for ${next.attendeeName || 'the next one'}`)
                : ''}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.hint}>{t('Tik ergens om te sluiten', 'Tap anywhere to close')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  pickerWide: { maxWidth: 440 },

  // Kopen: witte kaarten op papier, zonder schaduw.
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.card },
  pressed: { opacity: 0.85 },
  // Lager dan 16:9, zodat er meer onder elkaar past.
  shot: {
    aspectRatio: 2.4,
    backgroundColor: COLORS.paper2,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
  },
  photo: { ...StyleSheet.absoluteFill, borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card },
  pin: { position: 'absolute', right: SPACING.lg, bottom: -24 },
  saleBody: { paddingHorizontal: SPACING.lg, paddingTop: 10, paddingBottom: SPACING.lg, gap: 4 },
  org: { ...TYPE.footnote, fontFamily: FONTS.medium, color: COLORS.muted, paddingRight: 70 },
  saleTitle: { ...TYPE.headline, color: COLORS.ink },
  buy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  priceHint: { ...TYPE.footnote, color: COLORS.muted },
  price: { ...TYPE.headline, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  soldOut: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  soldOutLabel: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.body },
  // "Tickets" in navy, de kleur van wat primair is; uitverkocht op een waas.
  cta: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  ctaQuiet: { backgroundColor: COLORS.wash },
  ctaLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.onSelected },
  ctaLabelQuiet: { color: COLORS.strong },

  // Mijn tickets
  door: { width: '100%', marginTop: SPACING.xs },
  doorWide: { maxWidth: 420 },
  orderHead: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, gap: 4 },
  orderTitle: { ...TYPE.headline, color: COLORS.ink },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  infoText: { ...TYPE.subhead, color: COLORS.body, flexShrink: 1 },
  orderPast: { opacity: 0.7 },

  stub: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  plate: { padding: PLATE_PAD, borderRadius: 14, backgroundColor: COLORS.plate },
  usedQr: { opacity: 0.45 },
  stubText: { flex: 1, minWidth: 0, gap: 2 },
  attendee: { ...TYPE.subhead, color: COLORS.body },
  code: { ...TYPE.footnote, color: COLORS.muted, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  usedRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  usedText: { ...TYPE.footnote, color: COLORS.muted },
  stubActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  smallButtonPressed: { opacity: 0.7 },
  smallButtonLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },

  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted, textAlign: 'center' },

  zoom: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  zoomTop: { alignSelf: 'stretch', alignItems: 'flex-end', paddingHorizontal: SPACING.lg },
  zoomBody: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: SPACING.lg },
  zoomHead: { paddingHorizontal: SPACING.xl, gap: 6 },
  zoomTitle: { ...TYPE.title2, color: COLORS.ink, textAlign: 'center' },
  zoomWhen: { ...TYPE.subhead, color: COLORS.muted, textAlign: 'center' },
  zoomPager: { flexGrow: 0 },
  zoomPage: { alignItems: 'center', gap: SPACING.sm },
  zoomType: { ...TYPE.bodyText, color: COLORS.body, textAlign: 'center', paddingHorizontal: SPACING.xl },
  // Wit, ook in het donkere thema: een scanner aan een deur leest een code op wit het best.
  zoomPlate: { marginVertical: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS.card, backgroundColor: COLORS.plate },
  zoomCode: { ...TYPE.headline, color: COLORS.ink, letterSpacing: 2, fontVariant: ['tabular-nums'] },
  zoomPaging: { alignItems: 'center', gap: SPACING.sm },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.line2 },
  dotActive: { width: 20, backgroundColor: COLORS.strong },
});
