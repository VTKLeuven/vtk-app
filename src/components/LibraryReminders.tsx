import { ChevronRight, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import type { AppLibrary } from '../api/contract';
import { LIBRARY_ZONES } from '../library';
import {
  allowLibraryReminders,
  CHECKIN_MAX,
  CHECKIN_MIN,
  clockOf,
  updateLibraryReminders,
  useLibraryReminders,
  type ReminderPlace,
} from '../libraryReminders';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';
import { useLibraries } from './LibraryCard';
import { Sheet } from './planning/PlanningSheets';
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
  const settings = useLibraryReminders();
  const libraries = useLibraries().data?.libraries;
  const [picking, setPicking] = useState(false);
  const { place } = settings;
  const name = libraries?.find((item) => item.id === place.library)?.shortName ?? place.library.toUpperCase();
  const zone = LIBRARY_ZONES[place.library]?.find((item) => item.id === place.zone) ?? null;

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
          <Text style={styles.label}>{t('Melding om bibplaats te reserveren', 'Reminder to book a library seat')}</Text>
          <Text style={styles.hint}>
            {t(
              'Elke dag om 18:00, wanneer KURT de plaatsen voor over een week openzet. Als je op de melding drukt, opent KURT op je voorkeurslocatie.',
              'Every day at 18:00, when KURT opens the seats for a week later. Pressing the notification opens KURT at your preferred location.',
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
        accessibilityHint={t('Kies een bib en een zaal', 'Choose a library and a room')}
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.label}>{t('Voorkeurslocatie', 'Preferred location')}</Text>
          <Text style={styles.hint}>{zone ? `${name}, ${zone.name}` : name}</Text>
        </View>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>

      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.label}>{t('Melding om in te checken', 'Reminder to check in')}</Text>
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
          <Text style={[styles.label, styles.text]}>{t('Je reservatie begint normaal om', 'Your booking usually starts at')}</Text>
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

      <PlacePicker
        visible={picking}
        place={place}
        libraries={libraries}
        onPick={(next) => {
          updateLibraryReminders({ place: next });
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

/**
 * Een bib en een zaal voor de melding van 18:00, uit alle bibs: niet noodzakelijk
 * de bib die op Home staat. Een bib zonder zalen kies je als geheel.
 */
function PlacePicker({
  visible,
  place,
  libraries,
  onPick,
  onClose,
}: {
  visible: boolean;
  place: ReminderPlace;
  libraries: AppLibrary[] | undefined;
  onPick: (place: ReminderPlace) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={t('Voorkeurslocatie', 'Preferred location')} onClose={onClose}>
      {Object.entries(LIBRARY_ZONES).map(([id, zones]) => {
        const library = libraries?.find((item) => item.id === id);
        const title = library?.name ?? id.toUpperCase();
        const options = zones.length > 0 ? zones : [{ id: null as number | null, name: t('De hele bib', 'The whole library') }];
        return (
          <View key={id} style={styles.pickGroup}>
            <Text style={styles.pickTitle}>{title}</Text>
            <View style={styles.chips}>
              {options.map((zone) => {
                const active = place.library === id && (zones.length === 0 || place.zone === zone.id);
                return (
                  <Pressable
                    key={`${id}-${zone.id ?? 'bib'}`}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${title}, ${zone.name}`}
                    onPress={() => onPick({ library: id, zone: zone.id })}
                    style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressedChip]}
                  >
                    <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{zone.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </Sheet>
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
  pickGroup: { gap: SPACING.sm, marginBottom: SPACING.md },
  pickTitle: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  chipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  pressedChip: { opacity: 0.6 },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.body },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  clock: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
