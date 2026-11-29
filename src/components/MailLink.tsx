import * as Linking from 'expo-linking';
import { Mail } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../i18n';
import { COLORS, SPACING, TYPE } from '../theme/tokens';

/**
 * Een titel met het mailadres ernaast, voor een post van het praesidium of een
 * POC. Past het niet op één regel, dan schuift het adres eronder.
 */
export function TitleWithMail({ title, email }: { title: string; email?: string | null }) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {email ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t(`Mail ${title}: ${email}`, `Email ${title}: ${email}`)}
          hitSlop={6}
          onPress={() => void Linking.openURL(`mailto:${email}`)}
          style={({ pressed }) => [styles.mail, pressed && styles.pressed]}
        >
          <Mail color={COLORS.strong} size={14} />
          <Text style={styles.mailText}>{email}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: SPACING.md,
    rowGap: SPACING.xs,
  },
  title: { ...TYPE.sectionTitle, color: COLORS.ink, flexShrink: 1 },
  mail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mailText: { ...TYPE.small, color: COLORS.strong, textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
});
