import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

import type { BusPlace } from './bus';
import { t } from './i18n';
import { LEUVEN } from './trains';

/**
 * Waar je nu bent, voor "naar huis vanaf hier" (december 2026). Enkel als je dat
 * zelf koos (`fromHere` in `src/bus.ts`): de toestemming wordt gevraagd op het moment
 * dat je die keuze maakt (`askHere`), nooit vanzelf bij het openen van Home.
 *
 * `expo-location` wordt pas geladen wanneer het nodig is. Het zit in elke build en in
 * Expo Go, maar Home laadt bij de start, en een native module hoort daar niet te hangen
 * (zie `AGENTS.md`).
 *
 * De plek wordt afgerond op een honderdtal meter: genoeg om de haltes te kiezen, en
 * zo vraagt een stap opzij niet telkens nieuwe bussen. Verder dan `HERE_RANGE` van
 * Leuven Station telt ze niet: daar rijdt geen bus van De Lijn naar dat station, en
 * dan neemt de kaart weer je plek in Leuven.
 */

/** Verder dan dit (in meter) van Leuven Station telt waar je bent niet. */
export const HERE_RANGE = 12_000;
/** Een plek van het toestel die jonger is dan dit, is goed genoeg (minuten). */
const EVERY = 3;
const TIMEOUT = 8_000;

type LocationModule = typeof import('expo-location');

function location(): LocationModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-location') as LocationModule;
  } catch {
    return null;
  }
}

function metres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

/** Vraagt de toestemming, na een tik op "Waar ik dan ben". `false` als het niet mag of niet kan. */
export async function askHere(): Promise<boolean> {
  const Location = location();
  if (!Location) return false;
  try {
    const existing = await Location.getForegroundPermissionsAsync();
    if (existing.granted) return true;
    const asked = await Location.requestForegroundPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/** Zonder toestemming: zeg waarom het niet lukt, en waar je ze aanzet. */
export function alertHereDenied(): void {
  Alert.alert(
    t('Geen toegang tot je locatie', 'No access to your location'),
    t(
      'Zet locatie voor VTK aan in de instellingen van je toestel. Tot dan vertrekt de kaart vanaf je plek in Leuven.',
      'Turn on location for VTK in your device settings. Until then the card leaves from your place in Leuven.',
    ),
    [
      { text: t('Niet nu', 'Not now'), style: 'cancel' },
      { text: t('Instellingen', 'Settings'), onPress: () => void Linking.openSettings().catch(() => undefined) },
    ],
  );
}

async function readHere(): Promise<BusPlace | null> {
  const Location = location();
  if (!Location) return null;
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted || !(await Location.hasServicesEnabledAsync())) return null;
    const reading =
      (await Location.getLastKnownPositionAsync({ maxAge: EVERY * 60_000, requiredAccuracy: 300 })) ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: false }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT)),
      ]));
    if (!reading) return null;
    const lat = Math.round(reading.coords.latitude * 1000) / 1000;
    const lon = Math.round(reading.coords.longitude * 1000) / 1000;
    if (LEUVEN.lat !== undefined && LEUVEN.lon !== undefined && metres(lat, lon, LEUVEN.lat, LEUVEN.lon) > HERE_RANGE) return null;
    return { name: t('Waar je nu bent', 'Where you are now'), lat, lon };
  } catch {
    return null;
  }
}

/** Waar je nu bent, of `null` (uit, geen toestemming, geen fix, of te ver van Leuven). */
export function useHere(enabled: boolean, tick: number): BusPlace | null {
  const [here, setHere] = useState<BusPlace | null>(null);
  // Bij elke tik (elke minuut en wanneer de app terug vooraan komt); meestal is dat de
  // plek die het toestel al kende, en dan kost het niets.
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void readHere().then((place) => {
      if (!live) return;
      // Dezelfde plek: hetzelfde object, zodat er niet opnieuw bussen gevraagd worden.
      setHere((current) => (current && place && current.lat === place.lat && current.lon === place.lon ? current : place));
    });
    return () => {
      live = false;
    };
  }, [enabled, tick]);
  return enabled ? here : null;
}
