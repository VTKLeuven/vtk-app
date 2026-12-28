/**
 * `expo-notifications` in de webversie (app.vtk.be); Metro zet dit in de plaats
 * van het pakket voor het web (`metro.config.js`).
 *
 * Een browser krijgt geen pushberichten van de app en geen geplande meldingen: de
 * toestemming is altijd "nee, en niet te vragen", er staat nooit iets gepland en
 * een pushtoken bestaat niet. Zo zegt elke plek die meldingen aanbiedt vanzelf dat
 * het niet kan, in plaats van te doen alsof. Enkel wat de app gebruikt, staat hier.
 */

const DENIED = {
  status: 'denied',
  granted: false,
  canAskAgain: false,
  expires: 'never',
  ios: undefined,
  android: undefined,
} as const;

export type NotificationPermissionsStatus = typeof DENIED;

export const AndroidImportance = { DEFAULT: 3, HIGH: 4, LOW: 2, MAX: 5, MIN: 1, NONE: 0, UNSPECIFIED: -1000 } as const;
export const IosAuthorizationStatus = { NOT_DETERMINED: 0, DENIED: 1, AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 } as const;
export const SchedulableTriggerInputTypes = {
  DATE: 'date',
  TIME_INTERVAL: 'timeInterval',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
  CALENDAR: 'calendar',
} as const;

export async function getPermissionsAsync() {
  return DENIED;
}

export async function requestPermissionsAsync() {
  return DENIED;
}

export async function getExpoPushTokenAsync(): Promise<{ data: string; type: 'expo' }> {
  throw new Error('Geen pushberichten in de webversie');
}

export async function setNotificationChannelAsync() {
  return null;
}

export function setNotificationHandler() {}

export async function scheduleNotificationAsync() {
  return '';
}

export async function getAllScheduledNotificationsAsync(): Promise<{ identifier: string }[]> {
  return [];
}

export async function cancelScheduledNotificationAsync() {}

export function addNotificationResponseReceivedListener() {
  return { remove() {} };
}

export function getLastNotificationResponse() {
  return null;
}

export function clearLastNotificationResponse() {}

export function addNotificationReceivedListener() {
  return { remove() {} };
}

export function addPushTokenListener() {
  return { remove() {} };
}
