import { Alert } from 'react-native';

import { messageFor } from './api/useResource';
import { t } from './i18n';

/** Een ster die niet bewaard raakte: zeg het, want anders wacht je op een melding die niet komt. */
export function interestFailed(error: unknown): void {
  Alert.alert(t('Je lijst is niet aangepast', 'Your list was not changed'), messageFor(error instanceof Error ? error : null));
}
