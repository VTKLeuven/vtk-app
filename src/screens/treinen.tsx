import { useLocalSearchParams } from 'expo-router';
import { ArrowUpDown, BusFront, CalendarDays, Check, ChevronDown, ChevronUp, House, LocateFixed, Pin, RotateCw, Settings } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  busLegs,
  busOff,
  currentTime,
  pinTrip,
  planTrip,
  setBusOff,
  setFromHere,
  trainArrives,
  trainDeparts,
  unpinTrip,
  useBusAlarm,
  useBusChoices,
  useBusPrefs,
  useBusRides,
  usePinnedTrip,
  useStationWithCoords,
} from '../bus';
import { BusList } from '../components/BusList';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { lessonFor, LessonLine, TrainHeader, TrainRow, useStationResults } from '../components/TrainCard';
import { useMinuteTick } from '../useMinuteTick';
import { JourneySheet } from '../components/JourneySheet';
import { Wheel } from '../components/Wheel';
import { RoundToggle } from '../components/RoundToggle';
import { YellowHead, YellowHeadButton } from '../components/YellowHead';
import { Sheet } from '../components/planning/PlanningSheets';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { addDays, daysBetween, shortDay, weekdayOf } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  activeOnce,
  brusselsMoment,
  brusselsMs,
  cachedTrains,
  currentTrip,
  currentWeekend,
  fetchTrains,
  fetchTrainsBefore,
  fetchTrainsFrom,
  lastJourney,
  HEVERLEE,
  isLeuvenStation,
  LEUVEN,
  leuvenOf,
  placeLabel,
  placeStations,
  recentStations,
  rememberJourney,
  stationForWeek,
  isPendel,
  pendelDirectionToday,
  tripTitle,
  useTrainPrefs,
  windowEndsAt,
  type Station,
  type Train,
  type TrainPrefs,
  type TrainWhen,
  type Trip,
} from '../trains';

/** Zoveel treinen per keer; "Vroegere" en "Latere treinen" vragen er nog zoveel bij. */
const PAGE = 6;
/** Zoveel treinen staan er meteen. */
const FIRST = 10;
/** Met de bus erbij zoveel extra: wie zijn bus al mist, valt weg. */
const SPARE = 4;
/** Zoveel dagen vooruit kan je kiezen, vandaag inbegrepen. */
const DAYS = 14;
const DAY_INDEXES = Array.from({ length: DAYS }, (_, index) => index);
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute);

type Field = 'from' | 'to';
type Tab = 'treinen' | 'bussen';

/** Waar thuis nu is: het station van deze rit of dit weekend. */
function homeStation(prefs: TrainPrefs): Station | null {
  return currentTrip(prefs)?.home ?? activeOnce(prefs)?.station ?? stationForWeek(prefs, currentWeekend(prefs)) ?? prefs.home;
}

/**
 * Naar huis of terug naar Leuven, naar de dag: in je venster wat dat venster zegt, anders
 * in het weekend (tot maandagmiddag) terug en de rest van de week naar huis.
 */
function directionToday(prefs: TrainPrefs): 'out' | 'back' {
  const live = currentTrip(prefs);
  if (live) return live.direction;
  // Wie pendelt: voor het omslagmoment naar Leuven, daarna naar huis.
  if (isPendel(prefs)) return pendelDirectionToday(prefs);
  const now = brusselsMoment(currentTime());
  const day = weekdayOf(now.date);
  return day === 5 || day === 6 || (day === 0 && now.minutes < 12 * 60) ? 'back' : 'out';
}
/** Nu, of een eigen moment (Vertrek of Aankomst, met dag en uur): het blad `WhenSheet`. */
type Preset = 'now' | 'custom';

/**
 * Treinen (december 2026, scherm 4 uit
 * https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm): elke rit, van en naar waar
 * je wil. Zo kort mogelijk: Naar is meteen een invoerveld (vanaf Home met het
 * toetsenbord open), en je plekken en je laatste bestemmingen staan als pillen
 * zolang je Van of Naar tikt (niet terwijl je typt; pas vanaf twee: één pil is
 * geen keuze). De tijd staat op Nu; tik je op de cijfers, dan opent de kiezer
 * van het toestel (een dialoog op Android, wielen in een blad op iOS), en een
 * agendaknop kiest de datum. In een oudere build zonder die module blijven de
 * wielen en de dagkiesers staan. Een tik op een trein opent dezelfde reisdetails
 * als op de kaart van Home. De laatste rit blijft op het toestel staan.
 *
 * De kaart onder "Voor jou" toont enkel de rit naar huis binnen je vensters; hier
 * heb je die grenzen niet. Haar instellingen staan onderaan.
 */
