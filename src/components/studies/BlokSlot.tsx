import { ChevronRight, Lock, LockOpen } from 'lucide-react-native';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { AppStudyOverview } from '../../api/contract';
import { t } from '../../i18n';
import { COLORS, FONTS, SPACING } from '../../theme/tokens';

export const CANNOT_LOCK = t(
  'Enkel tijd met je apps op slot telt in de ranglijst, en deze versie van de app kan dat niet. Werk ze bij.',
  'Only time with your apps locked counts on the leaderboard, and this version of the app cannot do that. Update it.',
);

/** Of de ranglijst nu enkel tijd met slot telt; de server beslist dat en rekent zelf. */
export function lockRequired(overview: AppStudyOverview): boolean {
  return Boolean(overview.lockRequiredFrom && overview.lockRequiredFrom <= overview.now);
}

/** De regel met het slotje, met een pijltje wanneer je er iets aan kan veranderen. */
export function LockLine({ locked, text, onPress }: { locked: boolean; text: string; onPress?: () => void }) {
  const Icon = locked ? Lock : LockOpen;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={text}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={17} />
      <Text style={styles.text}>{text}</Text>
      {onPress ? <ChevronRight color={COLORS.muted} size={16} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, minHeight: 36 },
  text: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pressed: { opacity: 0.6 },
});
