import * as Notifications from 'expo-notifications';
import { Alert, Linking, Platform } from 'react-native';

import { t } from './i18n';

/**
 * Wat de lokale meldingen samen hebben: de bib (`libraryReminders.ts`) en je
 * favoriete gerecht in de Alma (`almaFavorites.ts`). Ze staan op het toestel,
 * zonder pushtoken, en werken dus ook in Expo Go.
 */

/**
 * Maakt het standaardkanaal op Android aan. Op Android 13 en later moet er
 * minstens één kanaal bestaan voor de vraag om toestemming.
 */
async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'VTK',
      // Zie `src/push.ts` voor waarom deze regel uit staat.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#FFD23F',
    });
  } catch {
    // Een kanaal dat niet aangemaakt raakt, mag de vraag niet tegenhouden.
  }
}

export function isGranted(permission: Notifications.NotificationPermissionsStatus): boolean {
  if (permission.status === 'denied') return false;
  return (
    permission.granted ||
    // Zie `src/push.ts` voor waarom deze regel uit staat.
    // eslint-disable-next-line import/namespace
    permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

/**
 * Vraagt toestemming voor meldingen, zonder pushtoken. Op Android wordt eerst
 * het kanaal aangemaakt, hetzelfde als voor de pushberichten.
 */
export async function allowLocalNotifications(): Promise<boolean> {
  await ensureAndroidChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (isGranted(existing)) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return isGranted(requested);
}

/** Melding wanneer het toestel geen meldingen toelaat, met snelkoppeling naar Instellingen. */
export function alertNotificationsDenied(): void {
  Alert.alert(
    t('Meldingen staan uit', 'Notifications are off'),
    t(
      'Je toestel laat geen meldingen toe voor deze app. Dat kan je aanzetten in de instellingen van je telefoon.',
      'Your device does not allow notifications for this app. You can turn that on in your phone settings.',
    ),
    [
      { text: t('Sluiten', 'Close'), style: 'cancel' },
      { text: t('Instellingen', 'Settings'), onPress: () => void Linking.openSettings() },
    ],
  );
}

/**
 * Eén ronde plannen tegelijk. Wat er ondertussen bijkomt, gaat in één keer mee in een
 * volgende ronde; anders kon een trage oude ronde iets terugzetten dat je net verplaatste.
 */
export function oneAtATime(job: () => Promise<void>): { run: () => void; settled: () => Promise<void> } {
  let running: Promise<void> | null = null;
  let again = false;
  return {
    run() {
      if (running) {
        again = true;
        return;
      }
      running = (async () => {
        do {
          again = false;
          await job();
        } while (again);
        running = null;
      })();
    },
    settled: async () => {
      await running;
    },
  };
}

/** Haalt elke geplande melding weg waarvan de id met `prefix` begint. */
export async function cancelLocalNotifications(prefix: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith(prefix))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

/** Eén melding op een vast tijdstip. Dezelfde id opnieuw plannen vervangt de vorige. Zonder `sound` is ze op iOS stil. */
export async function scheduleLocalNotification(
  identifier: string,
  date: Date,
  content: { title: string; body: string; sound?: 'default' },
  data: Record<string, string>,
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { ...content, data },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date,
      channelId: 'default',
    },
  });
}