export default function TreinenScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const prefs = useTrainPrefs();
  const params = useLocalSearchParams<{ kies?: string }>();
  // Standaard je rit van vandaag: Leuven naar huis, of terug (zie `directionToday`).
  // Zonder station thuis de laatste rit die je zocht.
  const [journey, setJourney] = useState(() => {
    const home = homeStation(prefs);
    const leuven = leuvenOf(prefs);
    if (home && !isLeuvenStation(home)) return directionToday(prefs) === 'out' ? { from: leuven, to: home } : { from: home, to: leuven };
    return lastJourney() ?? { from: leuven, to: prefs.home };
  });
  const [tab, setTab] = useState<Tab>('treinen');
  const tick = useMinuteTick();
  const busPrefs = useBusPrefs();
  const choices = useBusChoices();
  const alarm = useBusAlarm();
  /** Welk veld je typt; vanaf Home ("Waar wil je naartoe?") meteen Naar. */
  const [editing, setEditing] = useState<Field | null>(() => (params.kies === '1' || !journey.to ? 'to' : null));
  const [query, setQuery] = useState('');
  const { results: found, failed: stationsFailed } = useStationResults(query, editing !== null);
  const [recent] = useState(recentStations);
  const [preset, setPreset] = useState<Preset>('now');
  /** `null`: nu. */
  const [moment, setMoment] = useState<{ date: string; minutes: number } | null>(null);
  const [by, setBy] = useState<TrainWhen['by']>('departure');
  const [result, setResult] = useState<{
    key: string;
    trains: Train[] | null;
    failed: boolean;
    more: 'before' | 'after' | null;
    savedAt?: number | null;
  }>({
    key: '',
    trains: null,
    failed: false,
    more: null,
  });
  /** Opnieuw proberen na een fout. */
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<Train | null>(null);
  /** Het blad met Vertrek of Aankomst, Nu, en de dag en het uur. */
  const [whenOpen, setWhenOpen] = useState(false);

  const { from, to } = journey;
  // Tussen Leuven en thuis is het je rit naar huis of terug: dan komt de bus erbij, deur
  // tot deur, zoals op de kaart van Home.
  const home = homeStation(prefs);
  const trip = useMemo<Trip | null>(() => {
    if (!to) return null;
    const homes = [home?.id, prefs.home?.id].filter(Boolean);
    if (isLeuvenStation(from) && homes.includes(to.id)) return { direction: 'out', home: to, once: false, from, to };
    if (isLeuvenStation(to) && homes.includes(from.id)) return { direction: 'back', home: from, once: false, from, to };
    return null;
  }, [from, to, home?.id, prefs.home?.id]);
  const wanted = FIRST + (trip ? SPARE : 0);
  const key = `${from.id}>${to?.id ?? ''}@${moment ? `${moment.date} ${moment.minutes}` : 'nu'}/${by}`;

  // Mislukt het ophalen (iRail ligt soms even plat), dan elke minuut vanzelf opnieuw.
  const retryTick = result.key === key && result.failed ? tick : 0;
  useEffect(() => {
    if (!to || from.id === to.id) return;
    let live = true;
    // Vertrekken: tien treinen vanaf dat moment (in stukken, iRail geeft er zes per keer).
    // Aankomen: wat iRail voor dat uur geeft, en daarna vroeger of later.
    const load =
      by === 'arrival'
        ? fetchTrains(from, to, PAGE, { ...(moment ?? nowInLeuven()), by })
        : fetchTrainsFrom(from, to, moment ? brusselsMs(moment.date, moment.minutes) : Date.now(), wanted, moment === null);
    load.then(
      (trains) => live && setResult({ key, trains, failed: false, more: null }),
      () => {
        if (!live) return;
        // Voor nu: wat het toestel nog weet, zolang die treinen niet weg zijn.
        const kept = moment || by === 'arrival' ? null : cachedTrains(from, to, PAGE);
        setResult({ key, trains: kept?.trains ?? null, failed: true, more: null, savedAt: kept?.savedAt ?? null });
      },
    );
    return () => {
      live = false;
    };
  }, [from, to, moment, by, key, attempt, wanted, retryTick]);

  const retry = () => {
    setResult((current) => ({ ...current, key: '' }));
    setAttempt((n) => n + 1);
  };

  const shown = result.key === key ? result : { key, trains: null, failed: false, more: null, savedAt: null };

  /** Vroegere of latere treinen erbij, zonder de lijst te verliezen. */
  const extend = (side: 'before' | 'after') => {
    const list = shown.trains;
    if (!list || list.length === 0 || !to || shown.more) return;
    setResult({ ...shown, more: side });
    const load =
      side === 'before'
        ? fetchTrainsBefore(from, to, list[0].departs, PAGE)
        : fetchTrainsFrom(from, to, list[list.length - 1].departs + 60_000, PAGE);
    load.then(
      (more) =>
        setResult((current) => {
          if (current.key !== key || !current.trains) return current;
          const fresh = more.filter((train) => !current.trains!.some((had) => had.key === train.key));
          return { ...current, more: null, trains: side === 'before' ? [...fresh, ...current.trains] : [...current.trains, ...fresh] };
        }),
      () => setResult((current) => ({ ...current, more: null })),
    );
  };

  // De bus erbij voor de dag van de eerste trein, en per trein wanneer je weg moet.
  const firstDeparts = shown.trains?.[0]?.departs;
  const busDate = firstDeparts ? brusselsMoment(firstDeparts).date : (moment?.date ?? undefined);
  const homeCoords = useStationWithCoords(trip?.home ?? null);
  // Van waar je nu bent (het speldje, zoals op de kaart van Voor jou): ook voor een later moment.
  const here = useHere(Boolean(trip) && busPrefs.fromHere && trip?.direction === 'out', tick);
  const legs = trip ? busLegs(trip, busPrefs, homeCoords ?? trip.home, here) : { first: null, last: null };
  const firstBus = useBusRides(legs.first?.skip ? null : legs.first, tick, busDate);
  const lastBus = useBusRides(legs.last?.skip ? null : legs.last, tick, busDate);
  const firstSpec = legs.first?.skip ? legs.first : legs.first && !firstBus.unavailable && firstBus.rides ? legs.first : null;
  const lastSpec = legs.last?.skip ? legs.last : legs.last && !lastBus.unavailable && lastBus.rides ? legs.last : null;
  const now = currentTime();
  const allPlans =
    trip && shown.trains
      ? shown.trains.map((train) =>
          planTrip(train, { spec: firstSpec, rides: firstBus.rides }, { spec: lastSpec, rides: lastBus.rides }, busPrefs, choices, now),
        )
      : null;
  // Zoals op de kaart: geen trein waarvoor je al te laat bent, of waarvoor geen bus past.
  const anyBus = allPlans?.some((plan) => plan.first?.chosen) ?? false;
  const plans = allPlans?.filter((plan) => plan.reachable && !(anyBus && plan.first && !plan.first.chosen && !plan.first.skipped)) ?? null;
  const rows = plans ? plans.map((plan) => ({ train: plan.train, plan })) : (shown.trains ?? []).map((train) => ({ train, plan: null }));
  const openedPlan = opened && allPlans ? (allPlans.find((plan) => plan.train.key === opened.key) ?? null) : null;
  const startMs = moment ? brusselsMs(moment.date, moment.minutes) : null;
  // Wie pendelt, met "Volgens je lessen": je eerste les als lijn tussen de treinen naar
  // Leuven, voor nu of een moment vandaag (zoals op de kaart van Voor jou).
  const lessonDate = moment?.date ?? nowInLeuven().date;
  const lesson = by === 'departure' ? lessonFor(prefs, trip?.direction ?? null, lessonDate, now) : null;
  const arrivesAt = (row: (typeof rows)[number]) => (row.plan ? row.plan.endAt : trainArrives(row.train));
  const lateFrom = lesson ? rows.findIndex((row) => arrivesAt(row) > lesson.at) : -1;

  const setStations = (next: { from: Station; to: Station | null }) => {
    setJourney(next);
    rememberJourney(next.from, next.to);
  };

  /** Een station gekozen voor het veld dat open staat (of Naar, met een pil). */
  const pick = (station: Station) => {
    const field = editing ?? 'to';
    if (field === 'from') setStations({ from: station, to: to?.id === station.id ? from : to });
    else setStations({ from: from.id === station.id && to ? to : from, to: station });
    setEditing(null);
    setQuery('');
  };

  // Je plekken eerst (Thuis, je tweede thuis, je bewaarde plekken, Leuven), dan waar je onlangs naartoe ging.
  const field = editing ?? 'to';
  const other = field === 'from' ? to : from;
  const pills = useMemo(() => {
    const list = [...placeStations(prefs), leuvenOf(prefs), LEUVEN, HEVERLEE, ...recent];
    return list
      .filter((station, index) => list.findIndex((o) => o.id === station.id) === index)
      .filter((station) => station.id !== other?.id)
      .slice(0, 6);
  }, [prefs, recent, other?.id]);
  const current = field === 'from' ? from : to;
  const pinned = usePinnedTrip(currentTime());
  // Zoals bij De Lijn: een knop met Vertrek of Aankomst, de dag en het uur, die een blad opent.
  const today = nowInLeuven().date;
  // Vandaag zegt de knop niet: enkel het uur, of de dag ervoor wanneer het een andere is.
  const whenValue =
    preset === 'now' || !moment
      ? t('Nu', 'Now')
      : [
          moment.date === today ? null : moment.date === addDays(today, 1) ? t('morgen', 'tomorrow') : shortDay(moment.date),
          `${Math.floor(moment.minutes / 60)}:${String(moment.minutes % 60).padStart(2, '0')}`,
        ]
          .filter(Boolean)
          .join(' ');
  const whenKind = by === 'arrival' && preset === 'custom' ? t('Aankomst', 'Arrive') : t('Vertrek', 'Depart');

  // Het busje en het speldje, zoals op de kaart van Voor jou: de bus even uit (tot het venster
  // sluit), en naar huis vertrekken van waar je nu bent in plaats van je kot.
  const busToggle = tab === 'treinen' && trip !== null && [legs.first, legs.last].some((leg) => leg && leg.skip !== 'always');
  const busIsOff = busOff(busPrefs);
  const hereToggle = tab === 'treinen' && trip?.direction === 'out';
  const toggleHere = () => {
    if (busPrefs.fromHere) return setFromHere(false);
    void askHere().then((ok) => (ok ? setFromHere(true) : alertHereDenied()));
  };

  // Wanneer: onderaan dezelfde kaart als Van en Naar, op beide tabbladen.
  /** Het moment, met rechts de schakelaars die bij dit tabblad horen (zie `BusList`). */
  const whenRow = (extra: React.ReactNode) => (
    <View style={styles.whenRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${whenKind}: ${whenValue}`}
        accessibilityHint={t('Kies vertrek of aankomst, de dag en het uur', 'Choose departure or arrival, the day and the time')}
        onPress={() => setWhenOpen(true)}
        style={({ pressed }) => [styles.whenButton, pressed && styles.pressed]}
      >
        <CalendarDays color={COLORS.strong} size={18} />
        <Text style={styles.whenText} numberOfLines={1}>
          <Text style={styles.whenKind}>{`${whenKind}  `}</Text>
          {whenValue}
        </Text>
      </Pressable>
      {extra}
    </View>
  );
  const when = whenRow(
    <>
      {busToggle && trip ? (
        <RoundToggle
          active={!busIsOff}
          label={t('Met de bus', 'By bus')}
          hint={
            busIsOff
              ? t('Zet de bus weer aan', 'Turns the bus back on')
              : t('Zonder bus naar en van het station, tot deze rit voorbij is', 'No bus to and from the station, until this trip is over')
          }
          slash
          onPress={() => setBusOff(busIsOff ? null : windowEndsAt(prefs, trip.direction))}
        >
          <BusFront color={busIsOff ? COLORS.muted : COLORS.onSelected} size={18} />
        </RoundToggle>
      ) : null}
      {hereToggle ? (
        <RoundToggle
          active={busPrefs.fromHere}
          label={t('Vanaf waar je nu bent', 'From where you are now')}
          hint={
            busPrefs.fromHere
              ? isPendel(prefs)
                ? t('Vertrek weer vanaf je campus', 'Leave from your campus again')
                : t('Vertrek weer vanaf je kot', 'Leave from your room again')
              : t('Reken de bus naar het station vanaf je locatie', 'Plan the bus to the station from your location')
          }
          onPress={toggleHere}
        >
          <LocateFixed color={busPrefs.fromHere ? COLORS.onSelected : COLORS.muted} size={18} />
        </RoundToggle>
      ) : null}
    </>,
  );

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Treinen', 'Trains')}
          back
          tabs={{
            value: tab,
            onChange: setTab,
            options: [
              { value: 'treinen', label: t('Treinen', 'Trains') },
              { value: 'bussen', label: t('Bussen', 'Buses') },
            ],
            right: (
              <YellowHeadButton label={t('Trein en bus instellen', 'Set up Train and bus')} onPress={() => router.push('/naar-huis')}>
                <Settings color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            ),
          }}
        />
      }
      contentContainerStyle={styles.content}
      style={styles.root}
      keyboardShouldPersistTaps="handled"
    >
      {pinned ? (
        <View style={[styles.card, styles.pinned]}>
          <Pin color={COLORS.strong} size={16} />
          <Text style={styles.pinnedText} numberOfLines={2}>
            {t(
              `Vastgezet bij Voor jou: ${pinned.title}, trein van ${formatTime(new Date(trainDeparts(pinned.plan.train)).toISOString(), locale)}`,
              `Pinned in For you: ${pinned.title}, the ${formatTime(new Date(trainDeparts(pinned.plan.train)).toISOString(), locale)} train`,
            )}
          </Text>
          <Pressable accessibilityRole="button" onPress={unpinTrip} hitSlop={8} style={({ pressed }) => [pressed && styles.pressed]}>
            <Text style={styles.pinnedAction}>{t('Losmaken', 'Unpin')}</Text>
          </Pressable>
        </View>
      ) : null}
      {tab === 'treinen' ? (
        <View style={styles.card}>
          <View style={styles.stations}>
            <View style={styles.stationList}>
              <StationLine
                label={t('Van', 'From')}
                station={from}
                editing={editing === 'from'}
                query={query}
                onQuery={setQuery}
                onPress={() => {
                  setQuery('');
                  setEditing('from');
                }}
                onSubmit={() => found[0] && pick(found[0])}
                onCancel={() => setEditing(null)}
              />
              <View style={styles.hairline} />
              <StationLine
                label={t('Naar', 'To')}
                station={to}
                editing={editing === 'to'}
                query={query}
                onQuery={setQuery}
                onPress={() => {
                  setQuery('');
                  setEditing('to');
                }}
                onSubmit={() => found[0] && pick(found[0])}
                onCancel={() => setEditing(null)}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Van en naar omwisselen', 'Swap from and to')}
              disabled={!to}
              onPress={() => {
                if (!to) return;
                setEditing(null);
                setQuery('');
                setStations({ from: to, to: from });
              }}
              hitSlop={6}
              style={({ pressed }) => [styles.swap, !to && styles.disabled, pressed && styles.pressed]}
            >
              <ArrowUpDown color={COLORS.strong} size={18} />
            </Pressable>
          </View>
          {editing !== null && query.trim().length > 0 ? (
            <View style={styles.results}>
              {stationsFailed ? (
                <Text style={styles.status}>
                  {t('De stations konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stations. Try again later.')}
                </Text>
              ) : found.length === 0 ? (
                <Text style={styles.status}>{t('Geen station gevonden.', 'No station found.')}</Text>
              ) : (
                found.slice(0, 8).map((station) => (
                  <Pressable
                    key={station.id}
                    accessibilityRole="button"
                    onPress={() => pick(station)}
                    style={({ pressed }) => [styles.result, pressed && styles.rowPressed]}
                  >
                    <Text style={styles.resultText}>{station.name}</Text>
                  </Pressable>
                ))
              )}
            </View>
          ) : null}
          <View style={styles.hairlineFull} />
          <View style={styles.whenBlock}>{when}</View>
        </View>
      ) : null}

      {tab === 'treinen' && editing !== null && query.trim().length === 0 && pills.length > 1 ? (
        <View style={styles.pills} accessibilityLabel={field === 'from' ? t('Van', 'From') : t('Naar', 'To')}>
          {pills.map((station) => {
            const active = current?.id === station.id;
            const isHome = prefs.home?.id === station.id;
            return (
              <Pressable
                key={station.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${field === 'from' ? t('Van', 'From') : t('Naar', 'To')}: ${placeLabel(prefs, station)}`}
                onPress={() => pick(station)}
                style={({ pressed }) => [styles.pill, isHome && styles.pillHome, active && styles.pillActive, pressed && styles.pressed]}
              >
                {isHome ? (
                  <House color={active ? COLORS.onSelected : COLORS.onYellow} size={15} />
                ) : active ? (
                  <Check color={COLORS.onSelected} size={14} />
                ) : null}
                <Text style={[styles.pillText, isHome && styles.pillTextHome, active && styles.pillTextActive]} numberOfLines={1}>
                  {placeLabel(prefs, station)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}


      {tab === 'bussen' ? (
        <BusList defaultTowards={trip?.direction === 'back' ? 'kot' : 'station'} startMs={startMs} by={by} tick={tick} locale={locale} when={whenRow} />
      ) : !to ? (
        <Text style={styles.note}>{t('Typ of kies waar je naartoe wil.', 'Type or pick where you want to go.')}</Text>
      ) : from.id === to.id ? (
        <Text style={styles.note}>{t('Van en naar zijn hetzelfde station.', 'From and to are the same station.')}</Text>
      ) : (
        <View style={styles.card}>
          {(moment !== null || by === 'arrival') && shown.trains && shown.trains.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => extend('before')}
              disabled={shown.more !== null}
              style={({ pressed }) => [styles.earlier, pressed && styles.pressed]}
            >
              <ChevronUp color={COLORS.strong} size={16} />
              <Text style={styles.laterText}>
                {shown.more === 'before' ? t('Ophalen', 'Loading') : t('Vroegere treinen', 'Earlier trains')}
              </Text>
            </Pressable>
          ) : null}
          <TrainHeader />
          {shown.trains === null ? (
            shown.failed ? (
              <RetryRow text={t('De treinen konden niet geladen worden.', 'Could not load the trains.')} onRetry={retry} />
            ) : (
              <Text style={styles.status}>{t('Treinen ophalen', 'Loading trains')}</Text>
            )
          ) : shown.trains.length === 0 ? (
            <Text style={styles.status}>{t('Geen treinen gevonden op dit moment.', 'No trains found at this time.')}</Text>
          ) : (
            <>
              {shown.failed && shown.savedAt ? (
                <RetryRow
                  text={t(
                    `De treinen zijn nu niet op te halen. Dit is de lijst van ${formatTime(new Date(shown.savedAt).toISOString(), locale)} op je toestel, zonder nieuwe vertragingen; elke minuut opnieuw proberen.`,
                    `The trains cannot be fetched right now. This is the list from ${formatTime(new Date(shown.savedAt).toISOString(), locale)} on your phone, without new delays; trying again every minute.`,
                  )}
                  onRetry={retry}
                />
              ) : null}
              {rows.map(({ train, plan }, index) => (
                <View key={train.key}>
                  {lesson && index === lateFrom ? <LessonLine lesson={lesson.lesson} /> : null}
                  <TrainRow
                    train={train}
                    late={lesson !== null && lateFrom !== -1 && index >= lateFrom}
                    first={index === 0 && moment === null && by === 'departure'}
                    direction={trip ? trip.direction : 'plain'}
                    locale={locale}
                    door={
                      plan && (plan.first?.chosen || plan.last?.chosen)
                        ? {
                            leaveAt: plan.leaveAt,
                            endAt: plan.endAt,
                            line: plan.first?.chosen?.line ?? plan.last?.chosen?.line ?? null,
                            lineColor: (plan.first?.chosen ?? plan.last?.chosen)?.color ?? null,
                          }
                        : null
                    }
                    onOpen={() => setOpened(train)}
                  />
                  </View>
              ))}
              {lesson && lateFrom === -1 && rows.length > 0 ? <LessonLine lesson={lesson.lesson} /> : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => extend('after')}
                disabled={shown.more !== null}
                style={({ pressed }) => [styles.later, pressed && styles.pressed]}
              >
                <ChevronDown color={COLORS.strong} size={16} />
                <Text style={styles.laterText}>
                  {shown.more === 'after' ? t('Ophalen', 'Loading') : t('Latere treinen', 'Later trains')}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {opened && trip && openedPlan ? (
        <JourneySheet
          train={opened}
          plan={openedPlan}
          trip={trip}
          locale={locale}
          now={now}
          alarmActive={alarm?.key === opened.key}
          onPin={() => {
            pinTrip(openedPlan, trip, tripTitle(prefs, trip.direction));
            setOpened(null);
          }}
          onClose={() => setOpened(null)}
        />
      ) : opened ? (
        <JourneySheet
          train={opened}
          locale={locale}
          onClose={() => setOpened(null)}
          onPin={
            to
              ? () => {
                  pinTrip(
                    {
                      train: opened,
                      first: null,
                      last: null,
                      leaveAt: trainDeparts(opened),
                      endAt: trainArrives(opened),
                      reachable: true,
                    },
                    { direction: 'out', from, to, home: to, once: true },
                    `${from.name} → ${to.name}`,
                  );
                  setOpened(null);
                }
              : undefined
          }
        />
      ) : null}

      <WhenSheet
        open={whenOpen}
        by={preset === 'custom' ? by : 'departure'}
        moment={preset === 'custom' ? moment : null}
        minutes={tab === 'bussen'}
        onClose={() => setWhenOpen(false)}
        onPick={(next) => {
          setWhenOpen(false);
          if (!next) {
            setPreset('now');
            setMoment(null);
            setBy('departure');
            return;
          }
          setPreset('custom');
          setBy(next.by);
          setMoment(next.moment);
        }}
      />
    </HeadScroll>
  );
}

/**
 * Wanneer, zoals bij De Lijn (december 2026): Vertrek of Aankomst bovenaan, Nu, en wielen
 * voor de dag en het uur; bij een bus ook de minuten (een trein kies je op het uur, er
 * komen er toch tien). `onPick(null)` is Nu.
 */
function WhenSheet({
  open,
  by,
  moment,
  minutes,
  onClose,
  onPick,
}: {
  open: boolean;
  by: TrainWhen['by'];
  moment: { date: string; minutes: number } | null;
  minutes: boolean;
  onClose: () => void;
  onPick: (next: { by: TrainWhen['by']; moment: { date: string; minutes: number } } | null) => void;
}) {
  const start = () => {
    const now = nowInLeuven();
    const at = moment ?? now;
    return { by, day: Math.max(0, Math.min(DAYS - 1, daysBetween(now.date, at.date))), hour: Math.floor(at.minutes / 60), minute: at.minutes % 60 };
  };
  const [draft, setDraft] = useState(start);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(start());
  }
  const today = nowInLeuven().date;
  const dayLabel = (index: number) =>
    index === 0 ? t('Vandaag', 'Today') : index === 1 ? t('Morgen', 'Tomorrow') : shortDay(addDays(today, index));
  return (
    <Sheet visible={open} title={t('Wanneer', 'When')} onClose={onClose}>
      <View style={styles.sheetBody}>
        <View style={styles.segment}>
          {(['departure', 'arrival'] as const).map((value) => {
            const active = draft.by === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setDraft({ ...draft, by: value })}
                style={[styles.segmentItem, active && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {value === 'departure' ? t('Vertrek', 'Depart') : t('Aankomst', 'Arrive')}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.wheels}>
          <Wheel label={t('Dag', 'Day')} values={DAY_INDEXES} value={draft.day} format={dayLabel} onChange={(day) => setDraft({ ...draft, day })} width={150} />
          <Wheel
            label={t('Uur', 'Hour')}
            values={HOURS}
            value={draft.hour}
            format={(hour) => (minutes ? String(hour).padStart(2, '0') : `${String(hour).padStart(2, '0')}:00`)}
            onChange={(hour) => setDraft({ ...draft, hour })}
            width={minutes ? 56 : 90}
          />
          {minutes ? <Text style={styles.colon}>:</Text> : null}
          {minutes ? (
            <Wheel
              label={t('Minuten', 'Minutes')}
              values={MINUTES}
              value={draft.minute}
              format={(minute) => String(minute).padStart(2, '0')}
              onChange={(minute) => setDraft({ ...draft, minute })}
              width={56}
            />
          ) : null}
        </View>
        <View style={styles.sheetButtons}>
          <Pressable
            accessibilityRole="button"
            onPress={() => onPick(null)}
            style={({ pressed }) => [styles.sheetButton, styles.sheetButtonQuiet, pressed && styles.pressed]}
          >
            <Text style={styles.sheetButtonQuietText}>{t('Nu', 'Now')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              onPick({
                by: draft.by,
                moment: { date: addDays(today, draft.day), minutes: draft.hour * 60 + (minutes ? draft.minute : 0) },
              })
            }
            style={({ pressed }) => [styles.sheetButton, styles.sheetButtonMain, pressed && styles.pressed]}
          >
            <Text style={styles.sheetButtonMainText}>{t('Bevestig', 'Confirm')}</Text>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}

/** Van of Naar: de naam, en met een tik een invoerveld op dezelfde plek. */
function StationLine({
  label,
  station,
  editing,
  query,
  onQuery,
  onPress,
  onSubmit,
  onCancel,
}: {
  label: string;
  station: Station | null;
  editing: boolean;
  query: string;
  onQuery: (query: string) => void;
  onPress: () => void;
  onSubmit: () => void;
  /** Weggetikt zonder iets te typen: het station blijft wat het was. */
  onCancel: () => void;
}) {
  if (editing) {
    return (
      <View style={styles.stationLine}>
        <Text style={styles.stationLabel}>{label}</Text>
        <TextInput
          value={query}
          onChangeText={onQuery}
          autoFocus
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          onBlur={() => {
            if (!query.trim()) onCancel();
          }}
          placeholder={station?.name ?? t('Zoek een station', 'Search a station')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={`${label}: ${t('zoek een station', 'search a station')}`}
          style={[styles.stationName, styles.stationInput]}
        />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${station?.name ?? t('nog niet gekozen', 'not chosen yet')}`}
      accessibilityHint={t('Typ een ander station', 'Type another station')}
      onPress={onPress}
      style={({ pressed }) => [styles.stationLine, pressed && styles.rowPressed]}
    >
      <Text style={styles.stationLabel}>{label}</Text>
      <Text style={[styles.stationName, !station && styles.stationEmpty]} numberOfLines={1}>
        {station?.name ?? t('Waar naartoe?', 'Where to?')}
      </Text>
    </Pressable>
  );
}

/** Vandaag of een van de komende dagen. */
/** Wat er misliep, met een knop om het opnieuw te proberen. */
function RetryRow({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View style={styles.retryRow}>
      <Text style={styles.retryText}>{text}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Opnieuw proberen', 'Try again')}
        onPress={onRetry}
        hitSlop={6}
        style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
      >
        <RotateCw color={COLORS.onSelected} size={15} />
        <Text style={styles.retryButtonText}>{t('Opnieuw', 'Retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  rowPressed: { backgroundColor: COLORS.paper2 },
  note: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  whenBlock: { padding: SPACING.lg, gap: SPACING.md },
  hairlineFull: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  whenButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  whenText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  whenKind: { fontFamily: FONTS.regular, color: COLORS.body },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line, marginLeft: SPACING.lg },

  stations: { flexDirection: 'row', alignItems: 'center' },
  stationList: { flex: 1 },
  stationLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: 14 },
  stationLabel: { width: 44, flexShrink: 0, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted },
  // `minWidth`: een tekstveld in de browser wil anders niet smaller dan zo'n 150 punten.
  stationName: { flex: 1, minWidth: 0, fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  stationEmpty: { color: COLORS.muted },
  stationInput: { padding: 0, margin: 0 },
  results: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  result: { paddingHorizontal: SPACING.lg, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  pinnedText: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink },
  pinnedAction: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  pillHome: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  pillActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  pillText: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  pillTextHome: { fontFamily: FONTS.semibold, color: COLORS.onYellow },
  pillTextActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  swap: {
    width: 44,
    height: 44,
    marginRight: SPACING.md,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },

  colon: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.ink },
  sheetBody: { gap: SPACING.lg, paddingTop: SPACING.sm },
  segment: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.xs },
  sheetButtons: { flexDirection: 'row', gap: SPACING.sm },
  sheetButton: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: RADIUS.pill },
  sheetButtonQuiet: { backgroundColor: COLORS.wash },
  sheetButtonQuietText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  sheetButtonMain: { backgroundColor: COLORS.selected },
  sheetButtonMainText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.onSelected },

  status: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: 14, paddingVertical: SPACING.lg },
  retryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: 14,
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  retryText: { ...TYPE.small, flex: 1, color: COLORS.body },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  retryButtonText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onSelected },
  later: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  earlier: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line,
  },
  laterText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

});
