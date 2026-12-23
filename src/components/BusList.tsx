import { ArrowUpDown, ChevronRight, Footprints, LocateFixed, MapPinned, TrainFront } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide, AppPoint } from '../api/contract';
import { fetchBusRides } from '../api/endpoints';
import {
  currentTime,
  leaveFor,
  placeParam,
  setLeuvenPlace,
  shortPlace,
  stationParam,
  useBusPrefs,
  WALK_REACH,
  type BusPlace,
} from '../bus';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { brusselsMoment, isPendel, leuvenOf, leuvenPlaceName, useTrainPrefs } from '../trains';
import { BusPlaceSheet } from './BusPlaceSheet';
import { CARD_SHADOW } from './HomeSection';
import { BusRideSheet, LineBadge } from './BusRide';
import { hasInAppMap, openInMaps } from './StopMap';
import { RoundToggle } from './RoundToggle';
import { Button } from './ui';

/** Naar het station, of naar je kot: waar Bussen eerst staat. */
export type Towards = 'station' | 'kot';

/** Een kant van de rit: je kot, het station van Leuven, waar je nu bent, of een ander adres. */
type Side = { kind: 'kot' } | { kind: 'station' } | { kind: 'hier' } | { kind: 'adres'; place: BusPlace };
type Field = 'from' | 'to';

/** Zoveel bussen in een lijst. */
const BUSES_SHOWN = 15;

/**
 * Het tabblad Bussen van Treinen (december 2026): enkel de bus, zonder trein, met Van en
 * Naar zoals bij de treinen. Standaard van je kot naar het station (op de terugweg
 * omgekeerd), maar elke kant kan ook waar je nu bent of een ander adres zijn. Vanaf het
 * moment dat bovenaan gekozen is. De bussen komen van De Lijn via vtk.be (`/bus/ritten`),
 * zoals bij de treinkaart.
 */
