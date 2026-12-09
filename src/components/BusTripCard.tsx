import {
  ArrowRightLeft,
  Pin,
  Bell,
  BellRing,
  Bus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Footprints,
  House,
  Search,
  TrainFront,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide } from '../api/contract';
import {
  alarmAt,
  chooseBus,
  currentTime,
  pinTrip,
  planTrip,
  homeAfter,
  leaveFor,
  setBusAlarm,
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
  type LegPlan,
  type PinnedTrip,
  type Side,
  type TripPlan,
} from '../bus';
import { formatTime } from '../format';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { placeLabel, useTrainPrefs, type Train, type Trip } from '../trains';
import { CARD_SHADOW } from './HomeSection';
import { Sheet } from './planning/PlanningSheets';
import { TrainDetail } from './TrainDetail';
import { TrainHeader, TrainRow, WeekendSheet } from './TrainCard';

type Locale = 'nl' | 'en';

/** Zoveel treinen staan er op de kaart; er worden er meer opgehaald, voor wie de bus mist. */
export const SHOWN = 4;

const clockOf = (ms: number, locale: Locale) => formatTime(new Date(ms).toISOString(), locale);
const ms = (iso: string) => Date.parse(iso);
const minutesBetween = (a: number, b: number) => Math.max(0, Math.round((b - a) / 60_000));

