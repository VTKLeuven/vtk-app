import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Wat de lokale meldingen samen hebben: de bib (`libraryReminders.ts`) en je
 * favoriete gerecht in de Alma (`almaFavorites.ts`). Ze staan op het toestel,
 * zonder pushtoken, en werken dus ook in Expo Go.
 */

/**
 * Vraagt toestemming voor meldingen, zonder pushtoken. Op Android moet er een
 * kanaal zijn, hetzelfde als voor de pushberichten.
 */
export async function allowLocalNotifications(): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  const granted = existing.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (granted && Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'VTK',
      // Zie `src/push.ts` voor waarom deze regel uit staat.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#FFD23F',
    });
  }
  return granted;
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

/** Eén melding op een vast tijdstip. Dezelfde id opnieuw plannen vervangt de vorige. */
export async function scheduleLocalNotification(
  identifier: string,
  date: Date,
  content: { title: string; body: string },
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
