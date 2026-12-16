import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { CardList } from '../ui';

/**
 * De vier kamers van Blokken (16 december 2026, "A, ronde 2" uit
 * https://claude.ai/artifact/SPibTXmHTqTLqo6cdX9335): Bouwen, Groep, Leuven en Jij. Elke
 * functie van samen blokken staat in precies één kamer, en de kamer heeft een naam.
 *
 * **De kamers zijn woorden met een streep eronder, geen pillen.** De pillen in de gele kop
 * zijn Studies; stonden de kamers er als tweede pillenbalk onder, en daaronder nog eens
 * Timer, Stopwatch en Pomodoro, dan las je drie gelijke balken. Dat vond de gebruiker te
 * heftig. Zet in een kamer dus geen derde balk: een keuze die zelden verandert, wordt een
 * kleine pil met een blad (`ScopeMenu`).
 */
export type Room = 'bouwen' | 'groep' | 'leuven' | 'jij';

const ROOM_PREF = 'blok.kamer';
const ROOMS: Room[] = ['bouwen', 'groep', 'leuven', 'jij'];

/** De kamer waar je laatst was, zodat terugkomen in Blokken je daar terugzet. */
export function savedRoom(): Room {
  const room = getPref(ROOM_PREF);
  return ROOMS.includes(room as Room) ? (room as Room) : 'bouwen';
}

export function saveRoom(room: Room): void {
  setPref(ROOM_PREF, room);
}

const ROOM_LABELS: Record<Room, string> = {
  bouwen: t('Bouwen', 'Build'),
  groep: t('Groep', 'Group'),
  leuven: t('Leuven', 'Leuven'),
  jij: t('Jij', 'You'),
};

/**
 * De kamers als woorden, met een streep onder de kamer die open staat. `live` krijgt een geel
 * bolletje: zo zie je in een andere kamer dat je werf nog loopt.
 */
export function RoomBar({ value, onChange, live = null }: { value: Room; onChange: (next: Room) => void; live?: Room | null }) {
  return (
    <View style={styles.rooms} accessibilityRole="tablist">
      {ROOMS.map((room) => {
        const active = room === value;
        return (
          <Pressable
            key={room}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={room === live ? t(`${ROOM_LABELS[room]}, je werf loopt`, `${ROOM_LABELS[room]}, your session is running`) : undefined}
            onPress={() => onChange(room)}
            hitSlop={{ top: 8, bottom: 4 }}
            style={[styles.room, active && styles.roomOn]}
          >
            <View style={styles.roomLabel}>
              <Text style={[styles.roomText, active && styles.roomTextOn]} numberOfLines={1}>
                {ROOM_LABELS[room]}
              </Text>
              {room === live ? <View style={styles.liveDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** De hoofdstukken van een kamer (de groep): kleine pillen die afbreken, op papier. */
export function ChapterChips<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.chips} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.chip, active && styles.chipOn, pressed && !active && styles.pressed]}
          >
            <Text style={[styles.chipText, active && styles.chipTextOn]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Een keuze die zelden verandert (dag, week, maand of blok) als kleine witte pil met een
 * pijltje, in plaats van een balk over de hele breedte. Een tik opent een blad met de opties.
 */
export function ScopeMenu<T extends string>({
  value,
  options,
  onChange,
  title,
  style,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  title: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const current = options.find((option) => option.value === value) ?? options[0];
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`${title}: ${current?.label ?? ''}. Tik om te wijzigen`, `${title}: ${current?.label ?? ''}. Tap to change`)}
        onPress={() => {
          setOpened(true);
          setOpen(true);
        }}
        hitSlop={8}
        style={({ pressed }) => [styles.menu, style, pressed && styles.pressed]}
      >
        <Text style={styles.menuText} numberOfLines={1}>
          {current?.label}
        </Text>
        <ChevronDown color={COLORS.strong} size={15} />
      </Pressable>
      {/* Blijft getekend, zodat het blad ook wegschuift in plaats van te verdwijnen. */}
      {opened ? (
        <Sheet visible={open} title={title} onClose={() => setOpen(false)}>
          <CardList>
            {options.map((option) => {
              const active = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => {
                    setOpen(false);
                    if (!active) onChange(option.value);
                  }}
                  style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                >
                  <Text style={[styles.optionText, active && styles.optionTextOn]}>{option.label}</Text>
                  {active ? <Check color={COLORS.strong} size={19} /> : null}
                </Pressable>
              );
            })}
          </CardList>
        </Sheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  rooms: {
    flexDirection: 'row',
    gap: SPACING.xl,
    paddingHorizontal: SPACING.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line2,
  },
  room: { paddingTop: SPACING.md, paddingBottom: 10, borderBottomWidth: 3, borderBottomColor: 'transparent', marginBottom: -StyleSheet.hairlineWidth },
  roomOn: { borderBottomColor: COLORS.strong },
  roomLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.yellowDeep },
  roomText: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.muted },
  roomTextOn: { color: COLORS.strong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 13, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  chipOn: { backgroundColor: COLORS.selected },
  chipText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  chipTextOn: { color: COLORS.onSelectedAccent },
  menu: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 32,
    paddingLeft: 12,
    paddingRight: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
  },
  menuText: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.strong },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: SPACING.sm },
  optionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.body },
  optionTextOn: { color: COLORS.strong },
  pressed: { opacity: 0.6 },
});