function span(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

/**
 * Naar huis met de bus erbij (december 2026, voorstel B uit
 * https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg): per trein wanneer je weg moet,
 * de rit deur tot deur als balk (stappen, bus, wachten, trein, bus), en wanneer je
 * aankomt. Een tik op een rit toont ze als lijn (voorstel C), en daar kies je een
 * andere bus. Onderaan het seintje en de twee borden: alle bussen, alle treinen.
 *
 * Komt in de plaats van de treinkaart zodra er een adres gekozen is; zie `src/bus.ts`.
 */
export function BusTripCard({
  trip,
  legs,
  trains,
  trainsFailed,
  tick,
  locale,
}: {
  trip: Trip;
  legs: { first: BusLegSpec | null; last: BusLegSpec | null };
  trains: Train[] | null;
  trainsFailed: boolean;
  tick: number;
  locale: Locale;
}) {
  const router = useTabRouter();
  const trainPrefs = useTrainPrefs();
  const prefs = useBusPrefs();
  const choices = useBusChoices();
  const alarm = useBusAlarm();
  const first = useBusRides(legs.first, tick);
  const last = useBusRides(legs.last, tick);
  /** De rij die openstaat; tot je er een aantikt, zijn ze alle vier even groot. */
  const [openKey, setOpenKey] = useState<string | null>(null);
  /** De reis als lijn, waar je een andere bus kiest. */
  const [journeyKey, setJourneyKey] = useState<string | null>(null);
  const [busBoard, setBusBoard] = useState(false);
  const [weekend, setWeekend] = useState(false);
  const [detail, setDetail] = useState<Train | null>(null);

  const now = currentTime();
  // Kan De Lijn niet gelezen worden, dan rekent de rit zonder die bus, en niet met "geen bus".
  const firstSpec = legs.first && !first.unavailable && first.rides ? legs.first : null;
  const lastSpec = legs.last && !last.unavailable && last.rides ? legs.last : null;
  const busLoading =
    (legs.first && first.rides === null && !first.failed && !first.unavailable) ||
    (legs.last && last.rides === null && !last.failed && !last.unavailable);
  const hasBus = firstSpec !== null || lastSpec !== null;
  const plans = useMemo(
    () =>
      (trains ?? []).map((train) =>
        planTrip(train, { spec: firstSpec, rides: first.rides }, { spec: lastSpec, rides: last.rides }, prefs, choices),
      ),
    // `tick` rekent elke minuut opnieuw, ook zonder nieuwe gegevens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trains, firstSpec, lastSpec, first.rides, last.rides, prefs, choices, tick],
  );

  // Een andere bus of een bus die later rijdt: het seintje schuift mee.
  const signature = plans.map((plan) => `${plan.train.key}:${plan.leaveAt}:${plan.first?.chosen?.id ?? ''}`).join('|');
  useEffect(() => {
    void syncBusAlarm(plans);
    // Enkel wanneer er iets veranderde dat het seintje raakt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // Enkel wat je nog haalt: een trein waarvoor je bus al weg is of waar geen bus op tijd
  // voor is, valt weg. Er komen er meer binnen dan er getoond worden (`SHOWN`).
  // Is er voor geen enkele trein een bus, dan blijven ze staan: dan stap je.
  const anyBus = plans.some((plan) => plan.first?.chosen);
  const shownPlans = plans.filter((plan) => plan.reachable && !(anyBus && plan.first && !plan.first.chosen)).slice(0, SHOWN);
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

  const title = trip.direction === 'out' ? t('Naar huis', 'Going home') : t('Terug naar Leuven', 'Back to Leuven');
  const label = placeLabel(trainPrefs, trip.home);
  // "Thuis · Hasselt"; een station voor één weekend heet al zoals het station.
  const pill = label === trip.home.name ? label : `${label} · ${trip.home.name}`;
  const busDown = (legs.first && !firstSpec && !busLoading) || (legs.last && !lastSpec && !busLoading);

  if (pinnedHere) return <PinnedCard pinned={pinnedHere} plan={livePinned ?? pinnedHere.plan} now={now} locale={locale} />;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            trip.direction === 'out'
              ? t(`Dit weekend naar ${pill}`, `This weekend to ${pill}`)
              : t(`Dit weekend van ${pill}`, `This weekend from ${pill}`)
          }
          accessibilityHint={t('Kies een ander station voor dit weekend', 'Pick another station for this weekend')}
          onPress={() => setWeekend(true)}
          hitSlop={4}
          style={({ pressed }) => [styles.place, pressed && styles.pressed]}
        >
          <Text style={styles.placeText} numberOfLines={1}>
            {pill}
          </Text>
          <ChevronDown color={COLORS.strong} size={16} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Instellingen van naar huis', 'Going home settings')}
          onPress={() => router.push('/naar-huis')}
          hitSlop={6}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <Ellipsis color={COLORS.body} size={20} />
        </Pressable>
      </View>

      <TrainHeader />

      {trains === null ? (
        <Status
          text={
            trainsFailed
              ? t('De treinen konden niet geladen worden. Over een minuut opnieuw.', 'Could not load the trains. Trying again in a minute.')
              : t('Treinen ophalen', 'Loading trains')
          }
        />
      ) : shownPlans.length === 0 ? (
        <Status text={t('Geen treinen meer die je nog haalt.', 'No more trains you can still make.')} />
      ) : (
        shownPlans.map((plan) => {
          const open = openKey === plan.train.key;
          return (
            <View key={plan.train.key}>
              <TrainRow
                train={plan.train}
                first={plan === firstReachable}
                direction={trip.direction}
                locale={locale}
                door={
                  plan.first || plan.last
                    ? { leaveAt: plan.leaveAt, endAt: plan.endAt, line: plan.first?.chosen?.line ?? plan.last?.chosen?.line ?? null }
                    : null
                }
                expanded={open}
                onOpen={() => setOpenKey(open ? null : plan.train.key)}
              />
              {open ? (
                <PlanDetail
                  plan={plan}
                  trip={trip}
                  alarmActive={alarmPlan === plan}
                  now={now}
                  locale={locale}
                  onJourney={() => (plan.first || plan.last ? setJourneyKey(plan.train.key) : setDetail(plan.train))}
                  onPin={() => {
                    pinTrip(plan, trip, title);
                    setOpenKey(null);
                  }}
                />
              ) : null}
            </View>
          );
        })
      )}
      {busLoading && trains && trains.length > 0 ? <Status text={t('Bussen ophalen', 'Loading buses')} /> : null}
      {busDown ? (
        <Status
          text={t(
            'De bussen van De Lijn zijn nu niet te lezen; je ziet enkel de treinen.',
            'The De Lijn buses cannot be read right now; you only see the trains.',
          )}
        />
      ) : null}

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Opent Treinen, om elke rit te plannen', 'Opens Trains, to plan any journey')}
          onPress={() => router.push({ pathname: '/treinen', params: { kies: '1' } })}
          style={({ pressed }) => [styles.elsewhere, pressed && styles.pressed]}
        >
          <Search color={COLORS.muted} size={18} />
          <Text style={styles.elsewhereText}>{t('Ergens anders naartoe?', 'Going somewhere else?')}</Text>
        </Pressable>
        {hasBus ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Alle bussen, en welke trein je met elk haalt', 'All buses, and which train each one makes')}
            onPress={() => setBusBoard(true)}
            style={({ pressed }) => [styles.whole, pressed && styles.pressed]}
          >
            <Bus color={COLORS.strong} size={18} />
            <Text style={styles.wholeText}>{t('Bussen', 'Buses')}</Text>
          </Pressable>
        ) : null}
      </View>

      {journey ? (
        <TripSheet
          plan={journey}
          trip={trip}
          locale={locale}
          now={now}
          alarmActive={alarmPlan === journey}
          onTrain={() => {
            setJourneyKey(null);
            setDetail(journey.train);
          }}
          onClose={() => setJourneyKey(null)}
        />
      ) : null}
      {busBoard ? (
        <BusBoard
          plans={plans}
          legs={{ first: firstSpec, last: lastSpec }}
          first={first.rides}
          last={last.rides}
          now={now}
          locale={locale}
          onPicked={(key) => {
            setBusBoard(false);
            setOpenKey(key);
          }}
          onClose={() => setBusBoard(false)}
        />
      ) : null}
      <WeekendSheet visible={weekend} current={trip.home} direction={trip.direction} onClose={() => setWeekend(false)} />
      {detail ? <TrainDetail train={detail} locale={locale} onClose={() => setDetail(null)} /> : null}
    </View>
  );
}

function Status({ text }: { text: string }) {
  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>{text}</Text>
    </View>
  );
}

function LineBadge({ line, small = false }: { line: string; small?: boolean }) {
  return (
    <View style={[styles.badge, small && styles.badgeSmall]}>
      <Text style={[styles.badgeText, small && styles.badgeTextSmall]}>{line}</Text>
    </View>
  );
}

/* ---------- Een rij die openstaat: weg, de rit, het seintje ---------- */

