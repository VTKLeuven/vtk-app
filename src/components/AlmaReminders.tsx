import { Bell } from 'lucide-react-native';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { favoriteLabel, removeAlmaFavorite, setAlmaNotify, useAlmaFavorites } from '../almaFavorites';
import { t } from '../i18n';
import { allowLocalNotifications } from '../localNotifications';
import { COLORS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';

/**
 * Je favoriete gerechten onder Meldingen: de melding aan of uit, en de bellen die
 * je aanzette, om er een weg te halen. Een bel zet je op het Alma-scherm zelf (tot
 * december 2026 was dat een ster; die is nu een score).
 * Alles staat op het toestel (`src/almaFavorites.ts`), dus ook zonder account.
 */
export function AlmaReminders() {
  const { favorites, notify } = useAlmaFavorites();

  const toggle = async (next: boolean) => {
    if (next && favorites.length > 0 && !(await allowLocalNotifications())) {
      Alert.alert(
        t('Meldingen staan uit', 'Notifications are off'),
        t(
          'Je toestel laat geen meldingen toe voor deze app. Dat kan je aanzetten in de instellingen van je telefoon.',
          'Your device does not allow notifications for this app. You can turn that on in your phone settings.',
        ),
      );
      return;
    }
    setAlmaNotify(next);
  };

  return (
    <View style={styles.list}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.label}>{t('Je favoriete gerechten', 'Your favourite dishes')}</Text>
          <Text style={styles.hint}>
            {t(
              'Om 10:30 op een dag dat een gerecht met een bel op het menu staat. Een bel zet je in de Alma, naast een warme maaltijd of een soep.',
              'At 10:30 on a day when a dish with a bell is on the menu. You turn on a bell in the Alma, next to a hot meal or a soup.',
            )}
          </Text>
        </View>
        <Switch
          value={notify}
          onValueChange={(next) => void toggle(next)}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
        />
      </View>
      {favorites.length === 0 ? (
        <View style={[styles.row, styles.divider]}>
          <Text style={styles.hint}>{t('Je hebt nog geen bel aangezet.', 'You have not turned on a bell yet.')}</Text>
        </View>
      ) : (
        favorites.map((favorite) => (
          <View key={favorite.key} style={[styles.row, styles.divider]}>
            <Text style={[styles.label, styles.text]}>{favoriteLabel(favorite)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(`${favoriteLabel(favorite)}: melding uitzetten`, `${favoriteLabel(favorite)}: turn off notification`)}
              hitSlop={8}
              onPress={() => removeAlmaFavorite(favorite.key)}
              style={({ pressed }) => [styles.star, pressed && styles.starPressed]}
            >
              <Bell size={19} color={COLORS.strong} fill={COLORS.strong} />
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  star: { padding: 4 },
  starPressed: { opacity: 0.6 },
});
