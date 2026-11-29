import { Check, RotateCcw, Undo2, Users, X } from 'lucide-react-native';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { FONTS, RADIUS, SCANNER, SPACING, TICKET_COLORS, TYPE } from '../../theme/tokens';
import type { ScanHistoryItem } from '../../scanner/types';
import { t } from '../../i18n';

const clockFormat = new Intl.DateTimeFormat('nl-BE', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Aanwezigen en de tellers van deze sessie aan deze ingang. */
export function ScanCounters({
  counts,
  stats,
}: {
  counts: { accepted: number; duplicate: number; rejected: number };
  stats: { checkedIn?: number; total?: number };
}) {
  const checkedIn = stats.checkedIn ?? 0;
  const total = stats.total ?? 0;
  const ratio = total > 0 ? Math.min(1, checkedIn / total) : 0;

  return (
    <View style={styles.counters}>
      <View style={styles.presentRow}>
        <Users size={16} color={SCANNER.textMuted} />
        <Text style={styles.presentLabel}>{t('Aanwezig', 'Present')}</Text>
        <Text style={styles.presentValue}>
          {checkedIn}
          <Text style={styles.presentTotal}> / {total}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
      </View>
      <View style={styles.countRow}>
        <Counter label={t('Aanvaard', 'Accepted')} value={counts.accepted} color={SCANNER.countAccepted} />
        <Counter label={t('Dubbel', 'Duplicate')} value={counts.duplicate} color={SCANNER.countDuplicate} />
        <Counter label={t('Geweigerd', 'Rejected')} value={counts.rejected} color={SCANNER.countRejected} />
      </View>
    </View>
  );
}

function Counter({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.counter}>
      <Text style={[styles.counterValue, { color }]}>{value}</Text>
      <Text style={styles.counterLabel}>{label}</Text>
    </View>
  );
}

/**
 * Eén regel uit het scanlogboek van dit toestel. `memo`, want deze lijst wordt
 * bij elke scan opnieuw getekend en groeit tot vijftig rijen.
 */
export const HistoryRow = memo(function HistoryRow({
  item,
  reversing,
  onReverse,
}: {
  item: ScanHistoryItem;
  reversing: boolean;
  onReverse: (item: ScanHistoryItem) => void;
}) {
  const tint =
    item.kind === 'accepted'
      ? SCANNER.countAccepted
      : item.kind === 'duplicate'
        ? SCANNER.countDuplicate
        : item.kind === 'reversed'
          ? SCANNER.countReversed
          : SCANNER.countRejected;
  const Icon = item.kind === 'accepted' ? Check : item.kind === 'reversed' ? RotateCcw : X;

  return (
    <View style={styles.historyRow}>
      <View style={[styles.historyIcon, { backgroundColor: `${tint}22` }]}>
        <Icon size={15} color={tint} />
      </View>
      <View style={styles.historyBody}>
        <Text style={styles.historyName} numberOfLines={1}>
          {item.attendeeName ?? item.code}
        </Text>
        <Text style={styles.historyMeta} numberOfLines={1}>
          {clockFormat.format(new Date(item.scannedAt))} · {item.message}
          {item.typeName ? ` · ${item.typeName}` : ''}
        </Text>
      </View>
      {item.typeColor && item.kind === 'accepted' ? (
        <View style={[styles.typePin, { backgroundColor: TICKET_COLORS[item.typeColor] }]} />
      ) : null}
      {item.kind === 'accepted' && item.scanId ? (
        <Pressable
          onPress={() => onReverse(item)}
          disabled={reversing}
          hitSlop={8}
          style={({ pressed }) => pressed && styles.pressed}
          accessibilityRole="button"
          accessibilityLabel={t(`Check-in terugdraaien: ${item.attendeeName ?? item.code}`, `Undo check-in: ${item.attendeeName ?? item.code}`)}
        >
          {reversing ? (
            <ActivityIndicator size="small" color={SCANNER.textMuted} />
          ) : (
            <Undo2 size={17} color={SCANNER.textMuted} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  counters: { gap: SPACING.sm, padding: SPACING.lg },
  presentRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  presentLabel: { ...TYPE.footnote, flex: 1, fontFamily: FONTS.semibold, color: SCANNER.textMuted },
  presentValue: { ...TYPE.title3, fontFamily: FONTS.bold, color: SCANNER.text, fontVariant: ['tabular-nums'] },
  // Genest in het getal: enkel de maat van `subhead`, zonder eigen regelhoogte.
  presentTotal: { fontFamily: TYPE.subhead.fontFamily, fontSize: TYPE.subhead.fontSize, color: SCANNER.textMuted },
  // De voortgang in navy (in het donker wit), de kleur van wat je aantikt; niet geel.
  track: { height: 6, borderRadius: RADIUS.pill, backgroundColor: SCANNER.field, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: SCANNER.accent },
  countRow: { flexDirection: 'row', gap: SPACING.sm },
  counter: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: SCANNER.field,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.sm,
  },
  counterValue: { ...TYPE.title3, fontFamily: FONTS.bold, fontVariant: ['tabular-nums'] },
  counterLabel: { ...TYPE.caption2, fontFamily: FONTS.regular, color: SCANNER.textMuted },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: 10,
    paddingHorizontal: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: SCANNER.line,
  },
  historyIcon: { width: 28, height: 28, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  historyBody: { flex: 1 },
  historyName: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: SCANNER.text },
  historyMeta: { ...TYPE.footnote, color: SCANNER.textMuted },
  typePin: { width: 10, height: 10, borderRadius: RADIUS.pill },
  pressed: { opacity: 0.7 },
});