function PlanDetail({
  plan,
  trip,
  alarmActive,
  now,
  locale,
  onJourney,
  onPin,
}: {
  plan: TripPlan;
  trip: Trip;
  alarmActive: boolean;
  now: number;
  locale: Locale;
  onJourney: () => void;
  onPin: () => void;
}) {
  return (
    <View style={styles.detail}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Toont de hele reis, waar je ook een andere bus kiest', 'Shows the full journey, where you can also pick another bus')}
        onPress={onJourney}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <Steps plan={plan} trip={trip} locale={locale} />
        <View style={styles.wholeLink}>
          <Text style={styles.wholeLinkText}>{t('Hele reis', 'Full journey')}</Text>
          <ChevronRight color={COLORS.strong} size={16} />
        </View>
      </Pressable>
      <View style={styles.detailActions}>
        <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} />
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Zet deze rit vast bovenaan Voor jou, tot je aankomt', 'Pins this journey at the top of For you until you arrive')}
          onPress={onPin}
          style={({ pressed }) => [styles.whole, pressed && styles.pressed]}
        >
          <Pin color={COLORS.strong} size={16} />
          <Text style={styles.wholeText}>{t('Ik neem deze', 'I’ll take this')}</Text>
        </Pressable>
      </View>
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
 * met waar je zit, het seintje en de hele reis. Blijft staan na het vertrek.
 */
export function PinnedCard({ pinned, plan, now, locale }: { pinned: PinnedTrip; plan: TripPlan; now: number; locale: Locale }) {
  const alarm = useBusAlarm();
  const [journey, setJourney] = useState(false);
  const [detail, setDetail] = useState(false);
  const hasBus = plan.first !== null || plan.last !== null;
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
          accessibilityHint={t('Toont de hele reis', 'Shows the full journey')}
          onPress={() => (hasBus ? setJourney(true) : setDetail(true))}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <Steps plan={plan} trip={pinned.trip} locale={locale} now={now} />
          <View style={styles.wholeLink}>
            <Text style={styles.wholeLinkText}>{t('Hele reis', 'Full journey')}</Text>
            <ChevronRight color={COLORS.strong} size={16} />
          </View>
        </Pressable>
        {alarmActive || alarmAt(plan) > now ? (
          <View style={styles.detailActions}>
            <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} />
          </View>
        ) : null}
      </View>
      {journey ? (
        <TripSheet
          plan={plan}
          trip={pinned.trip}
          locale={locale}
          now={now}
          alarmActive={alarmActive}
          onTrain={() => {
            setJourney(false);
            setDetail(true);
          }}
          onClose={() => setJourney(false)}
        />
      ) : null}
      {detail ? <TrainDetail train={plan.train} locale={locale} onClose={() => setDetail(false)} /> : null}
    </View>
  );
}

