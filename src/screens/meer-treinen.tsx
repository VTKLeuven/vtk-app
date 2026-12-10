import { ChevronDown, ChevronUp, Footprints, MapPin } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import type { AppBusRide } from '../api/contract';
import { fetchBusRides } from '../api/endpoints';
import {
  busLegs,
  currentTime,
  leaveFor,
  pinTrip,
  placeParam,
  planTrip,
  setLeuvenPlace,
  shortPlace,
  stationParam,
  useBusAlarm,
  useBusChoices,
  useBusPrefs,
  useBusRides,
  useStationWithCoords,
  WALK_REACH,
  type BusPlace,
} from '../bus';
import { BusPlaceSheet } from '../components/BusPlaceSheet';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { JourneySheet, LineBadge } from '../components/JourneySheet';
import { TrainHeader, TrainRow, useMinuteTick } from '../components/TrainCard';
import { YellowHead } from '../components/YellowHead';
import { Segments } from '../components/studies/blokArt';
import { Button, Empty } from '../components/ui';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { addDays, weekdayOf } from '../planning/grid';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  activeOnce,
  brusselsMoment,
  brusselsMs,
  currentTrip,
  currentWeekend,
  DAY_NAMES,
  fetchTrainsBefore,
  fetchTrainsFrom,
  LEUVEN,
  stationForWeek,
  useTrainPrefs,
  type Train,
  type Trip,
} from '../trains';

type Tab = 'treinen' | 'bussen';
/** Naar het station, of naar je kot. */
type Towards = 'station' | 'kot';
/** Van je plek (je kot of het station, naargelang de richting), of van waar je nu bent. */
type From = 'vast' | 'hier';
/** Vanaf wanneer: een dag (0 is vandaag) en een uur, of `null` voor nu. */
type When = { day: number; hour: number | null };

/** Zoveel treinen staan er eerst; vroeger en later voegen er telkens zoveel bij. */
const TRAINS_FIRST = 10;
const TRAINS_STEP = 6;
/** Zoveel bussen in een lijst. */
const BUSES_SHOWN = 15;
/** Zoveel dagen vooruit plannen. */
const DAYS = 7;
const FIRST_HOUR = 5;
const LAST_HOUR = 23;

/**
 * "Meer treinen" onder de treinkaart op Home (december 2026). Treinen: je rit naar huis
 * of terug naar Leuven, vanaf elk uur van de komende week, tien tegelijk, met vroegere en
 * latere erbij, en de bus deur tot deur zoals op de kaart. Zo kijk je 's ochtends al
 * welke trein je 's avonds neemt, en zet je hem in je agenda (in het reisblad). Bussen:
 * enkel de bus, naar het station van Leuven of naar je kot, van je plek of van waar je
 * nu bent. Alles van De Lijn en iRail via vtk.be, zoals de kaart zelf.
 */
export default function MeerTreinenScreen() {
  const { locale } = useApp();
  const tick = useMinuteTick();
  const prefs = useTrainPrefs();
  const live = currentTrip(prefs);
  const [tab, setTab] = useState<Tab>('treinen');
  const [when, setWhen] = useState<When>({ day: 0, hour: null });
  const [towards, setTowards] = useState<Towards>(live?.direction === 'back' ? 'kot' : 'station');

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Treinen en bussen', 'Trains and buses')}
          back
          tabs={{
            value: tab,
            onChange: setTab,
            options: [
              { value: 'treinen', label: t('Treinen', 'Trains') },
              { value: 'bussen', label: t('Bussen', 'Buses') },
            ],
          }}
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      <WhenPicker when={when} onChange={setWhen} />
      {tab === 'treinen' ? (
        <TrainPlanner when={when} tick={tick} locale={locale} />
      ) : (
        <BusList towards={towards} onTowards={setTowards} when={when} tick={tick} locale={locale} />
      )}
    </HeadScroll>
  );
}

/** De dag (`YYYY-MM-DD` in Brussel) van `day` dagen na vandaag. */
const dayKey = (day: number) => addDays(brusselsMoment(Date.now()).date, day);

