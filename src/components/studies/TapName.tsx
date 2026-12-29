import { useState } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';

import { t } from '../../i18n';
import { COLORS, HEAD } from '../../theme/tokens';

/** De volledige naam van een groepsgenoot, om aan `TapName` mee te geven; van jezelf niets, want daar staat "Jij". */
export function fullNameOf(member: { name: string; isYou: boolean } | null | undefined): string | null {
  return member && !member.isYou ? member.name : null;
}

/**
 * Lucht links en rechts in het vlakje. Een `Text` in een `Text` kent op iOS en Android geen
 * `padding` en geen `borderRadius`: daar doen vaste spaties het, en zijn de hoeken recht.
 */
const GAP = '\u00A0';

/**
 * De naam van een groepsgenoot in een zin: de voornaam, met initialen als je meer dan één
 * persoon met die voornaam kent (dat beslist de site, `memberNames.ts`). Een tik toont de
 * volledige naam, nog een tik weer de korte (29 december 2026, intake #77). Het vlakje errond zegt
 * dat je erop kan tikken; zonder zag een lid dat niet, en een onderlijning beviel niet. Zet
 * hem in een `Text`; hij neemt de stijl daarvan over. Niet in iets wat zelf al een knop is.
 * `onHead`: hij staat op de kop van het scherm, die in het navy thema donker is.
 */
export function TapName({ name, fullName, onHead = false }: { name: string; fullName?: string | null; onHead?: boolean }) {
  const [full, setFull] = useState(false);
  // Een oudere site stuurt de volledige naam niet mee, en van een onbekende krijg je ze niet.
  if (!fullName || fullName === name) return name;
  const shown = full ? fullName : name;
  return (
    <Text
      accessibilityRole="button"
      accessibilityHint={full ? t('Toont de korte naam', 'Shows the short name') : t('Toont de volledige naam', 'Shows the full name')}
      suppressHighlighting
      style={[styles.name, onHead && styles.onHead]}
      onPress={() => setFull((value) => !value)}
    >
      {Platform.OS === 'web' ? shown : `${GAP}${shown}${GAP}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  name: { backgroundColor: COLORS.wash, borderRadius: 6, ...(Platform.OS === 'web' ? { paddingHorizontal: 5 } : null) },
  onHead: { backgroundColor: HEAD.wash },
});
