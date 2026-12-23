import { ArrowRightLeft, BusFront, ChevronRight, Ellipsis, Footprints, House, LocateFixed, Pin, RotateCw, Search, TrainFront } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide } from '../api/contract';
import {
  alarmAt,
  busOff,
  currentTime,
  pinTrip,
  setBusOff,
  setFromHere,
  planTrip,
  shortPlace,
  syncBusAlarm,
  trainArrives,
  trainDeparts,
  unpinTrip,
  usePinnedTrip,
  transferMinutes,
  useBusAlarm,
  useBusChoices,
  useBusPrefs,
  useBusRides,
  type BusLegSpec,
  type PinnedTrip,
  type TripPlan,
} from '../bus';
import { formatTime } from '../format';
import { alertHereDenied, askHere } from '../here';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  brusselsMoment,
  isFlipped,
  isPendel,
  placeLabel,
  toggleFlip,
  tripTitle,
  useTrainPrefs,
  windowEndsAt,
  type Train,
  type Trip,
} from '../trains';
import { CARD_SHADOW } from './HomeSection';
import { AlarmButton, JourneySheet, LineBadge } from './JourneySheet';
import { lessonFor, LessonLine, TrainHeader, TrainRow, WeekendSheet } from './TrainCard';

type Locale = 'nl' | 'en';

/** Zoveel treinen staan er op de kaart; er worden er meer opgehaald, voor wie de bus mist. */
export const SHOWN = 4;

const clockOf = (ms: number, locale: Locale) => formatTime(new Date(ms).toISOString(), locale);
const ms = (iso: string) => Date.parse(iso);

/**
 * Naar huis (december 2026, voorstel B uit https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg):
 * de volgende treinen als vertrekbord, met een adres deur tot deur. Een tik op een rit
 * opent de hele reis in één scherm (`JourneySheet`): de bus, de treinen, de melding.
 * In de kop het treintje, een rond vergrootglas naar Treinen, de pil voor dit weekend
 * en de instellingen. Zie `src/bus.ts`.
 */
