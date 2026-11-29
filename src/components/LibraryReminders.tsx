import { ChevronRight, Minus, Plus } from 'lucide-react-native';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useTabRouter } from '../navigation';
import { favoriteZone, LIBRARY_ZONES, useFavoriteLibrary, useFavoriteZone } from '../library';
import {
  allowLibraryReminders,
  CHECKIN_MAX,
  CHECKIN_MIN,
  clockOf,
  updateLibraryReminders,
  useLibraryReminders,
} from '../libraryReminders';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';
import { useLibraries } from './LibraryCard';
import { t } from '../i18n';

/** Het uur van je reservatie gaat per halfuur. */
const STEP = 30;

/**
 * De twee bibmeldingen onder Meldingen: om 18:00 reserveren, en inchecken 25
 * minuten na het uur waarop je reservatie meestal begint. Allebei standaard uit,
 * en ze staan op het toestel (`src/libraryReminders.ts`), dus ze werken ook
 * zonder account of pushtoken.
 */
export function LibraryReminders() {
  const router = useTabRouter();
  const settings = useLibraryReminders();
  const favorite = useFavoriteLibrary();
  useFavoriteZone(favorite);
  const libraries = useLibraries().data?.libraries;
  const name = libraries?.find((item) => item.id === favorite)?.shortName ?? favorite.toUpperCase();
  const zone = favoriteZone(favorite);
  const hasZones = (LIBRARY_ZONES[favorite] ?? []).length > 1;

  const toggle = async (key: 'reserve' | 'checkIn', next: boolean) => {
    if (next && !(await allowLibraryReminders())) {
      Alert.alert(
        t('Meldingen staan uit', 'Notifications are off'),
        t(
          'Je toestel laat geen meldingen toe voor deze app. Dat kan je aanzetten in de instellingen van je telefoon.',
          'Your device does not allow notifications for this app. You can turn that on in your phone settings.',
        ),
      );
      return;
    }
    updateLibraryReminders({ [key]: next });
  };

  const shift = (delta: number) => {
    const next = Math.min(CHECKIN_MAX, Math.max(CHECKIN_MIN, settings.checkInAt + delta));
    updateLibraryReminders({ checkInAt: next });
  };

  return (
    <View style={styles.list}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.label}>{t('Bibplaats reserveren', 'Book a library seat')}</Text>
          <Text style={styles.hint}>
            {t(
              'Elke dag om 18:00, wanneer KURT de plaatsen voor over een week openzet. Een tik opent KURT bij je bib.',
              'Every day at 18:00, when KURT opens the seats for a week later. A tap opens KURT at your library.',
            )}
          </Text>
        </View>
        <Switch
          value={settings.reserve}
          onValueChange={(next) => void toggle('reserve', next)}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Kies je bib en je zaal', 'Choose your library and room')}
        onPress={() => router.push('/bib')}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.label}>{t('Je bib', 'Your library')}</Text>
          <Text style={styles.hint}>
            {zone
              ? `${name}, ${zone.name}`
              : hasZones
                ? t(`${name}, nog geen zaal gekozen`, `${name}, no room chosen yet`)
                : name}
          </Text>
        </View>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>

      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.label}>{t('Inchecken', 'Check in')}</Text>
          <Text style={styles.hint}>
            {t(
              '25 minuten na het begin van je reservatie. Wie niet incheckt, verliest na een halfuur zijn plaats.',
              '25 minutes after your booking starts. If you do not check in, you lose your seat after half an hour.',
            )}
          </Text>
        </View>
        <Switch
          value={settings.checkIn}
          onValueChange={(next) => void toggle('checkIn', next)}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
        />
      </View>

      {settings.checkIn ? (
        <View style={styles.row}>
          <Text style={[styles.label, styles.text]}>{t('Je reservatie begint om', 'Your booking starts at')}</Text>
          <View style={styles.stepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Een halfuur vroeger', 'Half an hour earlier')}
              disabled={settings.checkInAt <= CHECKIN_MIN}
              hitSlop={6}
              onPress={() => shift(-STEP)}
              style={[styles.step, settings.checkInAt <= CHECKIN_MIN && styles.stepOff]}
            >
              <Minus color={COLORS.strong} size={16} />
            </Pressable>
            <Text style={styles.clock} accessibilityLiveRegion="polite">
              {clockOf(settings.checkInAt)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Een halfuur later', 'Half an hour later')}
              disabled={settings.checkInAt >= CHECKIN_MAX}
              hitSlop={6}
              onPress={() => shift(STEP)}
              style={[styles.step, settings.checkInAt >= CHECKIN_MAX && styles.stepOff]}
            >
              <Plus color={COLORS.strong} size={16} />
            </Pressable>
          </View>
        </View>
      ) : null}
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
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  pressed: { backgroundColor: COLORS.paper2 },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  step: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  stepOff: { opacity: 0.35 },
  clock: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
