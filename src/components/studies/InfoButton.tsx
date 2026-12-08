import { Info } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { t } from '../../i18n';
import { COLORS, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';

/** Een klein info-icoon: de uitleg staat pas in beeld na een tik, in een blad. */
export function InfoButton({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Uitleg: ${title}`, `Explanation: ${title}`)}
        hitSlop={10}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Info size={18} color={COLORS.muted} />
      </Pressable>
      {open ? (
        <Sheet visible title={title} onClose={() => setOpen(false)}>
          <Text style={styles.body}>{text}</Text>
        </Sheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  pressed: { opacity: 0.6 },
  body: { ...TYPE.body, color: COLORS.body },
});