export function BusTripCard({
  trip,
  legs,
  trains,
  trainsFailed,
  trainsSavedAt,
  onRetry,
  tick,
  locale,
  onMore,
}: {
  trip: Trip;
  legs: { first: BusLegSpec | null; last: BusLegSpec | null };
  trains: Train[] | null;
  trainsFailed: boolean;
  /** De treinen komen van het toestel en niet van nu: wanneer ze opgehaald werden. */
  trainsSavedAt: number | null;
  onRetry: () => void;
  tick: number;
  locale: Locale;
  /** "Meer treinen" onder de lijst (december 2026): treinen vanaf elk uur, en de bussen apart. */
  onMore?: () => void;
}) {
  const router = useTabRouter();
  const trainPrefs = useTrainPrefs();
  const prefs = useBusPrefs();
  const choices = useBusChoices();
  const alarm = useBusAlarm();
  // Nooit de bus aan een kant: dan worden die bussen niet opgehaald.
  const first = useBusRides(legs.first?.skip ? null : legs.first, tick);
  const last = useBusRides(legs.last?.skip ? null : legs.last, tick);
  /** De reis die openstaat: een tik op een trein toont meteen de hele reis. */
  const [journeyKey, setJourneyKey] = useState<string | null>(null);
  const [weekend, setWeekend] = useState(false);

  const now = currentTime();
  // Kan De Lijn niet gelezen worden, dan rekent de rit zonder die bus, en niet met "geen bus".
  const firstSpec = legs.first?.skip ? legs.first : legs.first && !first.unavailable && first.rides ? legs.first : null;
  const lastSpec = legs.last?.skip ? legs.last : legs.last && !last.unavailable && last.rides ? legs.last : null;
  const busLoading =
    (legs.first && !legs.first.skip && first.rides === null && !first.failed && !first.unavailable) ||
    (legs.last && !legs.last.skip && last.rides === null && !last.failed && !last.unavailable);
  const plans = useMemo(
    () =>
      (trains ?? []).map((train) =>
        planTrip(train, { spec: firstSpec, rides: first.rides }, { spec: lastSpec, rides: last.rides }, prefs, choices),
      ),
    // `tick` rekent elke minuut opnieuw, ook zonder nieuwe gegevens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trains, firstSpec, lastSpec, first.rides, last.rides, prefs, choices, tick],
  );

  // Een andere bus of een bus die later rijdt: de melding schuift mee.
  const signature = plans.map((plan) => `${plan.train.key}:${plan.leaveAt}:${plan.first?.chosen?.id ?? ''}`).join('|');
  useEffect(() => {
    void syncBusAlarm(plans);
    // Enkel wanneer er iets veranderde dat de melding raakt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Enkel wat je nog haalt: een trein waarvoor je bus al weg is of waar geen bus op tijd
  // voor is, valt weg. Er komen er meer binnen dan er getoond worden (`SHOWN`).
  // Is er voor geen enkele trein een bus, dan blijven ze staan: dan stap je. Zonder bus
  // (altijd of voor die trein) blijft een trein ook staan.
  const anyBus = plans.some((plan) => plan.first?.chosen);
  const shownPlans = plans
    .filter((plan) => plan.reachable && !(anyBus && plan.first && !plan.first.chosen && !plan.first.skipped))
    .slice(0, SHOWN);
  const firstReachable = shownPlans[0] ?? null;
  const alarmPlan = alarm ? (plans.find((plan) => plan.train.key === alarm.key) ?? null) : null;
  const journey = plans.find((plan) => plan.train.key === journeyKey) ?? null;

  // De trein die je neemt: zolang hij in de lijst staat, komen vertraging en buskeuze mee.
  const pinned = usePinnedTrip(now);
  const pinnedHere = pinned && sameTrip(pinned.trip, trip) ? pinned : null;
  const livePinned = pinnedHere ? (plans.find((plan) => plan.train.key === pinnedHere.plan.train.key) ?? null) : null;
  const pinSignature = livePinned
    ? [livePinned.leaveAt, livePinned.endAt, livePinned.train.delay, livePinned.train.platform, livePinned.first?.chosen?.id, livePinned.last?.chosen?.id].join('|')
    : '';
  useEffect(() => {
    if (livePinned && pinnedHere) pinTrip(livePinned, trip, pinnedHere.title);
    // Enkel wanneer er iets aan die rit veranderde.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinSignature]);

  const title = tripTitle(trainPrefs, trip.direction);
  const label = placeLabel(trainPrefs, trip.home);
  // Wie pendelt (december 2026): de pijlen draaien de rit om tot het volgende omslagmoment,
  // en onder de kop staat van waar naar waar, of tot wanneer ze omgedraaid is.
  const pendel = isPendel(trainPrefs);
  const flipped = pendel && isFlipped(trainPrefs);
  const homeText = label === trip.home.name ? label : `${label}, ${trip.home.name}`;
  const leuvenPlace = trip.direction === 'out' ? prefs.leave : prefs.arrive;
  const leuvenText =
    trip.direction === 'out' && prefs.fromHere
      ? t('Waar je nu bent', 'Where you are now')
      : leuvenPlace
        ? shortPlace(leuvenPlace)
        : (trip.direction === 'out' ? trip.from : trip.to).name;
  const subline = !pendel
    ? null
    : flipped && trainPrefs.commute.flipUntil
      ? t(
          `Omgedraaid tot ${clockOf(trainPrefs.commute.flipUntil, locale)}. Tik weer op de pijlen om terug te keren.`,
          `Turned around until ${clockOf(trainPrefs.commute.flipUntil, locale)}. Tap the arrows again to go back.`,
        )
      : trip.direction === 'out'
        ? `${leuvenText} → ${homeText}`
        : `${homeText} → ${leuvenText}`;
  // Met "Volgens je lessen": je eerste les als lijn tussen de treinen naar Leuven.
  const lesson = lessonFor(trainPrefs, trip.direction, brusselsMoment(now).date, now);
  const lateFrom = lesson ? shownPlans.findIndex((plan) => plan.endAt > lesson.at) : -1;
  // Geen pil in de kop meer (9 december 2026): met het speldje erbij was er geen plaats.
  // Je plek kies je achter de drie puntjes; de schermlezer hoort ze daar.
  const pill = label === trip.home.name ? label : `${label} · ${trip.home.name}`;
  // Het busje in de kop: de bus even uit voor deze rit, tot het venster sluit. Zonder adres,
  // of met de bus aan beide kanten altijd uit, is er niets om uit te zetten.
  const busToggle = [legs.first, legs.last].some((leg) => leg && leg.skip !== 'always');
  const busIsOff = busOff(prefs);
  // Het speldje naast het busje (9 december 2026): uit vertrekt de kaart van je plek in
  // Leuven, aan van waar je nu bent (`fromHere`). Enkel naar huis; terug ga je naar je kot.
  const hereToggle = trip.direction === 'out';
  const toggleHere = () => {
    if (prefs.fromHere) return setFromHere(false);
    void askHere().then((ok) => (ok ? setFromHere(true) : alertHereDenied()));
  };
  const busDown = Boolean((legs.first && !firstSpec && !busLoading) || (legs.last && !lastSpec && !busLoading));

  if (pinnedHere) return <PinnedCard pinned={pinnedHere} plan={livePinned ?? pinnedHere.plan} now={now} locale={locale} />;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <TrainFront color={COLORS.strong} size={18} />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Ergens anders naartoe', 'Somewhere else')}
          accessibilityHint={t('Opent Treinen, om elke rit te plannen', 'Opens Trains, to plan any journey')}
          onPress={() => router.push({ pathname: '/treinen', params: { kies: '1' } })}
          hitSlop={4}
          style={({ pressed }) => [styles.round, styles.search, pressed && styles.pressed]}
        >
          <Search color={COLORS.strong} size={17} />
        </Pressable>
        {pendel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: flipped }}
            accessibilityLabel={
              flipped
                ? t('Terug naar de gewone richting', 'Back to the usual direction')
                : trip.direction === 'back'
                  ? t('Toch naar huis', 'Going home instead')
                  : t('Toch naar Leuven', 'To Leuven instead')
            }
            accessibilityHint={t('Draait de rit om tot het volgende omslagmoment', 'Turns the trip around until the next switch')}
            onPress={() => toggleFlip()}
            hitSlop={4}
            style={({ pressed }) => [styles.round, flipped && styles.flipOn, pressed && styles.pressed]}
          >
            <ArrowRightLeft color={flipped ? COLORS.onYellow : COLORS.strong} size={17} />
          </Pressable>
        ) : null}
        {busToggle ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t('Met de bus', 'By bus')}
            accessibilityState={{ checked: !busIsOff }}
            accessibilityHint={
              busIsOff
                ? t('Zet de bus weer aan', 'Turns the bus back on')
                : t('Zonder bus naar en van het station, tot deze rit voorbij is', 'No bus to and from the station, until this trip is over')
            }
            onPress={() => setBusOff(busIsOff ? null : windowEndsAt(trainPrefs, trip.direction))}
            hitSlop={4}
            style={({ pressed }) => [styles.round, busIsOff ? styles.busOff : styles.busOn, pressed && styles.pressed]}
          >
            <BusFront color={busIsOff ? COLORS.muted : COLORS.onSelected} size={17} />
            {busIsOff ? <View style={styles.busSlash} /> : null}
          </Pressable>
        ) : null}
        {hereToggle ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t('Vanaf waar je nu bent', 'From where you are now')}
            accessibilityState={{ checked: prefs.fromHere }}
            accessibilityHint={
              prefs.fromHere
                ? t('Vertrek weer vanaf je plek in Leuven', 'Leave from your place in Leuven again')
                : t('Reken de bus naar het station vanaf je locatie', 'Plan the bus to the station from your location')
            }
            onPress={toggleHere}
            hitSlop={4}
            style={({ pressed }) => [styles.round, prefs.fromHere ? styles.busOn : styles.busOff, pressed && styles.pressed]}
          >
            <LocateFixed color={prefs.fromHere ? COLORS.onSelected : COLORS.muted} size={17} />
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            trip.direction === 'out'
              ? t(`Naar ${pill}; plek en instellingen`, `To ${pill}; place and settings`)
              : t(`Van ${pill}; plek en instellingen`, `From ${pill}; place and settings`)
          }
          accessibilityHint={t('Kies een andere plek voor dit weekend, of open de instellingen', 'Pick another place for this weekend, or open the settings')}
          onPress={() => setWeekend(true)}
          hitSlop={6}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <Ellipsis color={COLORS.body} size={20} />
        </Pressable>
      </View>

      {subline ? (
        <Text style={styles.subline} numberOfLines={2}>
          {subline}
        </Text>
      ) : null}

      <TrainHeader />

      {trains === null ? (
        trainsFailed ? (
          <Status text={t('De treinen konden niet geladen worden.', 'Could not load the trains.')} onRetry={onRetry} />
        ) : (
          <Status text={t('Treinen ophalen', 'Loading trains')} />
        )
      ) : shownPlans.length === 0 ? (
        <Status text={t('Geen treinen meer die je nog haalt.', 'No more trains you can still make.')} />
      ) : (
        shownPlans.map((plan, index) => (
          <View key={plan.train.key}>
            {lesson && index === lateFrom ? <LessonLine lesson={lesson.lesson} /> : null}
            <TrainRow
              train={plan.train}
              late={lesson !== null && lateFrom !== -1 && index >= lateFrom}
              first={plan === firstReachable}
              direction={trip.direction}
              locale={locale}
              door={
                plan.first || plan.last
                  ? {
                      leaveAt: plan.leaveAt,
                      endAt: plan.endAt,
                      line: plan.first?.chosen?.line ?? plan.last?.chosen?.line ?? null,
                      lineColor: (plan.first?.chosen ?? plan.last?.chosen)?.color ?? null,
                    }
                  : null
              }
              onOpen={() => setJourneyKey(plan.train.key)}
            />
            </View>
        ))
      )}
      {lesson && lateFrom === -1 && shownPlans.length > 0 ? <LessonLine lesson={lesson.lesson} /> : null}
      {trains && trainsFailed && trainsSavedAt ? (
        <Status
          text={t(
            `Niet vernieuwd: dit zijn de treinen van ${clockOf(trainsSavedAt, locale)}, zonder de vertragingen van nu.`,
            `Not refreshed: these are the trains from ${clockOf(trainsSavedAt, locale)}, without current delays.`,
          )}
          onRetry={onRetry}
        />
      ) : null}
      {busLoading && trains && trains.length > 0 ? <Status text={t('Bussen ophalen', 'Loading buses')} /> : null}
      {busDown ? (
        <Status
          text={t(
            'De bussen van De Lijn zijn nu niet te lezen; je ziet enkel de treinen.',
            'The De Lijn buses cannot be read right now; you only see the trains.',
          )}
        />
      ) : null}

      {onMore && shownPlans.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Toont meer treinen, en de bussen naar en van het station', 'Shows more trains, and the buses to and from the station')}
          onPress={onMore}
          style={({ pressed }) => [styles.moreTrains, pressed && styles.pressed]}
        >
          <Text style={styles.moreTrainsText}>{t('Meer treinen', 'More trains')}</Text>
          <ChevronRight color={COLORS.strong} size={16} />
        </Pressable>
      ) : (
        <View style={styles.bottom} />
      )}

      {journey ? (
        <JourneySheet
          train={journey.train}
          plan={journey}
          trip={trip}
          locale={locale}
          now={now}
          alarmActive={alarmPlan === journey}
          onPin={() => {
            pinTrip(journey, trip, title);
            setJourneyKey(null);
          }}
          onClose={() => setJourneyKey(null)}
        />
      ) : null}
      <WeekendSheet
        visible={weekend}
        current={trip.home}
        direction={trip.direction}
        onClose={() => setWeekend(false)}
        onSettings={() => router.push('/naar-huis')}
      />
    </View>
  );
}

