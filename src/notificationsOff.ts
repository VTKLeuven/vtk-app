import { Alert, Linking } from 'react-native';

import { t } from './i18n';

/** Je toestel laat geen meldingen toe: zeg het, en geef meteen de weg naar de instelling. */
export function alertNotificationsOff(): void {
  Alert.alert(
    t('Meldingen staan uit', 'Notifications are off'),
    t(
      'Je toestel laat geen meldingen toe voor deze app. Dat kan je aanzetten in de instellingen van je telefoon.',
      'Your device does not allow notifications for this app. You can turn that on in your phone settings.',
    ),
    [
      { text: t('Niet nu', 'Not now'), style: 'cancel' },
      { text: t('Instellingen openen', 'Open settings'), onPress: () => void Linking.openSettings() },
    ],
  );
}
