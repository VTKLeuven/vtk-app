import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { searchBurgieclanCourses } from '../../api/endpoints';
import { IS_EN, t } from '../../i18n';
import { dayDistance, monthWeeks, shiftMonth, type BlokView as Blok } from '../../planning/blok';
import { weekdayOf } from '../../planning/grid';
import { useApp } from '../../state/app';
import { COLORS, COURSE_COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';

/** Wat de bladen van de blokkalender delen: een vak, een dag en een aantal kiezen. */

export const WEEKDAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const WEEKDAYS_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
export const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export const longDay = (date: string) =>
  `${WEEKDAYS_LONG[weekdayOf(date)]} ${Number(date.slice(8, 10))} ${MONTHS_LONG[Number(date.slice(5, 7)) - 1]}`;
export const monthTitle = (month: string) => `${MONTHS_LONG[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const colourOf = (index: number) => COURSE_COLORS[index % COURSE_COLORS.length];

const TIME = /^([01]?\d|2[0-3])(?:[:.uh]([0-5]\d)|[uh])?$/i;

/** Een getypt uur: "9:00", "9.00", "9u00", "9u" en "9" worden "09:00"; leeg is geen uur. */
export function typedTime(text: string): { value: string | null; invalid: boolean } {
  const trimmed = text.trim();
  const match = TIME.exec(trimmed);
  return { value: match ? `${match[1].padStart(2, '0')}:${match[2] ?? '00'}` : null, invalid: trimmed !== '' && !match };
}

export type Picked = { key: string; label: string };

/**
 * Een vak kiezen: een van je eigen vakken (examens, taken, lessenrooster), een
 * vak uit de catalogus van Burgieclan, of gewoon een naam die je intypt. Zoals
 * de keuzelijst op Burgieclan, maar in de lijst eronder in plaats van in een
 * zwevend menu.
 */
export function CoursePicker({
  view,
  value,
  onChange,
  placeholder,
}: {
  view: Blok;
  value: Picked | null;
  onChange: (course: Picked | null) => void;
  placeholder: string;
}) {
  const { locale } = useApp();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  // Wat de catalogus antwoordde, samen met de vraag: een antwoord op een oudere vraag telt niet.
  const [result, setResult] = useState<{ query: string; courses: Picked[] }>({ query: '', courses: [] });
  const typed = query.trim().replace(/\s+/g, ' ');
  const found = result.query === typed ? result.courses : [];

  useEffect(() => {
    if (typed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchBurgieclanCourses(locale, typed, controller.signal)
        .then((answer) =>
          setResult({ query: typed, courses: answer.courses.slice(0, 5).map((c) => ({ key: `course:${c.id}`, label: c.name })) }),
        )
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed, locale]);

  if (value) {
    const own = view.course(value.key);
    return (
      <View style={styles.picked}>
        <View style={[styles.swatchSmall, { backgroundColor: own ? colourOf(own.colour) : COLORS.line2 }]} />
        <Text style={styles.pickedText} numberOfLines={2}>
          {value.label}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t(`${value.label} wissen`, `Clear ${value.label}`)} hitSlop={8} onPress={() => onChange(null)}>
          <X size={16} color={COLORS.muted} />
        </Pressable>
      </View>
    );
  }

  const needle = typed.toLowerCase();
  const own = view.options.filter((o) => !needle || o.label.toLowerCase().includes(needle)).slice(0, needle ? 5 : 8);
  // Een vak dat je al hebt, staat er niet nog eens bij uit de catalogus.
  const catalogue = found.filter((c) => !view.options.some((o) => o.key === c.key || o.label.trim().toLowerCase() === c.label.trim().toLowerCase()));
  const exact = [...own, ...catalogue].some((o) => o.label.toLowerCase() === needle);
  const open = focused || typed.length > 0;

  return (
    <View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        autoCorrect={false}
        style={styles.input}
        accessibilityLabel={t('Vak', 'Course')}
      />
      {open && (own.length > 0 || catalogue.length > 0 || typed) ? (
        <View style={styles.suggestions}>
          {own.map((o) => (
            <Suggestion key={o.key} label={o.label} colour={view.course(o.key) ? colourOf(view.course(o.key)!.colour) : COLORS.line2} onPress={() => onChange(o)} />
          ))}
          {catalogue.map((o) => (
            <Suggestion key={o.key} label={o.label} onPress={() => onChange(o)} />
          ))}
          {typed && !exact ? (
            <Suggestion label={t(`‘${typed}’ als eigen vak`, `‘${typed}’ as your own course`)} onPress={() => onChange({ key: `name:${typed}`, label: typed })} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Suggestion({ label, colour, onPress }: { label: string; colour?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
      <View style={[styles.swatchSmall, { backgroundColor: colour ?? COLORS.line2 }]} />
      <Text style={styles.suggestionText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Een dag kiezen in een blad: de gekozen dag als veld, en een tik klapt de maand open.
 * Je ziet er ook je examens en vrije dagen, want daar plan je rond.
 */
export function DayField({
  view,
  value,
  onChange,
  min,
  label,
  startOpen = false,
}: {
  view: Blok;
  /** `null`: nog niets gekozen. */
  value: string | null;
  onChange: (date: string) => void;
  /** De eerste dag die je mag kiezen. */
  min?: string;
  label: string;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [month, setMonth] = useState((value ?? min ?? view.today).slice(0, 7));
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? longDay(value) : t('nog niet gekozen', 'not chosen yet')}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          if (value) setMonth(value.slice(0, 7));
          setOpen(!open);
        }}
        style={({ pressed }) => [styles.picked, pressed && styles.pressed]}
      >
        <CalendarDays size={16} color={COLORS.muted} />
        <Text style={styles.pickedText}>
          {value ? capital(longDay(value)) : t('Kies de dag', 'Choose the day')}
          {value ? <Text style={styles.distance}>{`  ${dayDistance(value, view.today)}`}</Text> : null}
        </Text>
        <View style={open ? styles.flipped : null}>
          <ChevronDown size={18} color={COLORS.muted} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.month}>
          <View style={styles.monthHead}>
            <Text style={styles.monthTitle}>{capital(monthTitle(month))}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Vorige maand', 'Previous month')} hitSlop={6} onPress={() => setMonth(shiftMonth(month, -1))} style={styles.monthNav}>
              <ChevronLeft size={19} color={COLORS.ink} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Volgende maand', 'Next month')} hitSlop={6} onPress={() => setMonth(shiftMonth(month, 1))} style={styles.monthNav}>
              <ChevronRight size={19} color={COLORS.ink} />
            </Pressable>
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={styles.weekday}>
                {day}
              </Text>
            ))}
          </View>
          {monthWeeks(month).map((week) => (
            <View key={week[0]} style={styles.week}>
              {week.map((date) => {
                const day = view.day(date);
                const off = min !== undefined && date < min;
                const chosen = date === value;
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen, disabled: off }}
                    accessibilityLabel={[longDay(date), day.free ? t('vrije dag', 'day off') : null, day.exams.length > 0 ? t('examen', 'exam') : null]
                      .filter(Boolean)
                      .join(', ')}
                    disabled={off}
                    onPress={() => {
                      onChange(date);
                      setOpen(false);
                    }}
                    style={styles.cell}
                  >
                    <View style={[styles.day, date === view.today && styles.dayToday, chosen && styles.dayChosen]}>
                      <Text
                        style={[
                          styles.dayText,
                          (off || date.slice(0, 7) !== month) && styles.dayOff,
                          date === view.today && styles.dayTextToday,
                          chosen && styles.dayTextChosen,
                        ]}
                      >
                        {Number(date.slice(8, 10))}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.mark,
                        day.exams.length > 0
                          ? { backgroundColor: colourOf(view.course(day.exams[0].subject)?.colour ?? 0) }
                          : day.free
                            ? styles.markFree
                            : null,
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Een aantal met min en plus. */
export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  format = String,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Hoe de waarde er staat, bijvoorbeeld als "3u 15". */
  format?: (value: number) => string;
  onChange: (next: number) => void;
}) {
  return (
    <View
      style={styles.stepper}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => onChange(Math.min(max, Math.max(min, value + (event.nativeEvent.actionName === 'increment' ? step : -step))))}
    >
      <Text style={styles.stepperLabel}>{label}</Text>
      <Pressable disabled={value <= min} hitSlop={6} onPress={() => onChange(Math.max(min, value - step))} style={({ pressed }) => [styles.step, value <= min && styles.disabled, pressed && styles.pressed]}>
        <Minus size={16} color={COLORS.strong} />
      </Pressable>
      <Text style={[styles.stepperValue, format !== String && styles.stepperWide]}>{format(value)}</Text>
      <Pressable disabled={value >= max} hitSlop={6} onPress={() => onChange(Math.min(max, value + step))} style={({ pressed }) => [styles.step, value >= max && styles.disabled, pressed && styles.pressed]}>
        <Plus size={16} color={COLORS.strong} />
      </Pressable>
    </View>
  );
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const styles = StyleSheet.create({
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.35 },
  input: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    ...TYPE.body,
    color: COLORS.ink,
  },
  swatchSmall: { width: 10, height: 10, borderRadius: 3 },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  pickedText: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  suggestions: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.md, minHeight: 42, borderTopWidth: 1, borderTopColor: COLORS.line },
  suggestionText: { ...TYPE.small, fontSize: 14, color: COLORS.ink, flex: 1 },

  distance: { ...TYPE.small, color: COLORS.muted },
  flipped: { transform: [{ rotate: '180deg' }] },
  month: { marginTop: 4, padding: SPACING.sm, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line2 },
  monthHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACING.sm },
  monthTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  monthNav: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', ...TYPE.small, fontSize: 11.5, color: COLORS.muted, paddingBottom: 4 },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  dayToday: { backgroundColor: COLORS.yellow },
  dayChosen: { backgroundColor: COLORS.selected },
  dayText: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  dayOff: { color: COLORS.line2 },
  dayTextToday: { color: COLORS.onYellow },
  dayTextChosen: { color: COLORS.onSelectedAccent },
  mark: { width: 16, height: 4, borderRadius: 2 },
  markFree: { backgroundColor: COLORS.line2 },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 48 },
  stepperLabel: { ...TYPE.body, flex: 1, color: COLORS.ink },
  stepperValue: { minWidth: 26, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  stepperWide: { minWidth: 64 },
  step: { width: 38, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
});
