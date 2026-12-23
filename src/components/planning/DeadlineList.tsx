import { Check, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppPlanning, AppPlanningItem } from '../../api/contract';
import { t } from '../../i18n';
import { dayDistance } from '../../planning/blok';
import { shortDay } from '../../planning/grid';
import { COLORS, FONTS, PLANNING, SPACING, TYPE } from '../../theme/tokens';
import { CardList, SectionHeading } from '../ui';

/** Zoveel staan er voor "Toon alle". */
const SHOWN = 4;

/** Wat nog open staat, het vroegste eerst; ook wat al voorbij is, zoals op Burgieclan. */
export function openItems(planning: AppPlanning): AppPlanningItem[] {
  return planning.items
    .filter((item) => !item.done)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '24:00').localeCompare(b.time ?? '24:00'));
}

/**
 * Je deadlines en verplichte sessies over al je vakken heen, bovenaan Per vak (december
 * 2026). In de week staan ze enkel op hun eigen dag, dus wat er over drie weken komt, zag je
 * nergens. Een vinkje haalt er een uit de lijst; een tik opent de details.
 */
export function DeadlineList({
  planning,
  today,
  busy,
  onAdd,
  onOpen,
  onDone,
}: {
  planning: AppPlanning;
  today: string;
  busy: boolean;
  onAdd: () => void;
  onOpen: (id: string) => void;
  onDone: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const items = openItems(planning);
  const shown = all ? items : items.slice(0, SHOWN);
  return (
    <View style={styles.root}>
      <SectionHeading
        right={
          <Pressable accessibilityRole="button" accessibilityLabel={t('Deadline toevoegen', 'Add deadline')} hitSlop={12} onPress={onAdd} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
            <Plus size={15} color={COLORS.ink} />
            <Text style={styles.addText}>{t('Toevoegen', 'Add')}</Text>
          </Pressable>
        }
      >
        Deadlines
      </SectionHeading>
      {items.length === 0 ? (
        <Text style={styles.empty}>
          {t('Niets open. Zet hier een verslag, een project of een verplicht labo; het komt ook in je week en op Burgieclan.', 'Nothing open. Add a report, a project or a mandatory lab; it also shows up in your week and on Burgieclan.')}
        </Text>
      ) : (
        <CardList inset={0}>
          {shown.map((item) => {
            const late = item.date < today;
            const day = `${shortDay(item.date)}${item.time ? ` ${item.time}` : ''}`;
            return (
              <View key={item.id} style={styles.row}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: false, disabled: busy }}
                  accessibilityLabel={t(`${item.title} afvinken`, `Check off ${item.title}`)}
                  disabled={busy}
                  onPress={() => onDone(item.id)}
                  style={styles.checkHit}
                >
                  {({ pressed }) => (
                    <View style={[styles.check, late && styles.checkLate]}>{pressed ? <Check size={13} color={COLORS.muted} strokeWidth={3} /> : null}</View>
                  )}
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => onOpen(item.id)} style={({ pressed }) => [styles.body, pressed && styles.pressed]}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.meta}>
                    {item.kind === 'mandatory' ? t('Verplicht, ', 'Mandatory, ') : ''}
                    {item.subjectLabel}
                  </Text>
                  <Text style={[styles.meta, late && styles.late]}>
                    {day}, {dayDistance(item.date, today)}
                  </Text>
                </Pressable>
              </View>
            );
          })}
          {items.length > SHOWN ? (
            <Pressable key="alle" accessibilityRole="button" onPress={() => setAll(!all)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
              <Text style={styles.addText}>{all ? t('Toon minder', 'Show less') : t(`Toon alle ${items.length}`, `Show all ${items.length}`)}</Text>
            </Pressable>
          ) : null}
        </CardList>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm },
  pressed: { opacity: 0.6 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  empty: { ...TYPE.small, color: COLORS.body },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  checkHit: { width: 48, minHeight: 48, alignItems: 'center', paddingTop: 13 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLate: { borderColor: PLANNING.catchupFill, borderWidth: 2 },
  body: { flex: 1, paddingVertical: 12, paddingRight: SPACING.lg, gap: 1 },
  title: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  meta: { ...TYPE.small, color: COLORS.muted },
  late: { color: PLANNING.catchupText, fontFamily: FONTS.medium },
  more: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
});
