import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Linking, Platform, TurboModuleRegistry } from 'react-native';

import type { AppPoint } from '../api/contract';

type MapsModule = typeof import('react-native-maps');

/**
 * De kaart in de app (december 2026): het laden van react-native-maps, voor de rit
 * (`BusRide.tsx`) en de haltes in de buurt (`bushaltes.tsx`). Op iOS Apple Maps, op
 * Android Google Maps.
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

export function loadMaps(): MapsModule | null {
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
