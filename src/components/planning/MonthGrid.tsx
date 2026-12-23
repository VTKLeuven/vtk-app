import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { IS_EN, t } from '../../i18n';
import { monthWeeks, shiftMonth } from '../../planning/blok';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';

const WEEKDAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

/**
 * De maand als kaart, zoals in Kalender › Planning › Blok (december 2026). Ook de examens in
 * een groep tekenen ermee (14 december 2026): twee kalenders die er anders uitzagen, stoorde de
 * gebruiker. Wat onder een dag staat (een lijntje per examen, een aantal, de stipjes van je
 * taken), geeft wie de kalender gebruikt mee met `marks`.
 *
 * `month` is "2027-01". Vandaag staat op een geel rondje, de gekozen dag krijgt een rand.
 */
export function MonthGrid({
  month,
  today,
  selected,
  onMonth,
  onSelect,
  labelOf,
  marks,
  cellStyle,
  canPrev = true,
  canNext = true,
  right,
  footer,
}: {
  month: string;
  today: string;
  selected: string | null;
  onMonth: (month: string) => void;
  onSelect: (date: string) => void;
  /** Wat een schermlezer over die dag zegt. */
  labelOf: (date: string) => string;
  marks: (date: string, inMonth: boolean) => ReactNode;
  cellStyle?: (date: string) => StyleProp<ViewStyle>;
  canPrev?: boolean;
  canNext?: boolean;
  /** Iets naast de titel, zoals "30 examens". */
  right?: ReactNode;
  /** Onder de weken, in dezelfde kaart. */
  footer?: ReactNode;
}) {
  const weeks = monthWeeks(month);
  return (
    <View style={styles.card}>
      <View style={styles.monthHead}>
        <Text style={styles.monthTitle}>{`${MONTHS_LONG[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`}</Text>
        {right}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vorige maand', 'Previous month')}
          disabled={!canPrev}
          hitSlop={8}
          onPress={() => onMonth(shiftMonth(month, -1))}
          style={[styles.monthNav, !canPrev && styles.disabled]}
        >
          <ChevronLeft size={20} color={COLORS.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Volgende maand', 'Next month')}
          disabled={!canNext}
          hitSlop={8}
          onPress={() => onMonth(shiftMonth(month, 1))}
          style={[styles.monthNav, !canNext && styles.disabled]}
        >
          <ChevronRight size={20} color={COLORS.ink} />
        </Pressable>
      </View>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.weekRow}>
          {week.map((date) => {
            const inMonth = date.slice(0, 7) === month;
            const isToday = date === today;
            const isSelected = date === selected;
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={labelOf(date)}
                onPress={() => onSelect(date)}
                style={[styles.cell, cellStyle?.(date), isSelected && styles.cellSelected]}
              >
                <View style={[styles.dayNumber, isToday && styles.dayToday]}>
                  <Text style={[styles.dayText, !inMonth && styles.dayOutside, isToday && styles.dayTextToday]}>
                    {Number(date.slice(8, 10))}
                  </Text>
                </View>
                {marks(date, inMonth)}
              </Pressable>
            );
          })}
        </View>
      ))}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

/** Het lijntje van een examen onder een dag, zoals in je eigen blok. */
export function ExamBar({ color }: { color: string }) {
  return <View style={[styles.examBar, { backgroundColor: color }]} />;
}

/**
 * Hetzelfde lijntje, gesplitst in een stuk per kleur: in een groep, als meer mensen die dag
 * examen hebben. Hoogstens vier stukken, anders wordt elk stuk een stip.
 */
export function SplitExamBar({ colors, dim = false }: { colors: string[]; dim?: boolean }) {
  return (
    <View style={[styles.split, dim && styles.dim]}>
      {colors.slice(0, 4).map((color, index) => (
        <View key={index} style={[styles.splitPart, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  monthHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xs },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, flex: 1, textTransform: 'capitalize' },
  monthNav: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.25 },
  weekRow: { flexDirection: 'row', paddingHorizontal: 6 },
  weekday: { flex: 1, textAlign: 'center', ...TYPE.small, fontSize: 11.5, color: COLORS.muted, paddingVertical: 4 },
  cell: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    paddingTop: 4,
    gap: 2,
    borderRadius: 12,
    marginVertical: 1,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cellSelected: { borderColor: COLORS.ink },
  dayNumber: { minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dayToday: { backgroundColor: COLORS.yellow },
  dayText: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  dayTextToday: { color: COLORS.onYellow },
  dayOutside: { color: COLORS.line2 },
  examBar: { width: '72%', height: 5, borderRadius: 3 },
  split: { width: '72%', height: 5, flexDirection: 'row', gap: 2 },
  splitPart: { flex: 1, height: 5, borderRadius: 3 },
  dim: { opacity: 0.4 },
  footer: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, paddingBottom: SPACING.md },
});
