import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { COLORS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';
import { IconButton } from './IconButton';

/**
 * Een aantal kiezen: min, het getal, plus.
 *
 * De twee knoppen zijn 44 bij 44, want dat is de kleinste maat die een duim
 * betrouwbaar raakt. Ze krijgen allebei een `accessibilityLabel` met de naam van
 * het item erin: zonder dat hoort een screenreader twintig keer "plus" zonder te
 * weten waarvan.
 *
 * In Glas (eind november 2026) zijn het de ronde knoppen van de inhoud
 * (`IconButton`): een navy waas met een navy icoon, en gedempt wanneer ze niet
 * meer kunnen. Geen geel: dat is voor de ene knop die bestelt.
 */
export function Stepper({
  value,
  onChange,
  max,
  label,
  disabled = false,
}: {
  value: number;
  onChange: (next: number) => void;
  /** Bovengrens; bereikt betekent dat plus niet meer kan. */
  max: number;
  /** Waar dit aantal over gaat, voor de screenreader. */
  label: string;
  disabled?: boolean;
}) {
  const canRemove = !disabled && value > 0;
  const canAdd = !disabled && value < max;

  return (
    <View style={styles.root}>
      <IconButton
        icon={Minus}
        accessibilityLabel={t(`Eén minder: ${label}`, `One fewer: ${label}`)}
        disabled={!canRemove}
        onPress={() => onChange(value - 1)}
      />

      <Text style={styles.value} accessibilityLabel={t(`${value} maal ${label}`, `${value} times ${label}`)}>
        {value}
      </Text>

      <IconButton
        icon={Plus}
        accessibilityLabel={t(`Eén meer: ${label}`, `One more: ${label}`)}
        disabled={!canAdd}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  value: {
    ...TYPE.headline,
    color: COLORS.ink,
    minWidth: 28,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