function Status({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={[styles.status, onRetry && styles.statusRow]}>
      <Text style={[styles.statusText, onRetry && styles.flex]}>{text}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Opnieuw proberen', 'Try again')}
          onPress={onRetry}
          hitSlop={6}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <RotateCw color={COLORS.onSelected} size={15} />
          <Text style={styles.retryText}>{t('Opnieuw', 'Retry')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Of twee ritten dezelfde zijn: dezelfde richting naar of van dezelfde thuis. */
function sameTrip(a: Trip, b: Trip): boolean {
  return a.direction === b.direction && a.from.id === b.from.id && a.to.id === b.to.id;
}

/* ---------- De trein die je neemt ---------- */

/** Wat er nu gebeurt op een rit die vaststaat. */
function pinnedStatus(plan: TripPlan, now: number, locale: Locale): string {
  const clock = (value: number) => clockOf(value, locale);
  const { train } = plan;
  const dep = trainDeparts(train);
  const arr = trainArrives(train);
  const minutes = Math.ceil((plan.leaveAt - now) / 60_000);
  const platform = train.platform ? t(`, spoor ${train.platform}`, `, track ${train.platform}`) : '';
  if (train.canceled) return t('Deze trein is afgeschaft', 'This train is cancelled');
  if (plan.first?.chosen && now < plan.leaveAt) {
    if (minutes <= 1) return t('Nu vertrekken', 'Leave now');
    return minutes < 60
      ? t(`Over ${minutes} min vertrekken`, `Leave in ${minutes} min`)
      : t(`Om ${clock(plan.leaveAt)} vertrekken`, `Leave at ${clock(plan.leaveAt)}`);
  }
  if (now < dep) {
    const toTrain = Math.ceil((dep - now) / 60_000);
    return toTrain < 60
      ? t(`Trein over ${toTrain} min${platform}`, `Train in ${toTrain} min${platform}`)
      : t(`Trein om ${clock(dep)}${platform}`, `Train at ${clock(dep)}${platform}`);
  }
  if (now < arr) return t(`Op de trein, aankomst om ${clock(arr)}`, `On the train, arriving at ${clock(arr)}`);
  if (now < plan.endAt) return t(`Bijna, aankomst om ${clock(plan.endAt)}`, `Almost there, arriving at ${clock(plan.endAt)}`);
  return t('Aangekomen', 'Arrived');
}

/**
 * De rit die je neemt, vast bovenaan Voor jou: wat er nu moet gebeuren, het schema
 * met waar je zit, de melding en de hele reis. Blijft staan na het vertrek.
 */
export function PinnedCard({ pinned, plan, now, locale }: { pinned: PinnedTrip; plan: TripPlan; now: number; locale: Locale }) {
  const alarm = useBusAlarm();
  const [journey, setJourney] = useState(false);
  const alarmActive = alarm?.key === plan.train.key;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pin color={COLORS.strong} size={16} />
        <Text style={styles.title} numberOfLines={1}>
          {pinned.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Maakt deze rit los en toont weer alle treinen', 'Unpins this journey and shows all trains again')}
          onPress={unpinTrip}
          hitSlop={6}
          style={({ pressed }) => [styles.unpin, pressed && styles.pressed]}
        >
          <Text style={styles.unpinText}>{t('Andere trein', 'Other train')}</Text>
        </Pressable>
      </View>
      <View style={styles.pinHead}>
        <Text style={styles.pinStatus}>{pinnedStatus(plan, now, locale)}</Text>
        <Text style={styles.pinSpan}>{`${clockOf(plan.leaveAt, locale)} → ${clockOf(plan.endAt, locale)}`}</Text>
      </View>
      <View style={styles.detail}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Toont de hele reis, met de sporen en de bussen', 'Shows the full journey, with tracks and buses')}
          onPress={() => setJourney(true)}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Steps plan={plan} trip={pinned.trip} locale={locale} now={now} />
        </Pressable>
        {alarmActive || alarmAt(plan) > now ? (
          <View style={styles.detailActions}>
            <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} />
          </View>
        ) : null}
      </View>
      {journey ? (
        <JourneySheet
          train={plan.train}
          plan={plan.first || plan.last ? plan : null}
          trip={pinned.trip}
          locale={locale}
          now={now}
          alarmActive={alarmActive}
          onClose={() => setJourney(false)}
        />
      ) : null}
    </View>
  );
}

type Step = {
  time: number;
  delay?: number;
  icon: 'walk' | 'bus' | 'train' | 'change' | 'end';
  ride?: AppBusRide;
  text: string;
  /** Een krappe overstap. */
  warn?: boolean;
};

/** De rit als schema: één regel per stap, de overstappen tussen twee treinen inbegrepen. */
function tripSteps(plan: TripPlan, trip: Trip): Step[] {
  const { train } = plan;
  const bus1 = plan.first?.chosen ?? null;
  const bus2 = plan.last?.chosen ?? null;
  const steps: Step[] = [];
  const minutesLate = (seconds: number) => Math.round(seconds / 60);
  if (plan.first?.skipped && plan.first.spec.walk !== null) {
    steps.push({ time: plan.leaveAt, icon: 'walk', text: t(`Vertrekken, ${plan.first.spec.walk} min stappen`, `Leave, ${plan.first.spec.walk} min walk`) });
  }
  if (bus1) {
    steps.push({ time: plan.leaveAt, icon: 'walk', text: t(`Vertrekken, ${bus1.walk} min stappen`, `Leave, ${bus1.walk} min walk`) });
    steps.push({ time: ms(bus1.departs), delay: busLate(bus1), icon: 'bus', ride: bus1, text: bus1.from });
    const wait = transferMinutes(plan, 'first', bus1);
    steps.push({
      time: ms(bus1.arrives),
      icon: 'change',
      text: t(`Aan het station, ${wait} min tot de trein`, `At the station, ${wait} min until the train`),
    });
  }
  const legs = train.legs;
  if (legs.length === 0) {
    steps.push({
      time: train.departs,
      delay: minutesLate(train.delay),
      icon: 'train',
      text: [train.kind, train.platform ? t(`spoor ${train.platform}`, `track ${train.platform}`) : null].filter(Boolean).join(' · '),
    });
  }
  legs.forEach((leg, index) => {
    const kind = leg.name.split(' ')[0] || train.kind;
    const platform = leg.from.platform ? t(`spoor ${leg.from.platform}`, `track ${leg.from.platform}`) : null;
    if (index > 0) {
      const before = legs[index - 1];
      const change = Math.max(
        0,
        Math.round((leg.from.time + leg.from.delay * 1000 - (before.to.time + before.to.delay * 1000)) / 60_000),
      );
      steps.push({
        time: before.to.time,
        delay: minutesLate(before.to.delay),
        icon: 'change',
        text: t(`Overstappen in ${leg.from.station}, ${change} min`, `Change at ${leg.from.station}, ${change} min`),
        warn: change < 3,
      });
    }
    steps.push({
      time: leg.from.time,
      delay: minutesLate(leg.from.delay),
      icon: 'train',
      text: [t(`${kind} naar ${leg.direction}`, `${kind} to ${leg.direction}`), platform].filter(Boolean).join(' · '),
    });
  });
  if (bus2) {
    const wait = transferMinutes(plan, 'last', bus2);
    steps.push({
      time: trainArrives(train),
      icon: 'change',
      text: t(`Aan ${trip.to.name}, ${wait} min tot de bus`, `At ${trip.to.name}, ${wait} min until the bus`),
    });
    steps.push({ time: ms(bus2.departs), delay: busLate(bus2), icon: 'bus', ride: bus2, text: bus2.from });
  }
  const walkedHome = plan.last?.skipped && plan.last.spec.walk !== null;
  const end = plan.last && (bus2 || walkedHome) ? shortPlace(plan.last.spec.place) : trip.to.name;
  steps.push({ time: plan.endAt, icon: 'end', text: end });
  return steps;
}

/** Met `now` toont het schema waar je zit: wat voorbij is grijs, de stap van nu vet. */
function Steps({ plan, trip, locale, now }: { plan: TripPlan; trip: Trip; locale: Locale; now?: number }) {
  const steps = tripSteps(plan, trip);
  let current = -1;
  if (now !== undefined) steps.forEach((step, index) => step.time <= now && (current = index));
  return (
    <View style={styles.steps}>
      {steps.map((step, index) => (
        <View key={index} style={[styles.step, index < current && styles.stepDone]}>
          <Text style={[styles.stepTime, index === current && styles.stepNow]}>{clockOf(step.time, locale)}</Text>
          <View style={styles.stepIcon}>
            {step.icon === 'bus' && step.ride ? (
              <LineBadge ride={step.ride} small />
            ) : step.icon === 'walk' ? (
              <Footprints color={COLORS.body} size={16} />
            ) : step.icon === 'train' ? (
              <TrainFront color={COLORS.strong} size={16} />
            ) : step.icon === 'change' ? (
              <ArrowRightLeft color={COLORS.body} size={16} />
            ) : (
              <House color={COLORS.strong} size={16} />
            )}
          </View>
          <Text
            style={[
              styles.stepText,
              (step.icon === 'walk' || step.icon === 'change') && styles.stepTextQuiet,
              index === current && styles.stepNow,
              step.warn && styles.tight,
            ]}
            numberOfLines={1}
          >
            {step.text}
          </Text>
          {step.delay && step.delay > 0 ? <Text style={styles.late}>{`+${step.delay}`}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function busLate(ride: AppBusRide): number {
  return Math.round((ms(ride.departs) - ms(ride.departsPlanned)) / 60_000);
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingLeft: 14, paddingRight: 6, paddingTop: 12, paddingBottom: 6 },
  title: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  search: {
    marginLeft: 'auto',
  },
  round: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  busOn: { backgroundColor: COLORS.selected },
  flipOn: { backgroundColor: COLORS.yellow, borderWidth: 2, borderColor: COLORS.onYellow },
  subline: { ...TYPE.small, color: COLORS.muted, paddingLeft: 40, paddingRight: 14, marginTop: -2, marginBottom: 6 },
  busOff: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: COLORS.controlBorder },
  busSlash: { position: 'absolute', width: 24, height: 2, borderRadius: 1, backgroundColor: COLORS.muted, transform: [{ rotate: '-45deg' }] },
  more: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bottom: { height: 6 },
  moreTrains: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 48,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  moreTrainsText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },

  steps: { gap: 6 },
  // Wat voorbij is, blijft leesbaar: lichter, maar niet weg.
  stepDone: { opacity: 0.6 },
  stepNow: { fontFamily: FONTS.bold, color: COLORS.strong },
  pinHead: { paddingHorizontal: 14, paddingBottom: SPACING.sm, gap: 2 },
  pinStatus: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.4, color: COLORS.ink },
  pinSpan: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  step: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 22 },
  stepTime: { width: 44, fontFamily: FONTS.bold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  stepIcon: { width: 26, alignItems: 'center' },
  stepText: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink },
  stepTextQuiet: { fontFamily: FONTS.regular, color: COLORS.body },
  late: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  tight: { fontFamily: FONTS.semibold, color: COLORS.lowInk },
  status: { paddingHorizontal: 14, paddingVertical: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  statusText: { ...TYPE.small, color: COLORS.body },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  retryText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onSelected },

  detail: {
    gap: SPACING.md,
    paddingHorizontal: 14,
    paddingTop: SPACING.md,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  detailActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  unpin: { marginLeft: 'auto', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm },
  unpinText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
