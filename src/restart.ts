import { reloadAppAsync } from 'expo';
import { DevSettings } from 'react-native';

/**
 * Herlaadt de app. Voor wat bij de start vastligt en elk scherm raakt: het thema
 * (`src/theme/mode.ts`) en de taal (`src/i18n.ts`).
 *
 * Eerst `Updates.reloadAsync`, zodat een gedownloade update meteen meekomt. Dat
 * weigert in Expo Go en in een ontwikkelbuild; daar herlaadt `reloadAppAsync` uit
 * `expo`. Tot eind november 2026 viel het dan terug op `DevSettings.reload`, en
 * dat doet in Expo Go met een gepubliceerde update niets: de taalknop onder Meer
 * bewaarde de keuze maar herstartte niet.
 */
export async function restartApp(): Promise<void> {
  try {
    // Laat geladen, en enkel hier: dit heeft niets te zoeken in de start van de app.
    const Updates = await import('expo-updates');
    await Updates.reloadAsync();
    return;
  } catch {
    // Verder naar de volgende manier.
  }
  try {
    await reloadAppAsync('Taal of thema gewijzigd');
  } catch {
    DevSettings.reload();
  }
}
