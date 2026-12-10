import { ChevronDown, ChevronUp, Footprints, MapPin, Navigation } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusLineColor, AppBusRide, AppBusRideDetail, AppPoint, AppWalkRoute } from '../api/contract';
import { fetchBusRideDetail, fetchWalkRoute } from '../api/endpoints';
import { formatTime } from '../format';
import { t } from '../i18n';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { loadMaps, openInMaps } from './StopMap';

type Locale = 'nl' | 'en';
type Place = { name: string; at: AppPoint };

/** Het lijnnummer zoals op de bus en aan de halte: lijn 2 geel met zwart. */
export function LineBadge({ ride, small = false }: { ride: { line: string; color?: AppBusLineColor | null }; small?: boolean }) {
  const color = ride.color;
  const background = color?.background ?? COLORS.strong;
  const border = color && color.border !== color.background ? color.border : null;
  return (
    <View
      style={[styles.badge, small && styles.badgeSmall, { backgroundColor: background }, border ? { borderColor: border, borderWidth: 1.5 } : null]}
      accessibilityLabel={t(`Bus ${ride.line}`, `Bus ${ride.line}`)}
    >
      <Text style={[styles.badgeText, small && styles.badgeTextSmall, { color: color?.text ?? COLORS.surface }]}>{ride.line}</Text>
    </View>
  );
}

/** Eén keer ophalen zolang het blad open is; `undefined` tot er een antwoord is. */
function useOnce<T>(key: string | null, load: () => Promise<T>): { data: T | null | undefined; failed: boolean } {
  const [state, setState] = useState<{ key: string | null; data: T | null | undefined; failed: boolean }>({ key: null, data: undefined, failed: false });
  const loader = useRef(load);
  useLayoutEffect(() => {
    loader.current = load;
  });
  useEffect(() => {
    if (!key) return;
    let live = true;
    loader
      .current()
      .then((data) => live && setState({ key, data, failed: false }))
      .catch(() => live && setState({ key, data: null, failed: true }));
    return () => {
      live = false;
    };
  }, [key]);
  return state.key === key ? state : { data: undefined, failed: false };
}