type Step = {
  time: number;
  delay?: number;
  icon: 'walk' | 'bus' | 'train' | 'change' | 'end';
  line?: string;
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
  if (bus1) {
    steps.push({ time: plan.leaveAt, icon: 'walk', text: t(`Vertrekken, ${bus1.walk} min stappen`, `Leave, ${bus1.walk} min walk`) });
    steps.push({ time: ms(bus1.departs), delay: busLate(bus1), icon: 'bus', line: bus1.line, text: bus1.from });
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
    steps.push({ time: ms(bus2.departs), delay: busLate(bus2), icon: 'bus', line: bus2.line, text: bus2.from });
  }
  const end = plan.last ? shortPlace(plan.last.spec.place) : trip.to.name;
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
            {step.icon === 'bus' && step.line ? (
              <LineBadge line={step.line} small />
            ) : step.icon === 'walk' ? (
              <Footprints color={COLORS.muted} size={16} />
            ) : step.icon === 'train' ? (
              <TrainFront color={COLORS.strong} size={16} />
            ) : step.icon === 'change' ? (
              <ArrowRightLeft color={COLORS.muted} size={16} />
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

/* ---------- Het seintje ---------- */

function AlarmButton({ plan, active, now, locale, wide = true }: { plan: TripPlan; active: boolean; now: number; locale: Locale; wide?: boolean }) {
  const when = alarmAt(plan);
  const [busy, setBusy] = useState(false);
  if (!active && when <= now) {
    return (
      <View style={[styles.alarm, styles.alarmIdle, wide && styles.flex]}>
        <Text style={styles.alarmIdleText}>
          {plan.leaveAt <= now ? t('Nu vertrekken', 'Leave now') : t(`Vertrek om ${clockOf(plan.leaveAt, locale)}`, `Leave at ${clockOf(plan.leaveAt, locale)}`)}
        </Text>
      </View>
    );
  }
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await setBusAlarm(active ? null : plan);
    setBusy(false);
    if (!ok) {
      Alert.alert(
        t('Meldingen staan uit', 'Notifications are off'),
        t('Zet meldingen voor VTK aan in de instellingen van je toestel om een seintje te krijgen.', 'Turn on notifications for VTK in your device settings to get a reminder.'),
      );
    }
  };
  const label = active
    ? t(`Seintje om ${clockOf(when, locale)} staat aan`, `Reminder at ${clockOf(when, locale)} is on`)
    : t(`Seintje om ${clockOf(when, locale)}`, `Remind me at ${clockOf(when, locale)}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, busy }}
      accessibilityHint={
        active
          ? t('Tik om het seintje weg te halen', 'Tap to remove the reminder')
          : t(`Een melding vijf minuten voor je om ${clockOf(plan.leaveAt, locale)} weg moet`, `A notification five minutes before you leave at ${clockOf(plan.leaveAt, locale)}`)
      }
      onPress={toggle}
      style={({ pressed }) => [styles.alarm, active ? styles.alarmOn : styles.alarmOff, wide && styles.flex, pressed && styles.pressed]}
    >
      {active ? <BellRing color={COLORS.okInk} size={16} /> : <Bell color={COLORS.onSelectedAccent} size={16} />}
      <Text style={active ? styles.alarmOnText : styles.alarmOffText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- De reis als lijn ---------- */

type RailKind = 'start' | 'stop' | 'end';
type After = 'walk' | 'bus' | 'train' | null;

function Stop({
  time,
  extra,
  title,
  rail,
  after,
  children,
  onPress,
  hint,
  strong = false,
}: {
  time: string;
  extra?: string | null;
  title: string;
  rail: RailKind;
  after: After;
  children?: React.ReactNode;
  onPress?: () => void;
  hint?: string;
  strong?: boolean;
}) {
  const body = (
    <View style={styles.stop}>
      <View style={styles.stopTime}>
        <Text style={[styles.stopClock, strong && styles.stopClockStrong]}>{time}</Text>
        {extra ? <Text style={styles.late}>{extra}</Text> : null}
      </View>
      <View style={styles.rail}>
        {rail === 'start' ? (
          <View style={styles.dotStart} />
        ) : rail === 'end' ? (
          <View style={styles.dotEnd}>
            <House color={COLORS.onYellow} size={12} />
          </View>
        ) : (
          <View style={styles.dot} />
        )}
        {after ? <View style={after === 'walk' ? styles.railWalk : after === 'bus' ? styles.railBus : styles.railTrain} /> : null}
      </View>
      <View style={styles.stopBody}>
        <Text style={[styles.stopTitle, strong && styles.stopTitleStrong]}>{title}</Text>
        {children}
      </View>
      {onPress ? (
        <View style={styles.stopMore}>
          <Text style={styles.stopMoreText}>{hint}</Text>
          <ChevronRight color={COLORS.muted} size={16} />
        </View>
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [pressed && styles.stopPressed]}>
      {body}
    </Pressable>
  );
}

function TripSheet({
  plan,
  trip,
  locale,
  now,
  alarmActive,
  onTrain,
  onClose,
}: {
  plan: TripPlan;
  trip: Trip;
  locale: Locale;
  now: number;
  alarmActive: boolean;
  onTrain: () => void;
  onClose: () => void;
}) {
  const prefs = useBusPrefs();
  const [picking, setPicking] = useState<Side | null>(null);
  const { train } = plan;
  const bus1 = plan.first?.chosen ?? null;
  const bus2 = plan.last?.chosen ?? null;
  const dep = trainDeparts(train);
  const arr = trainArrives(train);
  const delay = Math.round(train.delay / 60);
  const arrDelay = Math.round(train.arrivalDelay / 60);
  const total = minutesBetween(plan.leaveAt, plan.endAt);

  if (picking) {
    const legPlan = picking === 'first' ? plan.first : plan.last;
    return (
      <Sheet
        visible
        title={picking === 'first' ? t('Bus naar het station', 'Bus to the station') : t('Bus van het station', 'Bus from the station')}
        onClose={onClose}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setPicking(null)}
          hitSlop={6}
          style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}
        >
          <ChevronLeft color={COLORS.strong} size={18} />
          <Text style={styles.backText}>{t('Je reis', 'Your journey')}</Text>
        </Pressable>
        {legPlan ? (
          <BusOptions
            plan={plan}
            leg={legPlan}
            transfer={prefs.transfer}
            now={now}
            locale={locale}
            onPick={(ride) => {
              chooseBus(train, legPlan.spec.side, ride === legPlan.recommended ? null : ride);
              setPicking(null);
            }}
          />
        ) : null}
      </Sheet>
    );
  }

  return (
    <Sheet visible title={t('Je reis', 'Your journey')} onClose={onClose}>
      <Text style={styles.sheetLead}>
        {`${clockOf(plan.leaveAt, locale)} → ${clockOf(plan.endAt, locale)} · ${span(total)}`}
      </Text>
      {plan.reachable ? (
        <View style={styles.sheetAlarm}>
          <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} />
        </View>
      ) : (
        <Text style={styles.gone}>{t('Deze rit haal je niet meer.', 'You can no longer make this journey.')}</Text>
      )}

      <View style={styles.line}>
        {plan.first ? (
          bus1 ? (
            <>
              <Stop time={clockOf(plan.leaveAt, locale)} title={shortPlace(plan.first.spec.place)} rail="start" after="walk" strong>
                <WalkText minutes={bus1.walk} to={bus1.from} />
              </Stop>
              <Stop
                time={clockOf(ms(bus1.departs), locale)}
                extra={busDelay(bus1)}
                title={bus1.from}
                rail="stop"
                after="bus"
                onPress={() => setPicking('first')}
                hint={t('Andere bus', 'Other bus')}
              >
                <BusLine ride={bus1} />
              </Stop>
              <Stop time={clockOf(ms(bus1.arrives), locale)} title={bus1.to} rail="stop" after="walk">
                <TransferText minutes={transferMinutes(plan, 'first', bus1)} wanted={prefs.transfer} what="train" />
              </Stop>
            </>
          ) : (
            <Stop
              time="--:--"
              title={shortPlace(plan.first.spec.place)}
              rail="start"
              after="walk"
              onPress={plan.first.options.length > 0 ? () => setPicking('first') : undefined}
              hint={t('Kies een bus', 'Pick a bus')}
            >
              <Text style={styles.stopSub}>{t('Geen bus die op tijd aan het station is.', 'No bus reaches the station in time.')}</Text>
            </Stop>
          )
        ) : null}

        {(train.legs.length > 0 ? train.legs : [null]).map((trainLeg, index, all) => {
          // Elke trein apart, met de overstap ertussen. Zonder stukken (oude gegevens) één trein.
          const fromTime = trainLeg ? trainLeg.from.time : train.departs;
          const fromDelay = trainLeg ? Math.round(trainLeg.from.delay / 60) : delay;
          const platform = trainLeg ? trainLeg.from.platform : train.platform;
          const station = trainLeg ? trainLeg.from.station : trip.from.name;
          const kind = trainLeg ? trainLeg.name.split(' ')[0] || train.kind : train.kind;
          const legDep = trainLeg ? trainLeg.from.time + trainLeg.from.delay * 1000 : dep;
          const legArr = trainLeg ? trainLeg.to.time + trainLeg.to.delay * 1000 : arr;
          const before = index > 0 ? all[index - 1] : null;
          const change = before && trainLeg ? minutesBetween(before.to.time + before.to.delay * 1000, legDep) : 0;
          return (
            <View key={index}>
              {before ? (
                <Stop
                  time={clockOf(before.to.time, locale)}
                  extra={before.to.delay >= 60 ? `+${Math.round(before.to.delay / 60)}` : null}
                  title={before.to.platform ? t(`${before.to.station}, spoor ${before.to.platform}`, `${before.to.station}, track ${before.to.platform}`) : before.to.station}
                  rail="stop"
                  after="walk"
                >
                  <Text style={[styles.stopSub, change < 3 && styles.tight]}>
                    {platform
                      ? t(`Overstappen: ${change} min, naar spoor ${platform}`, `Change: ${change} min, to track ${platform}`)
                      : t(`Overstappen: ${change} min`, `Change: ${change} min`)}
                  </Text>
                </Stop>
              ) : null}
              <Stop
                time={clockOf(fromTime, locale)}
                extra={fromDelay > 0 ? `+${fromDelay}` : null}
                title={platform ? t(`${station}, spoor ${platform}`, `${station}, track ${platform}`) : station}
                rail={index === 0 && !plan.first ? 'start' : 'stop'}
                after="train"
                onPress={index === 0 ? onTrain : undefined}
                hint={t('Details', 'Details')}
                strong={index === 0 && !plan.first}
              >
                <Text style={styles.stopSub}>
                  {[kind, trainLeg?.direction ? t(`richting ${trainLeg.direction}`, `towards ${trainLeg.direction}`) : null, span(minutesBetween(legDep, legArr))]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {index === 0 && train.canceled ? <Text style={styles.late}>{t('afgeschaft', 'cancelled')}</Text> : null}
              </Stop>
            </View>
          );
        })}

        <Stop
          time={clockOf(train.arrives, locale)}
          extra={arrDelay > 0 ? `+${arrDelay}` : null}
          title={trip.to.name}
          rail={plan.last ? 'stop' : 'end'}
          after={plan.last ? 'walk' : null}
          strong={!plan.last}
        >
          {plan.last && bus2 ? <TransferText minutes={transferMinutes(plan, 'last', bus2)} wanted={prefs.transfer} what="bus" /> : null}
        </Stop>

        {plan.last ? (
          bus2 ? (
            <>
              <Stop
                time={clockOf(ms(bus2.departs), locale)}
                extra={busDelay(bus2)}
                title={bus2.from}
                rail="stop"
                after="bus"
                onPress={() => setPicking('last')}
                hint={t('Andere bus', 'Other bus')}
              >
                <BusLine ride={bus2} />
              </Stop>
              <Stop time={clockOf(ms(bus2.arrives), locale)} title={bus2.to} rail="stop" after="walk">
                <WalkText minutes={bus2.walk} to={shortPlace(plan.last.spec.place)} />
              </Stop>
              <Stop time={clockOf(plan.endAt, locale)} title={shortPlace(plan.last.spec.place)} rail="end" after={null} strong />
            </>
          ) : (
            <Stop
              time="--:--"
              title={shortPlace(plan.last.spec.place)}
              rail="end"
              after={null}
              onPress={plan.last.options.length > 0 ? () => setPicking('last') : undefined}
              hint={t('Kies een bus', 'Pick a bus')}
            >
              <Text style={styles.stopSub}>{t('Geen bus meer die aansluit.', 'No connecting bus.')}</Text>
            </Stop>
          )
        ) : null}
      </View>

      {plan.first?.picked || plan.last?.picked ? (
        <Text style={styles.note}>
          {t('Je koos zelf een bus; die blijft bewaard voor deze trein.', 'You picked a bus yourself; it stays saved for this train.')}
        </Text>
      ) : null}
    </Sheet>
  );
}

function busDelay(ride: AppBusRide): string | null {
  const minutes = Math.round((ms(ride.departs) - ms(ride.departsPlanned)) / 60_000);
  return minutes > 0 ? `+${minutes}` : null;
}

function BusLine({ ride }: { ride: AppBusRide }) {
  return (
    <View style={styles.inline}>
      <LineBadge line={ride.line} small />
      <Text style={styles.stopSub} numberOfLines={1}>
        {[ride.headsign ? t(`richting ${ride.headsign}`, `towards ${ride.headsign}`) : null, `${minutesBetween(ms(ride.departs), ms(ride.arrives))} min`]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {ride.cancelled ? <Text style={styles.late}>{t('rijdt niet', 'cancelled')}</Text> : null}
    </View>
  );
}

function WalkText({ minutes, to }: { minutes: number; to: string }) {
  return (
    <View style={styles.inline}>
      <Footprints color={COLORS.muted} size={14} />
      <Text style={styles.stopSub}>{t(`${minutes} min stappen naar ${to}`, `${minutes} min walk to ${to}`)}</Text>
    </View>
  );
}

function TransferText({ minutes, wanted, what }: { minutes: number; wanted: number; what: 'train' | 'bus' }) {
  const tight = minutes < wanted;
  const text =
    what === 'train'
      ? t(`${minutes} min om over te stappen op de trein`, `${minutes} min to change to the train`)
      : t(`${minutes} min tot de bus`, `${minutes} min until the bus`);
  return <Text style={[styles.stopSub, tight && styles.tight]}>{tight ? t(`Krap: ${text}`, `Tight: ${text}`) : text}</Text>;
}

/** De bussen die je voor dit stuk kan nemen, ook de krappe. */
function BusOptions({
  plan,
  leg,
  transfer,
  now,
  locale,
  onPick,
}: {
  plan: TripPlan;
  leg: LegPlan;
  transfer: number;
  now: number;
  locale: Locale;
  onPick: (ride: AppBusRide) => void;
}) {
  if (leg.options.length === 0) {
    return <Text style={styles.statusText}>{t('Geen bussen voor deze trein.', 'No buses for this train.')}</Text>;
  }
  return (
    <>
      <Text style={styles.sheetLead}>
        {leg.spec.side === 'first'
          ? [
              t(`Je trein vertrekt om ${clockOf(trainDeparts(plan.train), locale)}`, `Your train leaves at ${clockOf(trainDeparts(plan.train), locale)}`),
              plan.train.platform ? t(`spoor ${plan.train.platform}`, `track ${plan.train.platform}`) : null,
            ]
              .filter(Boolean)
              .join(', ')
          : t(`Je trein komt aan om ${clockOf(trainArrives(plan.train), locale)}`, `Your train arrives at ${clockOf(trainArrives(plan.train), locale)}`)}
      </Text>
      <View style={styles.boardCard}>
        {leg.options.map((ride, index) => {
          const minutes = transferMinutes(plan, leg.spec.side, ride);
          const tight = minutes < transfer;
          const chosen = ride === leg.chosen;
          const recommended = ride === leg.recommended;
          const left = leg.spec.side === 'first' && ms(ride.departs) < now - 60_000;
          const disabled = ride.cancelled || left;
          return (
            <Pressable
              key={ride.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen, disabled }}
              disabled={disabled}
              onPress={() => onPick(ride)}
              style={({ pressed }) => [styles.option, index > 0 && styles.optionLine, chosen && styles.optionChosen, disabled && styles.rowGone, pressed && styles.pressed]}
            >
              <LineBadge line={ride.line} />
              <View style={styles.optionBody}>
                <Text style={[styles.optionTime, ride.cancelled && styles.struck]}>
                  {leg.spec.side === 'first'
                    ? `${clockOf(leaveFor(ride), locale)} → ${clockOf(ms(ride.arrives), locale)}`
                    : `${clockOf(ms(ride.departs), locale)} → ${clockOf(homeAfter(ride), locale)}`}
                  {busDelay(ride) ? <Text style={styles.late}>{`  ${busDelay(ride)}`}</Text> : null}
                </Text>
                <Text style={styles.optionSub} numberOfLines={2}>
                  {leg.spec.side === 'first'
                    ? t(
                        `${ride.from} om ${clockOf(ms(ride.departs), locale)} · ${ride.walk} min stappen`,
                        `${ride.from} at ${clockOf(ms(ride.departs), locale)} · ${ride.walk} min walk`,
                      )
                    : t(
                        `tot ${ride.to} · ${ride.walk} min stappen`,
                        `to ${ride.to} · ${ride.walk} min walk`,
                      )}
                </Text>
                <View style={styles.inline}>
                  {ride.cancelled ? (
                    <Text style={styles.late}>{t('Rijdt niet', 'Cancelled')}</Text>
                  ) : left ? (
                    <Text style={styles.optionSub}>{t('Al weg', 'Already left')}</Text>
                  ) : (
                    <Text style={[styles.optionSub, tight ? styles.tight : styles.okText]}>
                      {tight
                        ? t(`Krap: ${minutes} min overstappen`, `Tight: ${minutes} min to change`)
                        : t(`${minutes} min overstappen`, `${minutes} min to change`)}
                    </Text>
                  )}
                  {recommended ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{t('Aangeraden', 'Recommended')}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {chosen ? <Check color={COLORS.strong} size={20} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>
        {t(
          'Wat je kiest, blijft bewaard voor deze trein, ook als je de app sluit. Het seintje schuift mee.',
          'Your choice stays saved for this train, even if you close the app. The reminder moves along.',
        )}
      </Text>
    </>
  );
}

/* ---------- Alle bussen ---------- */

/**
 * Alle bussen, zoals een haltebord maar dan voor jou: per bus wanneer je vertrekt
 * en wanneer je aan het station bent (of thuis), waar je opstapt, en welke trein
 * je ermee haalt, met de overstaptijd. Een tik neemt die bus voor die trein.
 */
function BusBoard({
  plans,
  legs,
  first,
  last,
  now,
  locale,
  onPicked,
  onClose,
}: {
  plans: TripPlan[];
  legs: { first: BusLegSpec | null; last: BusLegSpec | null };
  first: AppBusRide[] | null;
  last: AppBusRide[] | null;
  now: number;
  locale: Locale;
  /** Een bus gekozen voor deze trein. */
  onPicked: (trainKey: string) => void;
  onClose: () => void;
}) {
  const prefs = useBusPrefs();
  const [side, setSide] = useState<Side>(legs.first ? 'first' : 'last');
  const spec = side === 'first' ? legs.first : legs.last;
  const rides = ((side === 'first' ? first : last) ?? [])
    .filter((ride) => (side === 'first' ? leaveFor(ride) : ms(ride.departs)) >= now - 60_000)
    .slice(0, 14);
  const clock = (value: number) => clockOf(value, locale);

  /** De trein bij deze bus: de eerste die je ermee haalt, of de laatste waarna hij rijdt. */
  const planFor = (ride: AppBusRide): TripPlan | null =>
    side === 'first'
      ? (plans.find((plan) => trainDeparts(plan.train) >= ms(ride.arrives)) ?? null)
      : ([...plans].reverse().find((plan) => trainArrives(plan.train) <= ms(ride.departs)) ?? null);

  return (
    <Sheet visible title={t('Bussen', 'Buses')} onClose={onClose}>
      {legs.first && legs.last ? (
        <View style={styles.segment}>
          {(['first', 'last'] as const).map((item) => {
            const active = side === item;
            const label = item === 'first' ? t('Naar het station', 'To the station') : t('Van het station', 'From the station');
            return (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSide(item)}
                style={[styles.segmentItem, active && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {spec ? (
        <Text style={styles.sheetLead}>
          {side === 'first' ? `${shortPlace(spec.place)} → ${spec.station.name}` : `${spec.station.name} → ${shortPlace(spec.place)}`}
        </Text>
      ) : null}
      {rides.length === 0 ? (
        <Text style={styles.statusText}>{t('Geen bussen meer gevonden.', 'No more buses found.')}</Text>
      ) : (
        <View style={styles.boardCard}>
          {rides.map((ride, index) => {
            const plan = planFor(ride);
            const leg = plan ? (side === 'first' ? plan.first : plan.last) : null;
            const chosen = leg?.chosen?.id === ride.id;
            const change = plan ? transferMinutes(plan, side, ride) : null;
            const tight = change !== null && change < prefs.transfer;
            const start = side === 'first' ? leaveFor(ride) : ms(ride.departs);
            const end = side === 'first' ? ms(ride.arrives) : homeAfter(ride);
            const where =
              side === 'first'
                ? t(`${ride.from} om ${clock(ms(ride.departs))} · ${ride.walk} min stappen`, `${ride.from} at ${clock(ms(ride.departs))} · ${ride.walk} min walk`)
                : t(`${ride.from}, tot ${ride.to} · ${ride.walk} min stappen`, `${ride.from}, to ${ride.to} · ${ride.walk} min walk`);
            const pick = () => {
              if (!plan || !leg || ride.cancelled) return;
              chooseBus(plan.train, side, ride.id === leg.recommended?.id ? null : ride);
              onPicked(plan.train.key);
            };
            return (
              <Pressable
                key={ride.id}
                accessibilityRole="button"
                accessibilityState={{ selected: chosen, disabled: !plan || ride.cancelled }}
                accessibilityHint={plan ? t('Neemt deze bus voor die trein', 'Takes this bus for that train') : undefined}
                disabled={!plan || ride.cancelled}
                onPress={pick}
                style={({ pressed }) => [
                  styles.option,
                  index > 0 && styles.optionLine,
                  chosen && styles.optionChosen,
                  ride.cancelled && styles.rowGone,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.optionBody}>
                  <Text style={[styles.boardSpan, ride.cancelled && styles.struck]}>
                    {`${clock(start)} → ${clock(end)}`}
                    {busDelay(ride) ? <Text style={styles.late}>{`  ${busDelay(ride)}`}</Text> : null}
                  </Text>
                  <View style={styles.inline}>
                    <LineBadge line={ride.line} small />
                    <Text style={styles.optionSub} numberOfLines={1}>
                      {ride.cancelled ? t('rijdt niet', 'cancelled') : where}
                    </Text>
                  </View>
                </View>
                {plan ? (
                  <View style={styles.boardTime}>
                    <View style={styles.inline}>
                      {chosen ? <Check color={COLORS.okInk} size={14} /> : null}
                      <Text style={styles.boardTrain}>
                        {side === 'first'
                          ? t(`trein ${clock(trainDeparts(plan.train))}`, `train ${clock(trainDeparts(plan.train))}`)
                          : t(`na ${clock(trainArrives(plan.train))}`, `after ${clock(trainArrives(plan.train))}`)}
                      </Text>
                    </View>
                    {change !== null ? (
                      <Text style={[styles.optionSub, tight && styles.tight]}>
                        {tight ? t(`krap, ${change} min`, `tight, ${change} min`) : t(`${change} min overstap`, `${change} min to change`)}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingLeft: 14, paddingRight: 6, paddingTop: 12, paddingBottom: 6 },
  title: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  place: {
    flexShrink: 1,
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 34,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  placeText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  more: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rowGone: { opacity: 0.45 },
  struck: { textDecorationLine: 'line-through' },

  steps: { gap: 6 },
  boardSpan: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  boardTrain: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  stepDone: { opacity: 0.45 },
  stepNow: { fontFamily: FONTS.bold, color: COLORS.strong },
  wholeLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 2, paddingTop: SPACING.sm },
  wholeLinkText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  pinHead: { paddingHorizontal: 14, paddingBottom: SPACING.sm, gap: 2 },
  pinStatus: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.4, color: COLORS.ink },
  pinSpan: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  step: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 22 },
  stepTime: { width: 44, fontFamily: FONTS.bold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  stepIcon: { width: 26, alignItems: 'center' },
  stepText: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink },
  stepTextQuiet: { fontFamily: FONTS.regular, color: COLORS.muted },
  late: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  status: { paddingHorizontal: 14, paddingVertical: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  statusText: { ...TYPE.small, color: COLORS.muted },

  footer: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  elsewhere: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.paper,
  },
  elsewhereText: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.muted },
  detail: { gap: SPACING.md, paddingHorizontal: 14, paddingTop: 4, paddingBottom: 14, backgroundColor: COLORS.paper2 },
  detailActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  whole: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
    justifyContent: 'center',
  },
  unpin: { marginLeft: 'auto', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.sm },
  unpinText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  wholeText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  alarm: {
    height: 44,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  alarmOff: { backgroundColor: COLORS.selected },
  alarmOffText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onSelected },
  alarmOn: { backgroundColor: COLORS.okBg },
  alarmOnText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.okInk },
  alarmIdle: { backgroundColor: COLORS.wash },
  alarmIdleText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

  badge: {
    minWidth: 30,
    height: 24,
    paddingHorizontal: 5,
    borderRadius: 6,
    backgroundColor: COLORS.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSmall: { minWidth: 22, height: 18, borderRadius: 5, paddingHorizontal: 4 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.surface },
  badgeTextSmall: { fontSize: 11 },

  sheetLead: { ...TYPE.small, color: COLORS.body, marginBottom: SPACING.md },
  sheetAlarm: { flexDirection: 'row', marginBottom: SPACING.lg },
  gone: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk, marginBottom: SPACING.md },
  line: { marginBottom: SPACING.md },
  stop: { flexDirection: 'row', gap: SPACING.sm, minHeight: 52 },
  stopPressed: { opacity: 0.6 },
  stopTime: { width: 48, paddingTop: 2 },
  stopClock: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.body, fontVariant: ['tabular-nums'] },
  stopClockStrong: { fontFamily: FONTS.bold, color: COLORS.ink },
  rail: { width: 22, alignItems: 'center' },
  dot: { marginTop: 5, width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: COLORS.strong, backgroundColor: COLORS.surface },
  dotStart: { marginTop: 4, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.okInk },
  dotEnd: {
    marginTop: 1,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railWalk: { flex: 1, width: 0, marginTop: 3, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: COLORS.muted },
  railBus: { flex: 1, marginTop: 2, width: 6, borderRadius: 3, backgroundColor: COLORS.yellow },
  railTrain: { flex: 1, marginTop: 2, width: 6, borderRadius: 3, backgroundColor: COLORS.strong },
  stopBody: { flex: 1, gap: 3, paddingBottom: SPACING.lg },
  stopTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  stopTitleStrong: { fontFamily: FONTS.bold },
  stopSub: { flexShrink: 1, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18, color: COLORS.body },
  stopMore: { flexDirection: 'row', alignItems: 'flex-start', gap: 2, paddingTop: 2 },
  stopMoreText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tight: { fontFamily: FONTS.semibold, color: COLORS.lowInk },
  okText: { color: COLORS.okInk },
  note: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm },

  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: SPACING.sm, marginBottom: SPACING.sm },
  backText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  boardCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.md, paddingVertical: 12 },
  optionLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  optionChosen: { backgroundColor: COLORS.okBg },
  optionBody: { flex: 1, gap: 2 },
  optionTime: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  optionSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, color: COLORS.muted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.okBg },
  pillText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.okInk },
  boardTime: { alignItems: 'flex-end' },

  segment: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, marginBottom: SPACING.md },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },
});
