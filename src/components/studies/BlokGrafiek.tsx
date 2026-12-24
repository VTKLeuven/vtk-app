import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Card } from '../ui';

/** De grafieken van Statistieken. Elke toont één reeks, dus één kleur en geen legende. */

/** `title` is wat er bij een tik bovenaan staat, `label` wat onder de balk past. */
export type Bar = { key: string; title: string; label?: string; seconds: number };

/** Staande balken. Een tik toont de waarde; tot dan staat de hoogste er. */
export function BarCard({
  title,
  bars,
  format = formatSpan,
}: {
  title: string;
  bars: Bar[];
  /** Hoe een waarde gelezen wordt; standaard een duur. */
  format?: (value: number) => string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const best = bars.reduce((top, bar) => (bar.seconds > top.seconds ? bar : top), bars[0]);
  if (!best || best.seconds === 0) return null;
  const shown = bars.find((bar) => bar.key === picked) ?? best;
  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.value} numberOfLines={1}>
          {shown.title}, <Text style={styles.strong}>{format(shown.seconds)}</Text>
        </Text>
      </View>
      <View style={[styles.bars, { gap: bars.length > 14 ? 2 : SPACING.sm }]}>
        {bars.map((bar) => (
          <Pressable
            key={bar.key}
            accessibilityRole="button"
            accessibilityLabel={`${bar.title}, ${format(bar.seconds)}`}
            accessibilityState={{ selected: bar.key === shown.key }}
            onPress={() => setPicked(bar.key)}
            style={styles.column}
          >
            <View
              style={[
                styles.bar,
                bar.seconds === 0 && styles.zero,
                bar.key === shown.key && styles.barOn,
                { height: bar.seconds === 0 ? 2 : Math.max(4, Math.round((bar.seconds / best.seconds) * CHART)) },
              ]}
            />
          </Pressable>
        ))}
      </View>
      <View style={[styles.labels, { gap: bars.length > 14 ? 2 : SPACING.sm }]} accessible={false} importantForAccessibility="no-hide-descendants">
        {bars.map((bar) => (
          <View key={bar.key} style={styles.labelBox}>
            {/* Breder dan zijn balk: bij 24 uren staat er maar om de zes een. */}
            {bar.label ? (
              <Text style={styles.label} numberOfLines={1}>
                {bar.label}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Liggende balken met de naam erbij, voor de vakken. */
export type CourseRow = {
  label: string;
  seconds: number;
  /** Een regel onder de naam. */
  detail?: string;
  /** Een examen met meerdere vakken: hoelang je aan elk zat. */
  parts?: { label: string; seconds: number }[];
};

export function RowsCard({ title, rows }: { title: string; rows: CourseRow[] }) {
  const best = Math.max(1, ...rows.map((row) => row.seconds));
  const total = Math.max(
    1,
    rows.reduce((sum, row) => sum + row.seconds, 0),
  );
  if (rows.length === 0) return null;
  return (
    <Card>
      <Text style={styles.title}>{title}</Text>
      {rows.map((row) => (
        <View key={row.label} style={styles.row} accessible accessibilityLabel={[row.label, formatSpan(row.seconds), row.detail, ...(row.parts ?? []).map((part) => `${part.label} ${formatSpan(part.seconds)}`)].filter(Boolean).join(', ')}>
          <View style={styles.rowHead}>
            <Text style={styles.rowName} numberOfLines={1}>
              {row.label}
            </Text>
            <Text style={styles.value}>
              <Text style={styles.strong}>{formatSpan(row.seconds)}</Text>
              {`  ${Math.round((row.seconds / total) * 100)}%`}
            </Text>
          </View>
          {row.detail ? <Text style={styles.detail}>{row.detail}</Text> : null}
          <View style={styles.track}>
            <View style={[styles.fill, { width: row.seconds === 0 ? 0 : `${Math.max(1, (row.seconds / best) * 100)}%` }]} />
          </View>
          {(row.parts ?? []).map((part) => (
            <View key={part.label} style={styles.part}>
              <Text style={[styles.detail, styles.partName]} numberOfLines={1}>
                {part.label}
              </Text>
              <Text style={styles.detail}>{formatSpan(part.seconds)}</Text>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

/** De vier stappen van de jaarkalender: meer tijd is dezelfde kleur, voller. */
const STEPS = [0.25, 0.5, 0.75, 1];

/** Elke dag van het academiejaar, een rij per maand. `today`: dagen daarna blijven leeg. */
export function YearCard({ days, monthName, today }: { days: { date: string; seconds: number }[]; monthName: (month: string) => string; today: string }) {
  const past = days.filter((day) => day.date <= today);
  const best = past.reduce((top, day) => (day.seconds > top.seconds ? day : top), past[0]);
  if (!best || best.seconds === 0) return null;
  const months = [...new Set(past.map((day) => day.date.slice(0, 7)))];
  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.title}>{t('Elke dag', 'Every day')}</Text>
        <View style={styles.scale} accessible={false} importantForAccessibility="no-hide-descendants">
          <Text style={styles.label}>{t('minder', 'less')}</Text>
          {STEPS.map((step) => (
            <View key={step} style={[styles.scaleCell, styles.cellOn, { opacity: step }]} />
          ))}
          <Text style={styles.label}>{t('meer', 'more')}</Text>
        </View>
      </View>
      {months.map((month) => {
        const theirs = past.filter((day) => day.date.startsWith(month));
        const total = theirs.reduce((sum, day) => sum + day.seconds, 0);
        return (
          <View key={month} style={styles.month} accessible accessibilityLabel={`${monthName(month)}, ${formatSpan(total)}`}>
            <Text style={styles.monthName}>{monthName(month)}</Text>
            {Array.from({ length: 31 }, (_, index) => {
              const day = theirs.find((entry) => Number(entry.date.slice(8)) === index + 1);
              const step = day && day.seconds > 0 ? STEPS[Math.min(STEPS.length - 1, Math.ceil((day.seconds / best.seconds) * STEPS.length) - 1)] : null;
              return (
                <View key={index} style={[styles.cell, day && styles.cellOff]}>
                  {step ? <View style={[styles.cellFill, styles.cellOn, { opacity: step }]} /> : null}
                </View>
              );
            })}
          </View>
        );
      })}
    </Card>
  );
}

const CHART = 120;

const styles = StyleSheet.create({
  part: { flexDirection: 'row', gap: SPACING.md, paddingLeft: SPACING.md },
  partName: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.md, marginBottom: SPACING.md },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  value: { ...TYPE.small, flexShrink: 1, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  strong: { fontFamily: FONTS.semibold, color: COLORS.strong },
  bars: { flexDirection: 'row', height: CHART, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.line2 },
  // De hele kolom is het raakvlak, niet enkel de balk.
  column: { flex: 1, height: CHART, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '100%', maxWidth: 28, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: COLORS.strong },
  barOn: { backgroundColor: COLORS.yellowDeep },
  zero: { backgroundColor: COLORS.line2 },
  labels: { flexDirection: 'row', height: 18, marginTop: 4 },
  labelBox: { flex: 1, alignItems: 'center', overflow: 'visible' },
  label: { ...TYPE.small, fontSize: 11, lineHeight: 15, minWidth: 30, textAlign: 'center', color: COLORS.muted },
  row: { gap: 6, marginTop: SPACING.md },
  detail: { ...TYPE.small, color: COLORS.muted },
  rowHead: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING.md },
  rowName: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  track: { height: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.strong },
  scale: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  scaleCell: { width: 10, height: 10, borderRadius: 2 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 3 },
  monthName: { ...TYPE.small, fontSize: 11, width: 30, color: COLORS.muted },
  cell: { flex: 1, aspectRatio: 1, borderRadius: 2, overflow: 'hidden' },
  cellOff: { backgroundColor: COLORS.paper2 },
  cellOn: { backgroundColor: COLORS.strong },
  cellFill: { flex: 1 },
});
