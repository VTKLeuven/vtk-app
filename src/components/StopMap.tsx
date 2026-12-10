import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Navigation } from 'lucide-react-native';
import { Linking, Platform, Pressable, StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';

import type { AppPoint } from '../api/contract';
import { t } from '../i18n';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';

type MapsModule = typeof import('react-native-maps');

/**
 * De kaart in de app (december 2026): waar een bushalte ligt, en van waar je ernaartoe
 * stapt. Op iOS Apple Maps, op Android Google Maps.
 *
 * react-native-maps zit in Expo Go en in een build van na december 2026, maar niet in
 * een oudere build. Het pakket vraagt zijn native module met `getEnforcing`, dus het
 * gooit al bij het laden als ze ontbreekt: we peilen eerst met `TurboModuleRegistry.get`
 * (dat gooit niet) en laden het pakket pas als ze er is, en dan laat. Op Android moet de
 * build ook een sleutel voor Google Maps hebben (`GOOGLE_MAPS_API_KEY`, zie
 * `app.config.ts`), anders blijft de kaart grijs; Expo Go heeft er zelf een. Zonder kaart
 * opent het speldje de kaart-app van het toestel, zoals vroeger.
 */
let cached: { value: MapsModule | null } | null = null;

function mapsPresent(): boolean {
  if (Platform.OS === 'android') {
    const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
    const keyed = Boolean((Constants.expoConfig?.extra as { androidMaps?: boolean } | undefined)?.androidMaps);
    if (!expoGo && !keyed) return false;
  }
  try {
    return TurboModuleRegistry.get('RNMapsAirModule') != null;
  } catch {
    return false;
  }
}

function loadMaps(): MapsModule | null {
  if (cached) return cached.value;
  let value: MapsModule | null = null;
  if (mapsPresent()) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      value = require('react-native-maps') as MapsModule;
    } catch {
      value = null;
    }
  }
  cached = { value };
  return value;
}

/** Kan deze build de kaart in de app tonen? Anders: de kaart-app van het toestel. */
export function hasInAppMap(): boolean {
  return loadMaps() !== null;
}

/** De kaart-app van het toestel, te voet naar een plek (zoals `lokalen.tsx`). */
export function openInMaps(at: AppPoint, label: string): void {
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${at.lat},${at.lon}&dirflg=w`
      : `https://www.google.com/maps/dir/?api=1&destination=${at.lat},${at.lon}&travelmode=walking`;
  void Linking.openURL(url).catch(() => Linking.openURL(`geo:${at.lat},${at.lon}?q=${at.lat},${at.lon}(${encodeURIComponent(label)})`));
}

/** Een blad met de kaart: de halte, waar je vertrekt (je kot of het station) en jijzelf. */
export function StopMapSheet({
  visible,
  stop,
  from,
  onClose,
}: {
  visible: boolean;
  stop: { name: string; at: AppPoint };
  /** Van waar je naar de halte stapt, als we dat weten. */
  from: { name: string; at: AppPoint } | null;
  onClose: () => void;
}) {
  const maps = loadMaps();
  if (!maps) return null;
  const { default: MapView, Marker } = maps;
  const points = from ? [stop.at, from.at] : [stop.at];
  const lats = points.map((point) => point.lat);
  const lons = points.map((point) => point.lon);
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  const region = {
    latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
    longitude: (Math.max(...lons) + Math.min(...lons)) / 2,
    latitudeDelta: Math.max(span(lats) * 1.8, 0.006),
    longitudeDelta: Math.max(span(lons) * 1.8, 0.006),
  };
  return (
    <Sheet visible={visible} title={stop.name} onClose={onClose}>
      <View style={styles.map}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={region}
          showsUserLocation
          showsPointsOfInterests={false}
          userInterfaceStyle={IS_DARK ? 'dark' : 'light'}
          accessibilityLabel={t(`Kaart met de halte ${stop.name}`, `Map showing the stop ${stop.name}`)}
        >
          <Marker coordinate={{ latitude: stop.at.lat, longitude: stop.at.lon }} title={stop.name} pinColor={COLORS.yellow} />
          {from ? (
            <Marker coordinate={{ latitude: from.at.lat, longitude: from.at.lon }} title={from.name} pinColor={COLORS.strong} />
          ) : null}
        </MapView>
      </View>
      {from ? (
        <Text style={styles.hint}>{t(`Geel is de halte, donker is ${from.name}.`, `Yellow is the stop, dark is ${from.name}.`)}</Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Opent de kaart-app met de weg te voet', 'Opens the maps app with walking directions')}
        onPress={() => openInMaps(stop.at, stop.name)}
        style={({ pressed }) => [styles.route, pressed && styles.pressed]}
      >
        <Navigation color={COLORS.onSelectedAccent} size={16} />
        <Text style={styles.routeText}>{t('Route in Kaarten', 'Directions in Maps')}</Text>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  map: { height: 360, borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.wash },
  hint: { ...TYPE.small, color: COLORS.body, marginTop: SPACING.sm },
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
  pressed: { opacity: 0.6 },
});