/** Vanaf welk moment (ms): nu, of het begin van het gekozen uur. */
function startOf(when: When, now: number): number {
  if (when.hour === null) return now;
  return brusselsMs(dayKey(when.day), when.hour * 60);
}

/**
 * Twee stroken: de dagen van de komende week, en de uren van die dag ("Nu" enkel
 * vandaag). Een uur dat vandaag al voorbij is, staat er niet.
 */
function WhenPicker({ when, onChange }: { when: When; onChange: (next: When) => void }) {
  const nowHour = Math.floor(brusselsMoment(currentTime()).minutes / 60);
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, index) => FIRST_HOUR + index).filter(
    (hour) => when.day > 0 || hour > nowHour,
  );
  const hourScroll = useRef<ScrollViewInstance>(null);
  // Een andere dag begint vooraan in de strook.
  useEffect(() => {
    hourScroll.current?.scrollTo({ x: 0, animated: false });
  }, [when.day]);
  const dayLabel = (day: number) => {
    if (day === 0) return t('Vandaag', 'Today');
    if (day === 1) return t('Morgen', 'Tomorrow');
    const key = dayKey(day);
    return `${DAY_NAMES[weekdayOf(key)]} ${Number(key.slice(8))}`;
  };
  return (
    <View style={styles.when}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {Array.from({ length: DAYS }, (_, day) => (
          <Chip
            key={day}
            label={dayLabel(day)}
            on={when.day === day}
            onPress={() => onChange({ day, hour: day === 0 ? when.hour !== null && when.hour <= nowHour ? null : when.hour : (when.hour ?? 17) })}
          />
        ))}
      </ScrollView>
      <ScrollView ref={hourScroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {when.day === 0 ? <Chip label={t('Nu', 'Now')} on={when.hour === null} onPress={() => onChange({ ...when, hour: null })} /> : null}
        {hours.map((hour) => (
          <Chip
            key={hour}
            label={`${String(hour).padStart(2, '0')}:00`}
            on={when.hour === hour}
            onPress={() => onChange({ ...when, hour })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

type TrainList = { key: string; trains: Train[] | null; failed: boolean };

/**
 * Je rit vanaf het gekozen moment. Naar huis of terug naar Leuven kies je zelf, ook
 * buiten je vensters; het station is dat van het weekend waar het om gaat.
 */
function TrainPlanner({ when, tick, locale }: { when: When; tick: number; locale: 'nl' | 'en' }) {
  const router = useTabRouter();
  const prefs = useTrainPrefs();
  const busPrefs = useBusPrefs();
  const choices = useBusChoices();
  const alarm = useBusAlarm();
  const live = currentTrip(prefs);
  const [direction, setDirection] = useState<'out' | 'back'>(live?.direction ?? 'out');
  const home = (live && live.home) ?? activeOnce(prefs)?.station ?? stationForWeek(prefs, currentWeekend(prefs)) ?? prefs.home;
  const homeStation = useStationWithCoords(home);
  const trip = useMemo<Trip | null>(
    () => (home ? { direction, home, once: false, from: direction === 'out' ? LEUVEN : home, to: direction === 'out' ? home : LEUVEN } : null),
    [home, direction],
  );

  // Het begin van de lijst, en hoeveel treinen. "Nu" ligt vast op het moment dat je het koos.
  const [nowAnchor] = useState(() => Date.now());
  const chosenStart = when.hour === null ? nowAnchor : startOf(when, nowAnchor);
  const [range, setRange] = useState({ start: chosenStart, count: TRAINS_FIRST, base: chosenStart });
  if (range.base !== chosenStart) setRange({ start: chosenStart, count: TRAINS_FIRST, base: chosenStart });
  const [list, setList] = useState<TrainList>({ key: '', trains: null, failed: false });
  const [busy, setBusy] = useState<'before' | 'after' | null>(null);
  const [journeyKey, setJourneyKey] = useState<string | null>(null);

  // Een andere rit of een ander uur toont niet de treinen van ervoor; meer of vroeger wel.
  const listBase = trip ? `${trip.from.id}>${trip.to.id}#${range.base}@` : '';
  const listKey = `${listBase}${range.start}:${range.count}`;
  const fromStation = trip?.from;
  const toStation = trip?.to;
  useEffect(() => {
    if (!fromStation || !toStation) return;
    let alive = true;
    const at = `${fromStation.id}>${toStation.id}#${range.base}@${range.start}:${range.count}`;
    fetchTrainsFrom(fromStation, toStation, range.start, range.count).then(
      (trains) => {
        if (!alive) return;
        setList({ key: at, trains, failed: false });
        setBusy(null);
      },
      () => {
        if (!alive) return;
        setList((current) => ({ ...current, key: at, failed: true }));
        setBusy(null);
      },
    );
    return () => {
      alive = false;
    };
    // `tick` vernieuwt elke minuut de vertragingen, zonder de lijst te verschuiven.
  }, [fromStation, toStation, range.base, range.start, range.count, tick]);

  // De bus erbij, voor de dag van de eerste trein.
  const shownTrains = listBase && list.key.startsWith(listBase) ? list.trains : null;
  const date = shownTrains?.[0] ? brusselsMoment(shownTrains[0].departs).date : dayKey(when.day);
  const here = useHere(busPrefs.fromHere && direction === 'out' && when.day === 0 && when.hour === null, tick);
  const legs = trip ? busLegs(trip, busPrefs, homeStation ?? trip.home, here) : { first: null, last: null };
  const first = useBusRides(legs.first?.skip ? null : legs.first, tick, date);
  const last = useBusRides(legs.last?.skip ? null : legs.last, tick, date);
  const firstSpec = legs.first?.skip ? legs.first : legs.first && !first.unavailable && first.rides ? legs.first : null;
  const lastSpec = legs.last?.skip ? legs.last : legs.last && !last.unavailable && last.rides ? legs.last : null;
  const now = currentTime();
  const plans = (shownTrains ?? []).map((train) =>
    planTrip(train, { spec: firstSpec, rides: first.rides }, { spec: lastSpec, rides: last.rides }, busPrefs, choices, now),
  );
  const busLoading =
    (legs.first && !legs.first.skip && first.rides === null && !first.failed && !first.unavailable) ||
    (legs.last && !legs.last.skip && last.rides === null && !last.failed && !last.unavailable);
  const firstReachable = plans.find((plan) => plan.reachable) ?? null;
  const journey = plans.find((plan) => plan.train.key === journeyKey) ?? null;

  if (!trip) {
    return (
      <Empty
        flush
        title={t('Nog geen station thuis', 'No home station yet')}
        hint={t('Kies eerst waar thuis is; dan staan hier je treinen.', 'First choose where home is; then your trains show up here.')}
        action={{ label: t('Instellingen', 'Settings'), onPress: () => router.push('/naar-huis') }}
      />
    );
  }

  const earlier = () => {
    if (!shownTrains?.[0] || busy) return;
    setBusy('before');
    fetchTrainsBefore(trip.from, trip.to, shownTrains[0].departs, TRAINS_STEP).then(
      (before) => {
        if (before.length === 0) return setBusy(null);
        setRange((current) => ({ ...current, start: before[0].departs, count: current.count + before.length }));
      },
      () => setBusy(null),
    );
  };
  const later = () => {
    if (busy) return;
    setBusy('after');
    setRange((current) => ({ ...current, count: current.count + TRAINS_STEP }));
  };
  const title = direction === 'out' ? t('Naar huis', 'Going home') : t('Terug naar Leuven', 'Back to Leuven');
  const loading = list.key !== listKey && !list.failed;

  return (
    <>
      <Segments
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'out', label: t(`Naar ${trip.home.name}`, `To ${trip.home.name}`) },
          { value: 'back', label: t('Naar Leuven', 'To Leuven') },
        ]}
      />
      <View style={styles.trainCard}>
        <MoreButton
          label={t('Vroegere treinen', 'Earlier trains')}
          up
          busy={busy === 'before'}
          onPress={earlier}
          disabled={!shownTrains || shownTrains.length === 0}
        />
        <TrainHeader />
        {shownTrains === null ? (
          <Text style={styles.status}>
            {list.failed && list.key.startsWith(listBase) ? t('De treinen konden niet geladen worden.', 'Could not load the trains.') : t('Treinen ophalen', 'Loading trains')}
          </Text>
        ) : shownTrains.length === 0 ? (
          <Text style={styles.status}>{t('Geen treinen vanaf dan.', 'No trains from then.')}</Text>
        ) : (
          plans.map((plan) => (
            <TrainRow
              key={plan.train.key}
              train={plan.train}
              first={plan === firstReachable}
              direction={trip.direction}
              locale={locale}
              door={
                plan.first?.chosen || plan.last?.chosen
                  ? { leaveAt: plan.leaveAt, endAt: plan.endAt, line: plan.first?.chosen?.line ?? plan.last?.chosen?.line ?? null }
                  : null
              }
              onOpen={() => setJourneyKey(plan.train.key)}
            />
          ))
        )}
        {loading && shownTrains ? <Text style={styles.status}>{t('Bijwerken', 'Updating')}</Text> : null}
        {busLoading && shownTrains && shownTrains.length > 0 ? <Text style={styles.status}>{t('Bussen ophalen', 'Loading buses')}</Text> : null}
        <MoreButton
          label={t('Latere treinen', 'Later trains')}
          busy={busy === 'after'}
          onPress={later}
          disabled={!shownTrains || shownTrains.length === 0}
        />
      </View>
      <Text style={styles.hint}>
        {t(
          'Tik op een trein voor de hele reis, een melding, of om hem in je agenda te zetten.',
          'Tap a train for the full journey, a reminder, or to add it to your calendar.',
        )}
      </Text>

      {journey ? (
        <JourneySheet
          train={journey.train}
          plan={journey}
          trip={trip}
          locale={locale}
          now={now}
          alarmActive={alarm?.key === journey.train.key}
          onPin={() => {
            pinTrip(journey, trip, title);
            setJourneyKey(null);
          }}
          onClose={() => setJourneyKey(null)}
        />
      ) : null}
    </>
  );
}

function MoreButton({ label, up = false, busy, disabled, onPress }: { label: string; up?: boolean; busy: boolean; disabled: boolean; onPress: () => void }) {
  const Icon = up ? ChevronUp : ChevronDown;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.moreRow, up ? styles.moreRowTop : styles.moreRowBottom, pressed && styles.pressed]}
    >
      <Icon color={disabled ? COLORS.muted : COLORS.strong} size={16} />
      <Text style={[styles.moreText, disabled && styles.moreTextOff]}>{busy ? t('Ophalen', 'Loading') : label}</Text>
    </Pressable>
  );
}

