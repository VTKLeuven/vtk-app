import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { InstrumentSerif_400Regular, InstrumentSerif_400Regular_Italic } from '@expo-google-fonts/instrument-serif';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LanguageChoice } from '../src/components/LanguageChoice';
import { LockIn } from '../src/components/LockIn';
import { languageChosen } from '../src/i18n';
import { libraryReminderTarget } from '../src/libraryReminders';
import { AppProvider, useApp } from '../src/state/app';
import { trackEvent, UsageTracker } from '../src/usage';
import { useAppUpdates } from '../src/updates';
import { COLORS, HEAD, SCANNER } from '../src/theme/tokens';
import { WebRoot } from '../src/web/root';

void SplashScreen.preventAutoHideAsync();

/**
 * De app opent op de tabs, en niet op een oud adres.
 *
 * Zonder anker kiest expo-router 58 het eerste scherm van een stack door de
 * routes te sorteren: groepen eerst, daarna de kortste naam. `(oud)` is korter
 * dan `(tabs)`, en binnen `(oud)` is `pocs` de kortste; de app startte dus op de
 * omleiding naar de POC's. Het anker zet `(tabs)` vooraan, wat er ook bijkomt.
 */
export const unstable_settings = { anchor: '(tabs)' };

/** Een tik op een melding: het scherm erbij, met het tabscherm eronder, zodat terug niet uit de tab valt. */
function openPushPath(router: ReturnType<typeof useRouter>, path: string) {
  // Home zelf ligt al onderaan: een tweede erbovenop zou een Home zonder weg terug zijn.
  if (path === '/' || path.startsWith('/?')) router.navigate(path as never);
  else router.push(path as never, { withAnchor: true });
}

/**
 * De wortel. Elke route staat hier expliciet in de `<Stack>`; zo is in één blik
 * te zien welke schermen er zijn.
 */
export default function RootLayout() {
  const router = useRouter();
  // Bij de eerste start eerst de taal; daarna nooit meer (zie src/i18n.ts).
  const [askLanguage, setAskLanguage] = useState(() => !languageChosen());
  // Gepord en op de melding getikt: eerst de kat, dan Blokken (`LockIn`).
  const [lockIn, setLockIn] = useState(false);
  const closeLockIn = useCallback(() => setLockIn(false), []);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    InstrumentSerif_400Regular,
    InstrumentSerif_400Regular_Italic,
  });

  useEffect(() => {
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontsLoaded]);

  // Een gepubliceerde update sneller binnen en ingeladen (zie src/updates.ts).
  useAppUpdates();

  /**
   * Een tik op een pushbericht opent het scherm dat erbij hoort.
   *
   * De server zet dat pad in `data.path` (zie `lib/app-api/push.ts`), en zo ook
   * de melding voor je favoriete gerecht (`src/almaFavorites.ts`). Er wordt
   * bewust enkel een pad binnen de app gevolgd en geen URL: een bericht dat een
   * willekeurig adres kan openen, is een open deur.
   *
   * **Pas zodra de navigatie er staat** (28 december 2026). Opende de tik de app zelf, dan
   * kwam hij binnen terwijl het lettertype nog laadde: er stond nog geen `<Stack>`, dus de
   * sprong ging verloren en je kwam gewoon op Home uit. Op iOS is die eerste tik zelfs al
   * voorbij voor er iemand luistert; `getLastNotificationResponse` kent hem nog. Daarna
   * vergeten we hem, anders opent een herstart na een update hetzelfde scherm opnieuw.
   */
  const handledTap = useRef<string | null>(null);
  useEffect(() => {
    if (!fontsLoaded) return;
    const open = (response: Notifications.NotificationResponse) => {
      // Android geeft de eerste tik soms zowel hier als aan de luisteraar.
      const tap = `${response.notification.request.identifier}:${response.notification.date}`;
      if (handledTap.current === tap) return;
      handledTap.current = tap;
      try {
        Notifications.clearLastNotificationResponse();
      } catch {
        // Een oudere build kent dit niet.
      }
      trackEvent('push_open');
      const data = response.notification.request.content.data;
      // Een bibmelding van het toestel zelf: KURT, met het adres dat de app zelf
      // berekent (`src/libraryReminders.ts`), nooit een URL uit de melding.
      const kurt = libraryReminderTarget(data?.kind);
      if (kurt) {
        void WebBrowser.openBrowserAsync(kurt);
        return;
      }
      const path = data?.path;
      if (typeof path === 'string' && path.startsWith('/')) {
        // `nudgeMessage` op de site zet `por=1`; een oudere app kent dat niet en opent gewoon Blokken.
        setLockIn(/[?&]por=1(&|$)/.test(path));
        openPushPath(router, path);
      }
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    try {
      const first = Notifications.getLastNotificationResponse();
      if (first) open(first);
    } catch {
      // Een oudere build kent dit niet; dan blijft enkel de luisteraar.
    }
    return () => subscription.remove();
  }, [router, fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    // De wortel voor gebaren. Knijpen in de fotoviewer werkt niet zonder; die
    // viewer zet er zelf nog een binnen zijn modal, want een modal is een eigen
    // native venster en bereikt deze niet.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          {/* De schermkop is licht, dus de statusbalk staat donker. Ook op het
              gele vlak bovenaan Home (`WeekHero`). In het donkere thema omgekeerd. */}
          <StatusBar style={HEAD.statusBar} />
          <Usage />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.paper },
            }}
          >
            <Stack.Screen name="(tabs)" />
            {/* De adressen van voor elke tab zijn eigen stack kreeg. Ze verwijzen
                enkel door, zodat een ouder pushbericht of een link van buitenaf
                nog steeds op het juiste scherm uitkomt. Zie src/navigation.ts. */}
            <Stack.Screen name="(oud)" />
            {/* Enkel deze liggen bewust óver de tabbalk: het zijn modals, en een
                modal die de navigatie eronder laat staan is geen modal. */}
            <Stack.Screen name="inloggen" options={{ presentation: 'modal' }} />
            <Stack.Screen name="poort" options={{ presentation: 'modal' }} />
            <Stack.Screen name="instellingen" options={{ presentation: 'modal' }} />
            {/* De scanner aan de deur: het hele scherm, en niet weg te vegen. Een
                veeg naar beneden terwijl er een rij voor je staat, mag de camera
                niet sluiten; dat doet het kruis bovenaan. */}
            <Stack.Screen
              name="scan/[eventId]"
              options={{
                presentation: 'fullScreenModal',
                gestureEnabled: false,
                contentStyle: { backgroundColor: SCANNER.shell },
              }}
            />
          </Stack>
          {lockIn ? <LockIn onClose={closeLockIn} /> : null}
          {askLanguage ? <LanguageChoice onDone={() => setAskLanguage(false)} /> : null}
          <WebRoot />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Telt schermen en sessies voor Admin › Website › App; zie `src/usage.ts`. */
function Usage() {
  const { locale } = useApp();
  return <UsageTracker locale={locale} />;
}
