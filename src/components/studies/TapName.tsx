import { useState } from 'react';
import { Text } from 'react-native';

import { t } from '../../i18n';

/**
 * De naam van een groepsgenoot in een zin: de voornaam, met initialen als je meer dan één
 * persoon met die voornaam kent (dat beslist de site, `memberNames.ts`). Een tik toont de
 * volledige naam, nog een tik weer de korte (29 december 2026, intake #77). Zet hem in een
 * `Text`; hij neemt de stijl daarvan over. Niet in iets wat zelf al een knop is.
 */
export function TapName({ name, fullName }: { name: string; fullName?: string | null }) {
  const [full, setFull] = useState(false);
  // Een oudere site stuurt de volledige naam niet mee, en van een onbekende krijg je ze niet.
  if (!fullName || fullName === name) return name;
  return (
    <Text
      accessibilityRole="button"
      accessibilityHint={full ? t('Toont de korte naam', 'Shows the short name') : t('Toont de volledige naam', 'Shows the full name')}
      suppressHighlighting
      onPress={() => setFull((shown) => !shown)}
    >
      {full ? fullName : name}
    </Text>
  );
}
