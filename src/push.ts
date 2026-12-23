import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Alert, Linking, Platform } from 'react-native';

import { registerPushToken, unregisterPushToken } from './api/bootstrap';
import { LANG, t } from './i18n';
import { getPref, setPref, clearPref } from './storage';

/**
 * Pushberichten aan- en afzetten.
 *
 * **Toestemming wordt één keer vanzelf gevraagd, zodra je ingelogd bent**
 * (`askPushOnce`, vanuit Home; sinds november 2026). Tot dan enkel via de knop
 * onder Meer › Meldingen, en daar vond bijna niemand ze. Niet bij de allereerste
 * start: wie nog niet ingelogd is, krijgt geen berichten die over hem gaan, en
 * op iOS krijg je maar één kans; wie één keer weigert, moet daarna naar de
 * systeeminstellingen. De knop onder Meldingen blijft voor wie later wil.
 *
 * Het token wordt bij elke start opnieuw aangemeld, want het besturingssysteem
 * kan het vervangen zonder dat de app dat merkt. De taal van de app gaat mee
 * (december 2026), zodat een bericht van een groepsgenoot in die taal aankomt; wie
 * van taal wisselt, herstart de app en meldt zich dus opnieuw aan.
 */

const ASKED_KEY = 'push-asked';
const TOKEN_KEY = 'push-token';
/** Wie push zelf uitzette onder Meldingen; dan zetten we het nooit stil terug aan. */
const OFF_KEY = 'push-off';

/** Hoe een binnengekomen bericht zich gedraagt terwijl de app openstaat. */
Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldShowBanner: true,
    shouldShowList: true,
    // De meldingen van je teller (`src/blokken/alarms.ts`) klinken ook met de app open: wie
    // met de telefoon op tafel studeert, moet horen dat zijn tijd of zijn pauze om is (intake #43).
    // Ook de pauze tussen twee sessies (`src/blokken/breather.ts`).
    // En je proefexamen (`src/mockExam.ts`).
    shouldPlaySound: /^(blok(-|pauze$)|proefexamen-)/.test(notification.request.identifier),
    shouldSetBadge: false,
  }),
});

/** Heeft de gebruiker hier al ooit iets over beslist? */
export function hasBeenAsked(): boolean {
  return getPref(ASKED_KEY) === 'yes';
}

export function pushIsOn(): boolean {
  return Boolean(getPref(TOKEN_KEY));
}

/**
 * Hoe het aanzetten afliep. Elk geval krijgt een eigen zin (`pushResultText`), want
 * tot december 2026 kreeg elke mislukking "je toestel laat geen berichten toe", ook
 * wanneer de gebruiker net op Toestaan had getikt en het aanmelden daarna faalde.
 *
 * - `on`: aangemeld.
 * - `denied`: de telefoon laat geen meldingen toe voor de app.
 * - `unsupported`: meldingen mogen, maar deze build kan geen pushtoken krijgen.
 *   Op Android is dat zolang Firebase (FCM) niet in de build zit: zie "Push op
 *   Android" in `docs/release.md`. Ook Expo Go op Android.
 * - `unavailable`: meldingen mogen, maar het pushtoken ophalen lukte niet (geen
 *   netwerk, een simulator, de pushdienst van Expo hapert).
 * - `failed`: er is een token, maar vtk.be kon het niet bewaren.
 */
export type PushResult = 'on' | 'denied' | 'unsupported' | 'unavailable' | 'failed';

/**
 * Vraagt toestemming en meldt het token aan.
 *
 * De beller toont bij alles behalve `on` de zin uit `pushResultText` en vraagt
 * niet opnieuw; `hasBeenAsked()` onthoudt dat we het gevraagd hebben.
 */
export async function enablePush(): Promise<PushResult> {
  setPref(ASKED_KEY, 'yes');

  // Op Android eerst het kanaal: zonder kanaal komt een bericht wel binnen maar
  // zonder geluid of belang, en expo-notifications raadt aan het te maken voor de
  // vraag om toestemming en voor het token (Android 13 en later).
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'VTK',
        // De enum bestaat (`NotificationChannelManager.types`), maar sinds SDK 58
        // herkent `import/namespace` het patroon waarmee ze gebouwd wordt niet meer.
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#FFD23F',
      });
    } catch {
      // Een kanaal dat niet aangemaakt raakt, mag de vraag niet tegenhouden.
    }
  }

  const existing = await Notifications.getPermissionsAsync();
  const granted =
    existing.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return 'denied';

  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) {
    console.warn('Geen EAS-projectId; een pushtoken vragen heeft dan geen zin.');
    return 'unavailable';
  }

  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch (error) {
    console.warn('Geen pushtoken', error);
    // Zonder google-services.json in de build gooit Android "Default FirebaseApp
    // is not initialized"; dat gaat niet over met opnieuw proberen.
    const message = error instanceof Error ? error.message : String(error);
    return Platform.OS === 'android' && /firebase|fcm/i.test(message) ? 'unsupported' : 'unavailable';
  }

  try {
    await registerPushToken({
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      appVersion: Constants.expoConfig?.version,
      locale: LANG,
    });
    setPref(TOKEN_KEY, token);
    clearPref(OFF_KEY);
    return 'on';
  } catch (error) {
    console.warn('Pushtoken registreren mislukte', error);
    return 'failed';
  }
}

