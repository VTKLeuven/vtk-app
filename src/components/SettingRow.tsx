import { ChevronRight, Minus, Plus, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { clockOf } from '../format';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CardList, SectionHeading } from './ui';
import { Toggle } from './Toggle';

/**
 * Een groep instellingen: een kop en één witte kaart met rijen. Overal dezelfde
 * vorm, zodat je op elk scherm met instellingen op dezelfde plaats zoekt: links wat
 * het is, rechts wat er nu staat.
 */
export function SettingGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? <SectionHeading>{title}</SectionHeading> : null}
      <CardList inset={0}>{children}</CardList>
    </View>
  );
}

/** Zo'n waarde ("Uit", "Donker") blijft altijd heel; het label gaat dan over twee regels. */
const SHORT = 8;

/** Eén instelling die iets opent: een blad om te kiezen, of een scherm. `value` is wat er nu staat. */
export function SettingRow({
  icon: Icon,
  label,
  hint,
  value,
  danger = false,
  onPress,
}: {
  icon?: LucideIcon;
  label: string;
  hint?: string;
  value?: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {Icon ? <RowIcon icon={Icon} danger={danger} /> : null}
      <View style={styles.text}>
        <Text style={[styles.label, danger && styles.danger]}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {value ? (
        <Text style={[styles.value, value.length <= SHORT && styles.fixed]} numberOfLines={2}>
          {value}
        </Text>
      ) : null}
      <ChevronRight color={COLORS.muted} size={18} style={styles.fixed} />
    </Pressable>
  );
}

/** Eén instelling die aan of uit staat. */
export function SettingSwitch({
  icon: Icon,
  label,
  hint,
  value,
  onChange,
}: {
  icon?: LucideIcon;
  label: string;
  hint?: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      {Icon ? <RowIcon icon={Icon} /> : null}
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <Toggle
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onValueChange={onChange}
      />
    </View>
  );
}

/** Eén instelling met een uur, per halfuur vroeger of later. Minuten na middernacht. */
export function SettingTime({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (next: number) => void }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, styles.text]}>{label}</Text>
      <TimeStepper value={value} min={min} max={max} onChange={onChange} />
    </View>
  );
}

const STEP = 30;

export function TimeStepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (next: number) => void }) {
  const shift = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Een halfuur vroeger', 'Half an hour earlier')}
        accessibilityState={{ disabled: value <= min }}
        disabled={value <= min}
        hitSlop={6}
        onPress={() => shift(-STEP)}
        style={[styles.step, value <= min && styles.stepOff]}
      >
        <Minus color={COLORS.strong} size={16} />
      </Pressable>
      <Text style={styles.clock} accessibilityLiveRegion="polite">
        {clockOf(value)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Een halfuur later', 'Half an hour later')}
        accessibilityState={{ disabled: value >= max }}
        disabled={value >= max}
        hitSlop={6}
        onPress={() => shift(STEP)}
        style={[styles.step, value >= max && styles.stepOff]}
      >
        <Plus color={COLORS.strong} size={16} />
      </Pressable>
    </View>
  );
}

function RowIcon({ icon: Icon, danger = false }: { icon: LucideIcon; danger?: boolean }) {
  return (
    <View style={styles.icon}>
      <Icon color={danger ? COLORS.dangerInk : COLORS.strong} size={18} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
  },
  pressed: { opacity: 0.6 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  // Een lange waarde wijkt voor het label: wat het is, is belangrijker dan wat er staat.
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', gap: 2 },
  label: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.ink },
  fixed: { flexShrink: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  step: { width: 34, height: 34, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  stepOff: { opacity: 0.35 },
  clock: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
  danger: { color: COLORS.dangerInk },
  hint: { ...TYPE.small, color: COLORS.muted },
  value: { ...TYPE.small, fontSize: 14, color: COLORS.muted, flexShrink: 4, maxWidth: '50%', textAlign: 'right' },
});
