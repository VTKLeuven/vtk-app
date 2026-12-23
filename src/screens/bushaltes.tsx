import { Footprints, House, LocateFixed } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusDeparture, AppBusStop, AppPoint } from '../api/contract';
import { fetchBusDepartures, fetchBusStops } from '../api/endpoints';
import { shortPlace, useBusPrefs } from '../bus';
import { BusRideSheet, LineBadge } from '../components/BusRide';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { Sheet } from '../components/planning/PlanningSheets';
import { loadMaps } from '../components/StopMap';
import { useMinuteTick } from '../components/TrainCard';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { LANG, t } from '../i18n';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { leuvenPlaceName, useTrainPrefs } from '../trains';

type Center = 'kot' | 'hier';
type Place = { name: string; at: AppPoint };

/**
 * De haltes in de buurt (10 december 2026), zoals "In mijn buurt" in de app van De Lijn:
 * een kaart met de haltes rond je kot of waar je nu bent, en eronder dezelfde haltes met
 * hun lijnen en hoelang je stapt (langs de straat). Een tik op een halte toont wat er
 * vertrekt, live; een tik op een bus de rit op de kaart. Alles van De Lijn via vtk.be
 * (`/bus/haltes`, `/bus/halte`, `/bus/rit`).
 */
export default function BushaltesScreen() {
  const prefs = useBusPrefs();
  const trainPrefs = useTrainPrefs();
  const kot = prefs.leave ?? prefs.arrive;
  const tick = useMinuteTick();
  const [center, setCenter] = useState<Center>(kot ? 'kot' : 'hier');
  const here = useHere(center === 'hier', tick);
  const origin: Place | null =
    center === 'kot'
      ? kot
        ? { name: `${leuvenPlaceName(trainPrefs)}, ${shortPlace(kot)}`, at: { lat: kot.lat, lon: kot.lon } }
        : null
      : here
        ? { name: t('Mijn locatie', 'My location'), at: { lat: here.lat, lon: here.lon } }
        : null;
  // Op ~50 m afgerond: een paar stappen verder vraagt geen nieuwe haltes.
  const key = origin ? `${origin.at.lat.toFixed(3)},${origin.at.lon.toFixed(3)}` : null;
  const [result, setResult] = useState<{ key: string; stops: AppBusStop[] | null; failed: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<AppBusStop | null>(null);
  const originRef = useRef(origin);
  useEffect(() => {
    originRef.current = origin;
  });

  useEffect(() => {
    const at = originRef.current?.at;
    if (!key || !at) return;
    let live = true;
    fetchBusStops(at)
      .then((body) => live && setResult({ key, stops: body.unavailable ? null : body.stops, failed: body.unavailable }))
      .catch(() => live && setResult({ key, stops: null, failed: true }));
    return () => {
      live = false;
    };
  }, [key, attempt]);

  const shown = result && result.key === key ? result : null;
  const stops = shown?.stops ?? [];

  const chooseHere = async () => {
    if (await askHere()) setCenter('hier');
    else alertHereDenied();
  };

  return (
    <HeadScroll head={<PageHead title={t('Haltes in de buurt', 'Stops nearby')} />} contentContainerStyle={styles.content} style={styles.root}>
      <View style={styles.pills}>
        {kot ? (
          <Pill active={center === 'kot'} label={leuvenPlaceName(trainPrefs)} icon={<House color={center === 'kot' ? COLORS.onSelected : COLORS.strong} size={15} />} onPress={() => setCenter('kot')} />
        ) : null}
        <Pill
          active={center === 'hier'}
          label={t('Mijn locatie', 'My location')}
          icon={<LocateFixed color={center === 'hier' ? COLORS.onSelected : COLORS.strong} size={15} />}
          onPress={() => void chooseHere()}
        />
      </View>

      {origin ? <StopsMap origin={origin} stops={stops} onPick={setPicked} /> : null}

      {!origin ? (
        <Text style={styles.status}>
          {center === 'hier' ? t('Je locatie zoeken.', 'Finding your location.') : t('Kies eerst je plek in Leuven onder Trein en bus.', 'Choose your place in Leuven under Train and bus first.')}
        </Text>
      ) : !shown ? (
        <Text style={styles.status}>{t('Haltes ophalen', 'Loading stops')}</Text>
      ) : shown.failed ? (
        <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={({ pressed }) => [pressed && styles.pressed]}>
          <Text style={styles.status}>{t('De haltes van De Lijn zijn nu niet te lezen. Tik om opnieuw te proberen.', 'The De Lijn stops cannot be read right now. Tap to try again.')}</Text>
        </Pressable>
      ) : stops.length === 0 ? (
        <Text style={styles.status}>{t('Geen haltes in de buurt.', 'No stops nearby.')}</Text>
      ) : (
        <View style={styles.card}>
          {stops.map((stop, index) => (
            <Pressable
              key={stop.key}
              accessibilityRole="button"
              accessibilityHint={t('Toont wat er vertrekt', 'Shows the departures')}
              onPress={() => setPicked(stop)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && styles.rowPressed]}
            >
              <View style={styles.rowBody}>
                <Text style={styles.stopName} numberOfLines={1}>
                  {stop.name}
                </Text>
                <View style={styles.badges}>
                  {stop.lines.slice(0, 8).map((line) => (
                    <LineBadge key={line.line} ride={line} small />
                  ))}
                  {stop.lines.length > 8 ? <Text style={styles.more}>{`+${stop.lines.length - 8}`}</Text> : null}
                </View>
              </View>
              {stop.walk !== null ? (
                <View style={styles.walk}>
                  <Footprints color={COLORS.muted} size={14} />
                  <Text style={styles.walkText}>{`${stop.walk}′`}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}

      {picked ? <DeparturesSheet stop={picked} origin={origin} onClose={() => setPicked(null)} /> : null}
    </HeadScroll>
  );
}

function Pill({ active, label, icon, onPress }: { active: boolean; label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </Pressable>
  );
}

/** De kaart: jij in het midden, elke halte als geel bolletje; een tik toont haar vertrekken. */
function StopsMap({ origin, stops, onPick }: { origin: Place; stops: AppBusStop[]; onPick: (stop: AppBusStop) => void }) {
  const maps = loadMaps();
  if (!maps) return null;
  const { default: MapView, Marker } = maps;
  return (
    <View style={styles.map}>
      <MapView
        key={`${origin.at.lat},${origin.at.lon}`}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: origin.at.lat, longitude: origin.at.lon, latitudeDelta: 0.014, longitudeDelta: 0.014 }}
        showsUserLocation
        showsPointsOfInterests={false}
        userInterfaceStyle={IS_DARK ? 'dark' : 'light'}
        accessibilityLabel={t('Kaart met de haltes in de buurt', 'Map of the stops nearby')}
      >
        <Marker coordinate={{ latitude: origin.at.lat, longitude: origin.at.lon }} title={origin.name} pinColor={COLORS.strong} />
        {stops.map((stop) => (
          <Marker
            key={stop.key}
            coordinate={{ latitude: stop.at.lat, longitude: stop.at.lon }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            onPress={() => onPick(stop)}
            accessibilityLabel={stop.name}
          >
            <View style={styles.stopMark}>
              <Text style={styles.stopMarkText}>{stop.lines.length > 9 ? '9+' : String(stop.lines.length)}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

/** Wat er aan een halte vertrekt, elke halve minuut ververst. */
function DeparturesSheet({ stop, origin, onClose }: { stop: AppBusStop; origin: Place | null; onClose: () => void }) {
  const locale = LANG;
  const [state, setState] = useState<{ departures: AppBusDeparture[] | null; failed: boolean }>({ departures: null, failed: false });
  const [now, setNow] = useState(() => Date.now());
  const [ride, setRide] = useState<AppBusDeparture | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => {
      setNow(Date.now());
      fetchBusDepartures(stop.key)
        .then((body) => live && setState({ departures: body.unavailable ? null : body.departures, failed: body.unavailable }))
        .catch(() => live && setState((current) => ({ departures: current.departures, failed: current.departures === null })));
    };
    load();
    const id = setInterval(load, 30_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [stop.key]);

  const departures = (state.departures ?? []).filter((entry) => Date.parse(entry.expected) >= now - 60_000);
  return (
    <Sheet visible title={stop.name} onClose={onClose}>
      {stop.walk !== null ? (
        <Text style={styles.sheetHint}>{t(`${stop.walk} min stappen`, `${stop.walk} min walk`)}</Text>
      ) : null}
      {state.departures === null ? (
        <Text style={styles.status}>
          {state.failed ? t('De vertrekken zijn nu niet te lezen.', 'The departures cannot be read right now.') : t('Vertrekken ophalen', 'Loading departures')}
        </Text>
      ) : departures.length === 0 ? (
        <Text style={styles.status}>{t('Voorlopig vertrekt hier niets.', 'Nothing leaves here for now.')}</Text>
      ) : (
        <View style={styles.card}>
          {departures.map((entry, index) => {
            const minutes = Math.max(0, Math.round((Date.parse(entry.expected) - now) / 60_000));
            const late = Math.round((Date.parse(entry.expected) - Date.parse(entry.planned)) / 60_000);
            return (
              <Pressable
                key={`${entry.ref ?? entry.line}:${entry.planned}`}
                accessibilityRole="button"
                disabled={!entry.ref}
                accessibilityHint={entry.ref ? t('Toont de rit op de kaart', 'Shows the ride on the map') : undefined}
                onPress={() => setRide(entry)}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && styles.rowPressed]}
              >
                <LineBadge ride={entry} />
                <View style={styles.rowBody}>
                  <Text style={[styles.stopName, entry.cancelled && styles.struck]} numberOfLines={1}>
                    {entry.headsign}
                  </Text>
                  <Text style={styles.depSub}>
                    {[
                      formatTime(entry.expected, locale),
                      entry.cancelled ? t('rijdt niet', 'cancelled') : entry.realtime ? (late > 0 ? t(`+${late} min`, `+${late} min`) : t('op tijd', 'on time')) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <Text style={styles.minutes}>{minutes === 0 ? t('nu', 'now') : `${minutes}′`}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {ride?.ref ? (
        <BusRideSheet
          ride={{
            line: ride.line,
            color: ride.color,
            headsign: ride.headsign,
            from: stop.name,
            to: ride.headsign,
            departs: ride.expected,
            departsPlanned: ride.planned,
            arrives: ride.expected,
            arrivesPlanned: ride.planned,
            realtime: ride.realtime,
            cancelled: ride.cancelled,
            walk: stop.walk ?? 0,
            fromAt: stop.at,
            toAt: null,
            ref: ride.ref,
          }}
          from={origin}
          locale={locale}
          onClose={() => setRide(null)}
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  pressed: { opacity: 0.6 },
  pills: { flexDirection: 'row', gap: SPACING.sm, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  pillActive: { backgroundColor: COLORS.selected },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pillTextActive: { color: COLORS.onSelected },
  map: { height: 340, borderRadius: 20, overflow: 'hidden', backgroundColor: COLORS.wash, ...CARD_SHADOW },
  stopMark: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 4,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: COLORS.strong,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopMarkText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.onYellow },
  status: { ...TYPE.body, color: COLORS.body, paddingVertical: SPACING.sm },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowPressed: { backgroundColor: COLORS.wash },
  rowBody: { flex: 1, gap: 6 },
  stopName: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  more: { ...TYPE.small, color: COLORS.muted },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  walkText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  sheetHint: { ...TYPE.small, color: COLORS.body, marginBottom: SPACING.sm },
  depSub: { ...TYPE.small, color: COLORS.body },
  minutes: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
});