export function BusList({
  defaultTowards,
  startMs,
  by = 'departure',
  tick,
  locale,
  when,
}: {
  /**
   * Wanneer, onderaan dezelfde kaart als Van en Naar; `extra` komt rechts op dezelfde lijn
   * (hier het speldje: vertrekken van waar je nu bent of van je kot).
   */
  when?: (extra: React.ReactNode) => React.ReactNode;
  /** Naar huis is naar het station, terug naar Leuven naar je kot. */
  defaultTowards: Towards;
  /** Vanaf wanneer (ms), of `null` voor nu. Met `by: 'arrival'` het uur waarop je er wil zijn. */
  startMs: number | null;
  /** Vertrek om, of Aankomst om (december 2026): dan de laatste bussen waarmee je op tijd bent. */
  by?: 'departure' | 'arrival';
  tick: number;
  locale: 'nl' | 'en';
}) {
  const prefs = useBusPrefs();
  const router = useTabRouter();
  const trainPrefs = useTrainPrefs();
  const station = leuvenOf(trainPrefs);
  // Wie pendelt, heeft geen kot maar een campus: dezelfde plek, een andere naam.
  const pendel = isPendel(trainPrefs);
  const kotName = leuvenPlaceName(trainPrefs);
  const kot = prefs.leave ?? prefs.arrive;
  const [ride, setRide] = useState<{ from: Side; to: Side }>(() =>
    defaultTowards === 'station' ? { from: { kind: 'kot' }, to: { kind: 'station' } } : { from: { kind: 'station' }, to: { kind: 'kot' } },
  );
  const [picking, setPicking] = useState<Field | 'kot' | null>(null);
  const usesHere = ride.from.kind === 'hier' || ride.to.kind === 'hier';
  const here = useHere(usesHere, tick);
  const date = startMs === null ? undefined : brusselsMoment(startMs).date;

  const param = (side: Side): string | null =>
    side.kind === 'station'
      ? stationParam(station)
      : side.kind === 'kot'
        ? kot && placeParam(kot)
        : side.kind === 'hier'
          ? here && placeParam(here)
          : placeParam(side.place);
  const same = ride.from.kind === ride.to.kind && (ride.from.kind !== 'adres' || param(ride.from) === param(ride.to));
  const van = same ? null : param(ride.from);
  const naar = same ? null : param(ride.to);
  const rides = useRides(van, naar, tick, date === brusselsMoment(currentTime()).date ? undefined : date);

  const label = (side: Side) =>
    side.kind === 'station'
      ? t(`Station ${station.name}`, `${station.name} station`)
      : side.kind === 'kot'
        ? kot
          ? `${kotName}, ${shortPlace(kot)}`
          : kotName
        : side.kind === 'hier'
          ? t('Waar je nu bent', 'Where you are now')
          : shortPlace(side.place);
  const setSide = (field: Field, side: Side) => {
    setRide((current) => ({ ...current, [field]: side }));
    setPicking(null);
  };

  const now = currentTime();
  // Aan het adres stap je nog: van het station naar je kot komt de wandeling na de bus.
  const doorArrives = (entry: AppBusRide) => Date.parse(entry.arrives) + (ride.from.kind === 'station' ? entry.walk * 60_000 : 0);
  const arriving = by === 'arrival' && startMs !== null;
  const sorted = (rides.rides ?? [])
    .filter((entry) => leaveFor(entry) >= (arriving ? now : Math.max(now, startMs ?? now)) - 60_000)
    .filter((entry) => !arriving || doorArrives(entry) <= startMs)
    .sort((a, b) => Date.parse(a.departs) - Date.parse(b.departs));
  // Aankomst om: de laatste bussen waarmee je er op tijd bent, zoals bij de treinen.
  const upcoming = arriving ? sorted.slice(-BUSES_SHOWN) : sorted.slice(0, BUSES_SHOWN);
  const at = (iso: string) => formatTime(iso, locale);

  // Een tik op een bus: de rit op de kaart, met de wandeling ervoor en erna (zoals bij De Lijn).
  const [mapRide, setMapRide] = useState<AppBusRide | null>(null);
  const pointOf = (side: Side): { name: string; at: AppPoint } | null => {
    if (side.kind === 'station') return null;
    const point = side.kind === 'kot' ? kot : side.kind === 'hier' ? here : side.place;
    return point ? { name: label(side), at: { lat: point.lat, lon: point.lon } } : null;
  };
  const openStop = (entry: AppBusRide) => {
    if (entry.ref || hasInAppMap()) setMapRide(entry);
    else if (entry.fromAt) openInMaps(entry.fromAt, entry.from);
  };
  const needsKot = !kot && (ride.from.kind === 'kot' || ride.to.kind === 'kot');

  // Het speldje naast het moment, zoals bij de treinen: de bus vertrekt van waar je nu bent,
  // of (uit) weer van je kot. Enkel als Van je kot of je locatie is.
  const fromHere = ride.from.kind === 'hier';
  const hereToggle =
    ride.from.kind === 'kot' || fromHere ? (
      <RoundToggle
        active={fromHere}
        label={t('Vanaf waar je nu bent', 'From where you are now')}
        hint={
          fromHere
            ? pendel
              ? t('Vertrek weer vanaf je campus', 'Leave from your campus again')
              : t('Vertrek weer vanaf je kot', 'Leave from your room again')
            : t('Vertrek vanaf je locatie', 'Leave from your location')
        }
        onPress={() => {
          if (fromHere) return setSide('from', { kind: 'kot' });
          void askHere().then((ok) => (ok ? setSide('from', { kind: 'hier' }) : alertHereDenied()));
        }}
      >
        <LocateFixed color={fromHere ? COLORS.onSelected : COLORS.muted} size={18} />
      </RoundToggle>
    ) : null;
  const field = picking === 'from' || picking === 'to' ? picking : null;
  const pickedSide = field ? ride[field] : null;

  return (
    <>
      <View style={styles.sidesCard}>
        <View style={styles.sides}>
          <View style={styles.flex}>
            <SideLine label={t('Van', 'From')} value={label(ride.from)} onPress={() => setPicking('from')} />
            <View style={styles.hairline} />
            <SideLine label={t('Naar', 'To')} value={label(ride.to)} onPress={() => setPicking('to')} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Van en naar omwisselen', 'Swap from and to')}
            onPress={() => setRide((current) => ({ from: current.to, to: current.from }))}
            hitSlop={6}
            style={({ pressed }) => [styles.swap, pressed && styles.pressed]}
          >
            <ArrowUpDown color={COLORS.strong} size={18} />
          </Pressable>
        </View>
        {when ? <View style={styles.hairlineFull} /> : null}
        {when ? <View style={styles.whenBlock}>{when(hereToggle)}</View> : null}
      </View>

      {/* Zoals "In mijn buurt" bij De Lijn: de haltes op een kaart, met wat er vertrekt. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/bushaltes')}
        style={({ pressed }) => [styles.nearby, pressed && styles.pressed]}
      >
        <MapPinned color={COLORS.strong} size={18} />
        <Text style={styles.nearbyText}>{t('Haltes in de buurt', 'Stops nearby')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>

      {needsKot ? (
        <View style={styles.card}>
          <Text style={styles.body}>
            {pendel
              ? t(
                  'Kies eerst waar je les hebt. Dat is ook de plek waar de treinkaart op Home naartoe gaat en van vertrekt.',
                  'Choose where you have class first. It is also where the train card on Home goes to and leaves from.',
                )
              : t(
                  'Kies eerst je kot. Dat is ook de plek waar de treinkaart op Home van vertrekt en naar teruggaat.',
                  'Choose your room first. It is also where the train card on Home leaves from and returns to.',
                )}
          </Text>
          <Button label={pendel ? t('Kies je campus', 'Choose your campus') : t('Kies je kot', 'Choose your room')} onPress={() => setPicking('kot')} />
        </View>
      ) : same ? (
        <Status text={t('Van en naar zijn dezelfde plek.', 'From and to are the same place.')} />
      ) : usesHere && !here ? (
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
              : arriving
                ? t('Geen bus meer waarmee je er dan bent.', 'No bus left that gets you there by then.')
                : t('Die dag geen bussen meer.', 'No more buses that day.')
          }
        />
      ) : (
        <View style={styles.card}>
          {upcoming.map((entry, index) => (
            <RideRow key={entry.id} ride={entry} first={index === 0} at={at} onOpen={() => openStop(entry)} />
          ))}
        </View>
      )}

      <Text style={styles.hint}>
        {t(
          'Elke halte tot twintig minuten stappen telt mee, met de wandeltijd erbij.',
          'Every stop up to twenty minutes on foot counts, walking time included.',
        )}
      </Text>

      {mapRide ? (
        <BusRideSheet ride={mapRide} from={pointOf(ride.from)} to={pointOf(ride.to)} locale={locale} onClose={() => setMapRide(null)} />
      ) : null}

      <BusPlaceSheet
        visible={picking !== null}
        title={picking === 'kot' ? kotName : field === 'from' ? t('Van', 'From') : t('Naar', 'To')}
        current={picking === 'kot' ? kot : pickedSide?.kind === 'adres' ? pickedSide.place : pickedSide?.kind === 'kot' ? kot : null}
        suggestions={picking !== 'kot' && kot ? [kot] : []}
        here={
          field
            ? {
                active: pickedSide?.kind === 'hier',
                onPick: () => {
                  void askHere().then((ok) => (ok ? setSide(field, { kind: 'hier' }) : (setPicking(null), alertHereDenied())));
                },
              }
            : undefined
        }
        footer={
          field ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSide(field, { kind: 'station' })}
              style={({ pressed }) => [styles.stationRow, pressed && styles.pressed]}
            >
              <TrainFront color={COLORS.strong} size={16} />
              <Text style={styles.stationText}>{t(`Station ${station.name}`, `${station.name} station`)}</Text>
            </Pressable>
          ) : undefined
        }
        onPick={(place: BusPlace | null) => {
          if (picking === 'kot') {
            if (place) setLeuvenPlace(place);
            setPicking(null);
            return;
          }
          if (!field || !place) return setPicking(null);
          setSide(field, kot && place.name === kot.name ? { kind: 'kot' } : { kind: 'adres', place });
        }}
        onClose={() => setPicking(null)}
      />
    </>
  );
}

/** Van of Naar, zoals bij de treinen: een tik opent het blad met je kot, je locatie, het station en adressen. */
function SideLine({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={t('Kies een andere plek', 'Choose another place')}
      onPress={onPress}
      style={({ pressed }) => [styles.sideLine, pressed && styles.pressed]}
    >
      <Text style={styles.sideLabel}>{label}</Text>
      <Text style={styles.sideValue} numberOfLines={1}>
        {value}
      </Text>
    </Pressable>
  );
}

/** Eén bus: lijn, vertrek en aankomst, de halte en hoever je stapt. */
function RideRow({ ride, first, at, onOpen }: { ride: AppBusRide; first: boolean; at: (iso: string) => string; onOpen: () => void }) {
  const late = Math.round((Date.parse(ride.departs) - Date.parse(ride.departsPlanned)) / 60_000);
  const walk = ride.walk > 0 ? t(`${ride.walk} min stappen`, `${ride.walk} min walk`) : null;
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.ride, !first && styles.rideLine, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityHint={t('Toont de halte op de kaart', 'Shows the stop on the map')}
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
          {[t(`richting ${ride.headsign}`, `towards ${ride.headsign}`), ride.realtime ? t('live', 'live') : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      {walk ? (
        <View style={styles.walk}>
          <Footprints color={COLORS.muted} size={14} />
          <Text style={styles.walkText}>{`${ride.walk}′`}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function Status({ text }: { text: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

type Rides = {
  rides: AppBusRide[] | null;
  failed: boolean;
  unavailable: boolean;
};

/** De bussen van `van` naar `naar`, opnieuw bij elke `tick`. */
function useRides(van: string | null, naar: string | null, tick: number, date?: string): Rides {
  const key = van && naar ? `${van}>${naar}@${date ?? ''}` : '';
  const [state, setState] = useState<Rides & { key: string }>({
    key: '',
    rides: null,
    failed: false,
    unavailable: false,
  });
  useEffect(() => {
    if (!van || !naar) return;
    let live = true;
    const at = `${van}>${naar}@${date ?? ''}`;
    fetchBusRides(van, naar, WALK_REACH, date).then(
      (body) =>
        live &&
        setState({
          key: at,
          rides: body.rides,
          failed: false,
          unavailable: body.unavailable,
        }),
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
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  nearby: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    minHeight: 52,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  nearbyText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  sidesCard: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  sides: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.sm,
  },
  hairlineFull: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line },
  whenBlock: { padding: SPACING.lg },
  sideLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56 },
  sideLabel: { ...TYPE.small, color: COLORS.muted, width: 44 },
  sideValue: { flex: 1, fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line, marginLeft: 44 + SPACING.md },
  swap: { width: 44, height: 44, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  stationRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  stationText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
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
  ride: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  rideLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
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
