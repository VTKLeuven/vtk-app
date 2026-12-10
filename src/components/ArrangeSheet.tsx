import { ChevronDown, ChevronUp, Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { t } from '../i18n';

export type ArrangeItem<K extends string> = { key: K; label: string; icon: LucideIcon };

/**
 * Een blad om een rij van Home te schikken (december 2026): elk item met een pijl
 * omhoog en omlaag. Met `hidden` kan je er ook weghalen en toevoegen (Snel naar);
 * zonder blijft alles staan en kies je enkel de volgorde (Voor jou).
 *
 * Pijlen en geen slepen: dat werkt in een blad zonder extra module, en ook met een
 * schermlezer.
 */
export function ArrangeSheet<K extends string>({
  visible,
  title,
  hint,
  items,
  hidden,
  minimum = 1,
  onChange,
  onReset,
  onClose,
}: {
  visible: boolean;
  title: string;
  hint?: string;
  /** Wat er staat, in volgorde. */
  items: ArrangeItem<K>[];
  /** Wat er kan bijkomen. Laat weg om enkel de volgorde te kiezen. */
  hidden?: ArrangeItem<K>[];
  /** Zoveel blijven er minstens staan. */
  minimum?: number;
  onChange: (keys: K[]) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const keys = items.map((item) => item.key);
  const move = (index: number, by: -1 | 1) => {
    const next = [...keys];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    onChange(next);
  };

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.list}>
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <View key={item.key} style={[styles.row, index > 0 && styles.divider]}>
              {hidden ? (
                <RoundButton
                  label={t(`${item.label} weghalen`, `Remove ${item.label}`)}
                  disabled={items.length <= minimum}
                  onPress={() => onChange(keys.filter((key) => key !== item.key))}
                >
                  <Minus color={COLORS.dangerInk} size={16} />
                </RoundButton>
              ) : null}
              <View style={styles.icon}>
                <Icon color={COLORS.ink} size={18} />
              </View>
              <Text style={styles.label} numberOfLines={1}>
                {item.label}
              </Text>
              <RoundButton
                label={t(`${item.label} hoger`, `Move ${item.label} up`)}
                disabled={index === 0}
                onPress={() => move(index, -1)}
              >
                <ChevronUp color={COLORS.ink} size={18} />
              </RoundButton>
              <RoundButton
                label={t(`${item.label} lager`, `Move ${item.label} down`)}
                disabled={index === items.length - 1}
                onPress={() => move(index, 1)}
              >
                <ChevronDown color={COLORS.ink} size={18} />
              </RoundButton>
            </View>
          );
        })}
      </View>

      {hidden && hidden.length > 0 ? (
        <>
          <Text style={styles.heading}>{t('Toevoegen', 'Add')}</Text>
          <View style={styles.list}>
            {hidden.map((item, index) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={t(`${item.label} toevoegen`, `Add ${item.label}`)}
                  onPress={() => onChange([...keys, item.key])}
                  style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <View style={[styles.round, styles.roundAdd]}>
                    <Plus color={COLORS.onSelected} size={16} />
                  </View>
                  <View style={styles.icon}>
                    <Icon color={COLORS.ink} size={18} />
                  </View>
                  <Text style={styles.label} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <Pressable accessibilityRole="button" onPress={onReset} hitSlop={8} style={({ pressed }) => [styles.reset, pressed && styles.pressed]}>
        <Text style={styles.resetText}>{t('Standaard terugzetten', 'Reset to default')}</Text>
      </Pressable>
    </Sheet>
  );
}

function RoundButton({
  label,
  disabled,
  onPress,
  children,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.round, disabled && styles.disabled, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { ...TYPE.small, color: COLORS.muted },
  heading: {
    marginTop: SPACING.lg,
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  list: { marginTop: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 10 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line2 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  label: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  round: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  roundAdd: { backgroundColor: COLORS.selected },
  disabled: { opacity: 0.3 },
  pressed: { opacity: 0.6 },
  reset: { marginTop: SPACING.lg, alignSelf: 'flex-start', paddingVertical: 6 },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
});