/** De titel en de zin bij een `PushResult` dat niet `on` is. */
export function pushResultText(result: Exclude<PushResult, 'on'>): { title: string; message: string } {
  switch (result) {
    case 'denied':
      return {
        title: t('Meldingen staan uit', 'Notifications are off'),
        message: t(
          'Je telefoon laat geen meldingen toe voor deze app. Zet ze aan in de instellingen van je telefoon en probeer dan opnieuw.',
          'Your phone does not allow notifications for this app. Turn them on in your phone settings, then try again.',
        ),
      };
    case 'unsupported':
      return {
        title: t('Pushberichten nog niet op Android', 'Push not yet on Android'),
        message: t(
          'Je telefoon laat meldingen toe, maar deze versie van de app kan op Android nog geen pushberichten van VTK ontvangen. De herinneringen die de app zelf zet (bib, Alma, samen blokken) komen wel binnen.',
          'Your phone allows notifications, but this version of the app cannot receive push notifications from VTK on Android yet. Reminders the app sets itself (library, Alma, studying together) do come through.',
        ),
      };
    case 'unavailable':
      return {
        title: t('Niet aangemeld', 'Not registered'),
        message: t(
          'Je telefoon laat meldingen toe, maar dit toestel kon zich niet aanmelden voor pushberichten. Kijk je verbinding na en probeer later opnieuw.',
          'Your phone allows notifications, but this device could not register for push notifications. Check your connection and try again later.',
        ),
      };
    case 'failed':
      return {
        title: t('Niet aangemeld', 'Not registered'),
        message: t(
          'Je telefoon laat meldingen toe, maar vtk.be kon dit toestel niet bewaren. Probeer later opnieuw.',
          'Your phone allows notifications, but vtk.be could not save this device. Try again later.',
        ),
      };
  }
}

/**
 * Toont waarom pushberichten niet aangingen. Bij `denied` met een knop naar de
 * instellingen van de app, want daar zet je het aan.
 */
export function alertPushResult(result: Exclude<PushResult, 'on'>): void {
  const { title, message } = pushResultText(result);
  if (result === 'denied') {
    Alert.alert(title, message, [
      { text: t('Niet nu', 'Not now'), style: 'cancel' },
      { text: t('Instellingen', 'Settings'), onPress: () => void Linking.openSettings() },
    ]);
  } else {
    Alert.alert(title, message);
  }
}

/** Zet pushberichten uit op de server; het toestel houdt zijn toestemming. */
export async function disablePush(): Promise<void> {
  const token = getPref(TOKEN_KEY);
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch {
    // Al weg of geen netwerk; het token verdwijnt hier hoe dan ook, en de server
    // ruimt het op zodra Expo het afkeurt.
  }
  clearPref(TOKEN_KEY);
  setPref(OFF_KEY, 'yes');
}

/**
 * Vraagt één keer vanzelf om pushberichten, voor wie ingelogd is en er nog nooit
 * over besliste. Wie het al weigerde (hier of in de systeeminstellingen), krijgt
 * de vraag niet opnieuw; wie al toestemming gaf, wordt stil aangemeld. Wie al
 * besliste en push aan heeft, meldt zijn token (en zijn taal) opnieuw aan.
 */
export async function askPushOnce(): Promise<void> {
  if (hasBeenAsked()) {
    if (pushIsOn()) return refreshPushRegistration();
    return retryAndroidPush();
  }
  try {
    // Op Android 13 en later zegt expo-notifications `denied` zolang er nog niets
    // gevraagd is (de meldingen staan dan nog uit), met `canAskAgain`. Enkel wie
    // echt weigerde en niet meer gevraagd kan worden, slaan we over.
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status === 'denied' && !canAskAgain) {
      setPref(ASKED_KEY, 'yes');
      return;
    }
    await enablePush();
  } catch {
    // Expo Go of een toestel zonder pushdienst: dan staat het niet aan, en de
    // knop onder Meldingen kan het later nog.
    setPref(ASKED_KEY, 'yes');
  }
}

/**
 * Meldt een bestaand token opnieuw aan bij de start.
 *
 * Doet niets wanneer push nooit aangezet is; dit is uitdrukkelijk geen sluipweg
 * om het alsnog te vragen.
 */
/**
 * Tot december 2026 zat Firebase niet in de Android-build: wie meldingen toeliet,
 * kreeg geen token en stond nergens aangemeld. Een build met Firebase meldt die
 * mensen stil aan, zonder iets te vragen: enkel wie de telefoon al toestemming gaf
 * en push niet zelf uitzette. In een build zonder Firebase faalt dat meteen en stil.
 */
async function retryAndroidPush(): Promise<void> {
  if (Platform.OS !== 'android' || getPref(OFF_KEY) === 'yes') return;
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (granted) await enablePush();
  } catch {
    // Geen pushdienst op dit toestel; de knop onder Meldingen kan het later nog.
  }
}

export async function refreshPushRegistration(): Promise<void> {
  if (!pushIsOn()) return;
  await enablePush();
}