const clock = (iso: string, locale: Locale) => formatTime(iso, locale);
const lateOf = (expected: string, planned: string) => Math.round((Date.parse(expected) - Date.parse(planned)) / 60_000);
const metersText = (meters: number) => (meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', t(',', '.'))} km` : `${Math.round(meters / 10) * 10} m`);

/**
 * Een busrit zoals in de app van De Lijn (10 december 2026): bovenaan de kaart met de
 * wandeling naar de halte (stippellijn), de weg van de bus in de kleur van zijn lijn met
 * elke halte, en de wandeling erna; daaronder de rit als tijdlijn, met de haltes
 * ertussen om open te klappen. In een build zonder kaart enkel de tijdlijn en een knop
 * naar de kaart-app. De haltes en de weg komen van `/bus/rit`, de wandeling van
 * `/bus/wandeling` (langs de straat, met drie minuten marge).
 */
export function BusRideSheet({
  ride,
  from = null,
  to = null,
  locale,
  onClose,
}: {
  ride: Pick<AppBusRide, 'line' | 'color' | 'headsign' | 'from' | 'to' | 'departs' | 'departsPlanned' | 'arrives' | 'arrivesPlanned' | 'realtime' | 'cancelled' | 'walk' | 'fromAt' | 'toAt' | 'ref'>;
  /** Van waar je naar de halte stapt (je kot, waar je bent); zonder: je staat al aan de halte. */
  from?: Place | null;
  /** Waar je na de bus naartoe stapt (thuis); zonder: je bent er bij de uitstap. */
  to?: Place | null;
  locale: Locale;
  onClose: () => void;
}) {
  const ref = ride.ref ?? null;
  const detail = useOnce<AppBusRideDetail>(ref, () => fetchBusRideDetail(ref!));
  const board = ride.fromAt ?? null;
  const alight = ride.toAt ?? null;
  const walkIn = useOnce<AppWalkRoute | null>(from && board ? `${from.at.lat},${from.at.lon}>${board.lat},${board.lon}` : null, async () =>
    (await fetchWalkRoute(from!.at, board!)).route,
  );
  const walkOut = useOnce<AppWalkRoute | null>(to && alight ? `${alight.lat},${alight.lon}>${to.at.lat},${to.at.lon}` : null, async () =>
    (await fetchWalkRoute(alight!, to!.at)).route,
  );
  const [open, setOpen] = useState(false);

  const stops = detail.data?.stops ?? [];
  const first = stops[0];
  const last = stops[stops.length - 1];
  const middle = stops.slice(1, -1);
  const departs = first?.expected ?? ride.departs;
  const arrives = last?.expected ?? ride.arrives;
  const late = lateOf(ride.departs, ride.departsPlanned);
  const inMinutes = walkIn.data?.minutes ?? (from ? ride.walk : 0);
  const outMinutes = walkOut.data?.minutes ?? 0;
  const leave = new Date(Date.parse(departs) - inMinutes * 60_000).toISOString();
  const home = new Date(Date.parse(arrives) + outMinutes * 60_000).toISOString();
  const color = ride.color?.background ?? COLORS.strong;

  return (
    <Sheet visible title={t(`Bus ${ride.line} naar ${ride.headsign}`, `Bus ${ride.line} to ${ride.headsign}`)} onClose={onClose}>
      <RideMap
        detail={detail.data ?? null}
        board={board}
        alight={alight}
        from={from}
        to={to}
        walkIn={walkIn.data ?? null}
        walkOut={walkOut.data ?? null}
        color={color}
        boardName={ride.from}
      />

      <View style={styles.list}>
        {from ? (
          <>
            <Step icon={<MapPin color={COLORS.strong} size={18} />} title={from.name} time={clock(leave, locale)} />
            <WalkStep route={walkIn.data ?? null} minutes={inMinutes} loading={walkIn.data === undefined && !walkIn.failed} />
          </>
        ) : null}

        <View style={styles.busCard}>
          <View style={[styles.busRail, { backgroundColor: color }]} />
          <View style={styles.busBody}>
            <View style={styles.busHead}>
              <LineBadge ride={ride} />
              <Text style={styles.headsign} numberOfLines={2}>
                {ride.headsign}
              </Text>
            </View>
            <StopRow name={first?.name ?? ride.from} time={clock(departs, locale)} late={first ? lateOf(first.expected, first.planned) : late} live={ride.realtime} strong />
            {middle.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen((value) => !value)}
                style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
              >
                <Text style={styles.toggleText}>
                  {middle.length === 1 ? t('1 halte', '1 stop') : t(`${middle.length} haltes`, `${middle.length} stops`)}
                </Text>
                {open ? <ChevronUp color={COLORS.strong} size={16} /> : <ChevronDown color={COLORS.strong} size={16} />}
              </Pressable>
            ) : detail.data === undefined && ref ? (
              <Text style={styles.small}>{t('Haltes ophalen', 'Loading stops')}</Text>
            ) : null}
            {open
              ? middle.map((stop) => (
                  <View key={`${stop.key}:${stop.planned}`} style={styles.midRow}>
                    <View style={[styles.midDot, { borderColor: color }]} />
                    <Text style={styles.midName} numberOfLines={1}>
                      {stop.name}
                    </Text>
                    <Text style={styles.midTime}>{clock(stop.expected, locale)}</Text>
                  </View>
                ))
              : null}
            <StopRow
              name={last?.name ?? ride.to}
              time={clock(arrives, locale)}
              late={last ? lateOf(last.expected, last.planned) : lateOf(ride.arrives, ride.arrivesPlanned)}
              live={ride.realtime}
              strong
            />
            {ride.cancelled ? <Text style={styles.cancelled}>{t('Deze bus rijdt niet.', 'This bus is cancelled.')}</Text> : null}
          </View>
        </View>

        {to ? (
          <>
            <WalkStep route={walkOut.data ?? null} minutes={outMinutes} loading={walkOut.data === undefined && !walkOut.failed} />
            <Step icon={<MapPin color={COLORS.strong} size={18} />} title={to.name} time={clock(home, locale)} />
          </>
        ) : null}
      </View>

      {board ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Opent de kaart-app met de weg te voet naar de halte', 'Opens the maps app with walking directions to the stop')}
          onPress={() => openInMaps(board, ride.from)}
          style={({ pressed }) => [styles.route, pressed && styles.pressed]}
        >
          <Navigation color={COLORS.onSelected} size={16} />
          <Text style={styles.routeText}>{t('Wandelroute in Kaarten', 'Walking directions in Maps')}</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

function Step({ icon, title, time }: { icon: React.ReactNode; title: string; time: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepIcon}>{icon}</View>
      <Text style={styles.stepTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.stepTime}>{time}</Text>
    </View>
  );
}

function WalkStep({ route, minutes, loading }: { route: AppWalkRoute | null; minutes: number; loading: boolean }) {
  const text = route
    ? t(`${metersText(route.meters)} stappen, ${minutes} min`, `${metersText(route.meters)} walk, ${minutes} min`)
    : loading
      ? t('Wandeling berekenen', 'Working out the walk')
      : t(`${minutes} min stappen`, `${minutes} min walk`);
  return (
    <View style={styles.walk}>
      <Footprints color={COLORS.muted} size={16} />
      <Text style={styles.walkText}>{text}</Text>
    </View>
  );
}

function StopRow({ name, time, late, live, strong }: { name: string; time: string; late: number; live: boolean; strong?: boolean }) {
  return (
    <View style={styles.stopRow}>
      <Text style={[styles.stopName, strong && styles.stopNameStrong]} numberOfLines={2}>
        {name}
      </Text>
      <View style={styles.stopTimes}>
        <Text style={styles.stopTime}>{time}</Text>
        {live ? (
          <Text style={late > 0 ? styles.late : styles.onTime}>{late > 0 ? t(`+${late} min`, `+${late} min`) : t('op tijd', 'on time')}</Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * De kaart van een rit: de wandeling als stippellijn, de bus als lijn in de kleur van zijn
 * lijn met een bolletje per halte. Past zich aan alles wat erop staat aan.
 */
function RideMap({
  detail,
  board,
  alight,
  from,
  to,
  walkIn,
  walkOut,
  color,
  boardName,
}: {
  detail: AppBusRideDetail | null;
  board: AppPoint | null;
  alight: AppPoint | null;
  from: Place | null;
  to: Place | null;
  walkIn: AppWalkRoute | null;
  walkOut: AppWalkRoute | null;
  color: string;
  boardName: string;
}) {
  const maps = loadMaps();
  const map = useRef<{ fitToCoordinates: (points: { latitude: number; longitude: number }[], options: object) => void } | null>(null);
  const points: AppPoint[] = [
    ...(from ? [from.at] : []),
    ...(board ? [board] : []),
    ...(detail?.path ?? []),
    ...(alight ? [alight] : []),
    ...(to ? [to.at] : []),
  ];
  const fitKey = `${points.length}:${detail ? 1 : 0}:${walkIn ? 1 : 0}:${walkOut ? 1 : 0}`;
  useEffect(() => {
    if (points.length < 2) return;
    const coords = points.map((point) => ({ latitude: point.lat, longitude: point.lon }));
    const id = setTimeout(() => map.current?.fitToCoordinates(coords, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: true }), 150);
    return () => clearTimeout(id);
    // `points` volgt uit `fitKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);
  if (!maps || points.length === 0) return null;
  const { default: MapView, Marker, Polyline } = maps;
  const center = board ?? points[0];
  const coord = (point: AppPoint) => ({ latitude: point.lat, longitude: point.lon });
  const stops = detail?.stops ?? [];

  return (
    <View style={styles.map}>
      <MapView
        ref={(instance) => {
          map.current = instance as typeof map.current;
        }}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: center.lat, longitude: center.lon, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        showsUserLocation
        showsPointsOfInterests={false}
        userInterfaceStyle={IS_DARK ? 'dark' : 'light'}
        accessibilityLabel={t(`Kaart met de rit vanaf ${boardName}`, `Map of the ride from ${boardName}`)}
      >
        {detail && detail.path.length > 1 ? <Polyline coordinates={detail.path.map(coord)} strokeColor={color} strokeWidth={5} /> : null}
        {walkIn ? <Polyline coordinates={walkIn.path.map(coord)} strokeColor={COLORS.muted} strokeWidth={4} lineDashPattern={[1, 7]} lineCap="round" /> : null}
        {walkOut ? <Polyline coordinates={walkOut.path.map(coord)} strokeColor={COLORS.muted} strokeWidth={4} lineDashPattern={[1, 7]} lineCap="round" /> : null}
        {stops.map((stop, index) =>
          stop.at ? (
            <Marker key={`${stop.key}:${index}`} coordinate={coord(stop.at)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={stop.name}>
              <View style={[index === 0 || index === stops.length - 1 ? styles.endStop : styles.stopDot, { borderColor: color }]} />
            </Marker>
          ) : null,
        )}
        {!detail && board ? <Marker coordinate={coord(board)} title={boardName} pinColor={COLORS.yellow} /> : null}
        {from ? <Marker coordinate={coord(from.at)} title={from.name} pinColor={COLORS.strong} /> : null}
        {to ? <Marker coordinate={coord(to.at)} title={to.name} pinColor={COLORS.strong} /> : null}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { minWidth: 30, height: 24, paddingHorizontal: 5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { minWidth: 24, height: 20, borderRadius: 5, paddingHorizontal: 4 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 13 },
  badgeTextSmall: { fontSize: 11 },
  pressed: { opacity: 0.6 },
  map: { height: 320, borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.wash, marginBottom: SPACING.md },
  stopDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, backgroundColor: COLORS.surface },
  endStop: { width: 18, height: 18, borderRadius: 9, borderWidth: 4, backgroundColor: COLORS.surface },
  list: { gap: SPACING.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.xs },
  stepIcon: { width: 24, alignItems: 'center' },
  stepTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  stepTime: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  walk: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.xs, paddingLeft: 4 },
  walkText: { ...TYPE.body, fontSize: 15, color: COLORS.body },
  busCard: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  busRail: { width: 6 },
  busBody: { flex: 1, padding: SPACING.md, gap: SPACING.sm },
  busHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  headsign: { flex: 1, ...TYPE.body, fontSize: 15, color: COLORS.body },
  stopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  stopName: { flex: 1, ...TYPE.body, fontSize: 15, color: COLORS.body },
  stopNameStrong: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  stopTimes: { alignItems: 'flex-end' },
  stopTime: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  onTime: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.okInk },
  late: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    minHeight: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.wash,
  },
  toggleText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  small: { ...TYPE.small, color: COLORS.muted },
  midRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingLeft: SPACING.xs },
  midDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, backgroundColor: COLORS.surface },
  midName: { flex: 1, ...TYPE.body, fontSize: 14, color: COLORS.body },
  midTime: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },
  cancelled: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk },
  route: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.md,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  routeText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.onSelected },
});