/** De bussen naar het station of naar je kot, zonder trein. */
function BusList({
  towards,
  onTowards,
  when,
  tick,
  locale,
}: {
  towards: Towards;
  onTowards: (next: Towards) => void;
  when: When;
  tick: number;
  locale: 'nl' | 'en';
}) {
  const prefs = useBusPrefs();
  const kot = prefs.leave ?? prefs.arrive;
  const [from, setFrom] = useState<From>('vast');
  const [picking, setPicking] = useState(false);
  // Van hier kan enkel nu: waar je straks bent, weet de app niet.
  const here = useHere(from === 'hier', tick);
  const date = dayKey(when.day);

  const station = stationParam(LEUVEN);
  // Naar het station: van je kot of van hier. Naar je kot: van het station of van hier.
  const start = from === 'hier' ? here : towards === 'station' ? kot : null;
  const van = start ? placeParam(start) : towards === 'kot' && from === 'vast' ? station : null;
  const naar = towards === 'station' ? station : kot ? placeParam(kot) : null;
  const rides = useRides(van, naar, tick, when.day === 0 ? undefined : date);

  const chooseFrom = (next: From) => {
    if (next === 'vast') return setFrom('vast');
    void askHere().then((ok) => (ok ? setFrom('hier') : alertHereDenied()));
  };

  const now = currentTime();
  const from_ = startOf(when, now);
  const upcoming = (rides.rides ?? [])
    .filter((ride) => leaveFor(ride) >= Math.max(now, from_) - 60_000)
    .sort((a, b) => Date.parse(a.departs) - Date.parse(b.departs))
    .slice(0, BUSES_SHOWN);
  const at = (iso: string) => formatTime(iso, locale);

  const needsKot = !kot && (towards === 'kot' || from === 'vast');

  return (
    <>
      <Segments
        value={towards}
        onChange={onTowards}
        options={[
          { value: 'station', label: t('Naar het station', 'To the station') },
          { value: 'kot', label: t('Naar je kot', 'To your room') },
        ]}
      />
      <Segments
        value={from}
        onChange={chooseFrom}
        options={[
          { value: 'vast', label: towards === 'station' ? t('Van je kot', 'From your room') : t('Van het station', 'From the station') },
          { value: 'hier', label: t('Van waar je bent', 'From where you are') },
        ]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={kot ? t(`Je kot: ${kot.name}. Wijzigen`, `Your room: ${kot.name}. Change`) : t('Kies je kot', 'Choose your room')}
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.place, pressed && styles.pressed]}
      >
        <MapPin color={COLORS.strong} size={16} />
        <Text style={styles.placeText} numberOfLines={1}>
          {kot ? t(`Je kot: ${shortPlace(kot)}`, `Your room: ${shortPlace(kot)}`) : t('Nog geen kot gekozen', 'No room chosen yet')}
        </Text>
        <Text style={styles.placeLink}>{kot ? t('Wijzigen', 'Change') : t('Kiezen', 'Choose')}</Text>
      </Pressable>

      {needsKot ? (
        <View style={styles.card}>
          <Text style={styles.body}>
            {t(
              'Kies eerst je kot. Dat is ook de plek waar de treinkaart op Home van vertrekt en naar teruggaat.',
              'Choose your room first. It is also where the train card on Home leaves from and returns to.',
            )}
          </Text>
          <Button label={t('Kies je kot', 'Choose your room')} onPress={() => setPicking(true)} />
        </View>
      ) : from === 'hier' && !here ? (
        <Status
          text={t(
            'Je locatie zoeken. Ben je verder dan 12 km van Leuven, dan lukt dit niet.',
            'Finding your location. This does not work more than 12 km from Leuven.',
          )}
        />
      ) : rides.unavailable ? (
        <Status text={t('De bussen van De Lijn zijn nu niet te lezen.', 'The De Lijn buses cannot be read right now.')} />
      ) : rides.rides === null ? (
        rides.failed ? (
          <Status text={t('De bussen konden niet geladen worden.', 'Could not load the buses.')} />
        ) : (
          <Status text={t('Bussen ophalen', 'Loading buses')} />
        )
      ) : upcoming.length === 0 ? (
        <Status
          text={
            rides.rides.length === 0
              ? t('Geen bus tussen die twee: je stapt beter.', 'No bus between those two: better to walk.')
              : t('Vandaag geen bussen meer.', 'No more buses today.')
          }
        />
      ) : (
        <View style={styles.card}>
          {upcoming.map((ride, index) => (
            <RideRow key={ride.id} ride={ride} first={index === 0} at={at} />
          ))}
        </View>
      )}

      <Text style={styles.hint}>
        {from === 'hier'
          ? t('Van waar je nu bent: elke halte tot twintig minuten stappen telt mee.', 'From where you are now: every stop up to twenty minutes on foot counts.')
          : t(
              'Elke halte tot twintig minuten stappen van je kot telt mee, met de wandeltijd erbij.',
              'Every stop up to twenty minutes on foot from your room counts, walking time included.',
            )}
      </Text>

      <BusPlaceSheet
        visible={picking}
        title={t('Je kot', 'Your room')}
        current={kot}
        onPick={(place: BusPlace | null) => {
          if (place) setLeuvenPlace(place);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** Eén bus: lijn, vertrek en aankomst, de halte en hoever je stapt. */
function RideRow({ ride, first, at }: { ride: AppBusRide; first: boolean; at: (iso: string) => string }) {
  const late = Math.round((Date.parse(ride.departs) - Date.parse(ride.departsPlanned)) / 60_000);
  const walk = ride.walk > 0 ? t(`${ride.walk} min stappen`, `${ride.walk} min walk`) : null;
  return (
    <View
      style={[styles.ride, !first && styles.rideLine]}
      accessible
      accessibilityLabel={[
        t(`Bus ${ride.line} richting ${ride.headsign}`, `Bus ${ride.line} towards ${ride.headsign}`),
        t(`vertrekt om ${at(ride.departs)} aan ${ride.from}`, `leaves at ${at(ride.departs)} from ${ride.from}`),
        t(`komt aan om ${at(ride.arrives)} aan ${ride.to}`, `arrives at ${at(ride.arrives)} at ${ride.to}`),
        walk,
        late > 0 ? t(`${late} minuten later`, `${late} minutes late`) : null,
        ride.cancelled ? t('afgeschaft', 'cancelled') : null,
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <LineBadge ride={ride} />
      <View style={styles.rideBody}>
        <Text style={[styles.rideTime, ride.cancelled && styles.struck]} numberOfLines={1}>
          {at(ride.departs)}
          <Text style={styles.arrow}>{' → '}</Text>
          {at(ride.arrives)}
          {late > 0 && !ride.cancelled ? <Text style={styles.late}>{`  +${late}`}</Text> : null}
        </Text>
        <Text style={styles.rideWhere} numberOfLines={1}>
          {ride.cancelled ? t('Afgeschaft', 'Cancelled') : ride.from}
        </Text>
        <Text style={styles.rideHint} numberOfLines={1}>
          {[t(`richting ${ride.headsign}`, `towards ${ride.headsign}`), ride.realtime ? t('live', 'live') : null].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {walk ? (
        <View style={styles.walk}>
          <Footprints color={COLORS.muted} size={14} />
          <Text style={styles.walkText}>{`${ride.walk}′`}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Status({ text }: { text: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

type Rides = { rides: AppBusRide[] | null; failed: boolean; unavailable: boolean };

/** De bussen van `van` naar `naar`, opnieuw bij elke `tick`. */
function useRides(van: string | null, naar: string | null, tick: number, date?: string): Rides {
  const key = van && naar ? `${van}>${naar}@${date ?? ''}` : '';
  const [state, setState] = useState<Rides & { key: string }>({ key: '', rides: null, failed: false, unavailable: false });
  useEffect(() => {
    if (!van || !naar) return;
    let live = true;
    const at = `${van}>${naar}@${date ?? ''}`;
    fetchBusRides(van, naar, WALK_REACH, date).then(
      (body) => live && setState({ key: at, rides: body.rides, failed: false, unavailable: body.unavailable }),
      () => live && setState((s) => ({ ...s, key: at, failed: true })),
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw.
  }, [van, naar, tick, date]);
  return state.key === key ? state : { rides: null, failed: false, unavailable: false };
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  when: { gap: SPACING.sm, marginHorizontal: -SPACING.lg },
  strip: { gap: SPACING.xs, paddingHorizontal: SPACING.lg },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', ...CARD_SHADOW },
  chipOn: { backgroundColor: COLORS.selected },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  chipTextOn: { color: COLORS.onSelected },
  trainCard: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  status: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: 14, paddingVertical: SPACING.md },
  moreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 46 },
  moreRowTop: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.line },
  moreRowBottom: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  moreTextOff: { color: COLORS.muted },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.md, gap: SPACING.sm, ...CARD_SHADOW },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  placeText: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  placeLink: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  ride: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  rideLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rideBody: { flex: 1, gap: 1 },
  rideTime: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.ink },
  arrow: { color: COLORS.muted },
  late: { fontSize: 14, color: COLORS.dangerInk },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  rideWhere: { ...TYPE.body, color: COLORS.ink },
  rideHint: { ...TYPE.small, color: COLORS.muted },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  walkText: { ...TYPE.small, color: COLORS.muted },
});
