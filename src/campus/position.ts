import * as Location from 'expo-location';
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { metres, type LatLng } from './geo';

/**
 * Waar de gebruiker staat, voor een route die vertrekt waar hij vertrekt.
 *
 * **De toestemming wordt pas gevraagd wanneer erom gevraagd wordt.** Een scherm
 * dat bij het openen naar je locatie hengelt, krijgt "niet toestaan" en daarna
 * nooit meer een tweede kans; de vraag hoort achter een knop en een duidelijke
 * uitleg in de app.
 *
 * **Als locatie op het toestel uit staat, mag niets vastlopen of blokkeren.**
 * We controleren eerst `hasServicesEnabledAsync`, vragen geen systeemvenster
 * van Play Services (`mayShowUserSettingsDialog: false`) en begrenzen de
 * wachttijd met een time-out. De kaart blijft intussen gewoon bruikbaar vanaf
 * de bushalte.
 *
 * `expo-location` zit in de Expo SDK en dus in Expo Go. Dat is hier geen detail:
 * een module die daar niet in zit, maakt de app onbereikbaar op iPhone (zie
 * `AGENTS.md`).
 */

export type PositionState =
  /** Nog niet gevraagd. */
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'ok'; at: LatLng }
  /** Locatievoorzieningen staan op het toestel zelf uit. */
  | { kind: 'services_off' }
  /** De gebruiker zei nee. Vraag het niet opnieuw uit jezelf. */
  | { kind: 'denied'; canAskAgain: boolean }
  /** Toestemming en dienst stonden aan, maar er kwam geen positie binnen de tijd. */
  | { kind: 'unavailable' }
  /** Te ver van de campus om er een wandelroute over te tekenen. */
  | { kind: 'away'; at: LatLng; metres: number };

/**
 * Verder dan dit heeft onze eigen kaart niets te zeggen: het padennet stopt aan
 * de rand van de campus, en een lijn die van buiten het beeld komt is geen route
 * maar een leugen. Wie hier buiten staat, hoort naar de kaart-app van zijn
 * toestel gestuurd te worden.
 */
const CAMPUS_RADIUS = 900;

/** Na zoveel ms geven we op, zodat het scherm nooit blijft draaien zonder fix. */
const LOCATION_TIMEOUT_MS = 10_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('LOCATION_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Opent de locatie-instellingen van Android (`ACTION_LOCATION_SOURCE_SETTINGS`)
 * of de app-instellingen als terugvaloptie / op iOS.
 */
export async function openLocationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      return;
    } catch {
      // Val terug op de algemene app-instellingen.
    }
  }
  try {
    await Linking.openSettings();
  } catch {
    // Geen instellingen-app beschikbaar op dit toestel.
  }
}

/** Opent de toestemmingsinstellingen van de app zelf. */
export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Geen instellingen-app beschikbaar op dit toestel.
  }
}

export function usePosition(campusCentre: LatLng | null) {
  const [state, setState] = useState<PositionState>({ kind: 'idle' });

  const applyCoords = useCallback(
    (latitude: number, longitude: number) => {
      const at: LatLng = [latitude, longitude];
      if (campusCentre) {
        const distance = metres(at, campusCentre);
        if (distance > CAMPUS_RADIUS) {
          setState({ kind: 'away', at, metres: distance });
          return;
        }
      }
      setState({ kind: 'ok', at });
    },
    [campusCentre],
  );

  /**
   * Controleert vooraf of de uitleg in de app getoond moet worden:
   * - `'services_off'` wanneer locatie op het toestel uit staat (geen OS-vraag nodig);
   * - `'granted'` wanneer de app al voorgrondtoestemming heeft;
   * - `'prompt'` wanneer de gebruiker eerst onze uitleg en daarna de OS-vraag ziet.
   */
  const preflight = useCallback(async (): Promise<'services_off' | 'granted' | 'prompt'> => {
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        setState({ kind: 'services_off' });
        return 'services_off';
      }
      const permission = await Location.getForegroundPermissionsAsync();
      return permission.granted ? 'granted' : 'prompt';
    } catch {
      return 'prompt';
    }
  }, []);

  const locate = useCallback(async () => {
    setState({ kind: 'busy' });
    try {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        setState({ kind: 'services_off' });
        return;
      }

      const existing = await Location.getForegroundPermissionsAsync();
      if (!existing.granted) {
        const requested = await Location.requestForegroundPermissionsAsync();
        if (!requested.granted) {
          setState({ kind: 'denied', canAskAgain: requested.canAskAgain });
          return;
        }
      }

      const stillEnabled = await Location.hasServicesEnabledAsync();
      if (!stillEnabled) {
        setState({ kind: 'services_off' });
        return;
      }

      try {
        const reading = await withTimeout(
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
            mayShowUserSettingsDialog: false,
          }),
          LOCATION_TIMEOUT_MS,
        );
        applyCoords(reading.coords.latitude, reading.coords.longitude);
        return;
      } catch {
        // Probeer nog een recente bekende positie (bv. net binnengestapt in een aula).
        const enabledAfter = await Location.hasServicesEnabledAsync().catch(() => true);
        if (!enabledAfter) {
          setState({ kind: 'services_off' });
          return;
        }
        const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 120_000 }).catch(() => null);
        if (lastKnown) {
          applyCoords(lastKnown.coords.latitude, lastKnown.coords.longitude);
          return;
        }
        setState({ kind: 'unavailable' });
      }
    } catch {
      const enabledAfter = await Location.hasServicesEnabledAsync().catch(() => true);
      setState(enabledAfter ? { kind: 'unavailable' } : { kind: 'services_off' });
    }
  }, [applyCoords]);

  /**
   * Zoals `locate`, maar enkel wanneer de toestemming er al is en locatie op het
   * toestel aan staat. Zo kan een scherm waar je met een duidelijke bedoeling
   * naartoe kwam (de weg naar je les) meteen van je eigen positie vertrekken,
   * zonder dat het bij het openen iets vraagt of blokkeert.
   */
  const locateIfAllowed = useCallback(async () => {
    try {
      const [enabled, permission] = await Promise.all([
        Location.hasServicesEnabledAsync(),
        Location.getForegroundPermissionsAsync(),
      ]);
      if (enabled && permission.granted) await locate();
    } catch {
      // Niets gevraagd, dus ook niets te melden: de knop "Vanaf hier" blijft staan.
    }
  }, [locate]);

  const forget = useCallback(() => setState({ kind: 'idle' }), []);

  return { state, preflight, locate, locateIfAllowed, forget };
}
