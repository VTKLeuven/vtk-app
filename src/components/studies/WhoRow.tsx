import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AppStudyMemberState } from '../../api/contract';
import { t } from '../../i18n';
import { COLORS, FONTS, SPACING } from '../../theme/tokens';
import { MemberAvatar } from './blokArt';

/** `member`: enkel als de rij zelf zijn avatar nog niet toont. */
export type Who = { name: string; fullName?: string | null; member?: AppStudyMemberState };

/** De volledige naam van een groepsgenoot, voor `Who`; van jezelf niets, want daar staat "Jij". */
export function fullNameOf(member: { name: string; isYou: boolean } | null | undefined): string | null {
  return member && !member.isYou ? member.name : null;
}

/** Een oudere site stuurt de volledige naam niet mee, en van een onbekende krijg je ze niet. */
const hasMore = (who: Who) => Boolean(who.fullName && who.fullName !== who.name);

/**
 * Een rij waarin iemand met zijn voornaam staat: de hele rij is een knop, het pijltje rechts zegt
 * dat ze opengaat, en eronder staat de volledige naam (29 december 2026, intake #77; optie 8 uit
 * https://claude.ai/artifact/AdudYqZUoHEYxUqyepy43h, na een onderlijning en een vlakje rond de naam).
 * Valt er niets meer te tonen, dan is het een gewone rij zonder pijltje.
 *
 * Zet er geen andere knoppen in: die horen ernaast of eronder, anders vindt een schermlezer ze niet.
 * Gaat een scherm of kaart al over één persoon, zet de volledige naam er dan gewoon.
 *
 * `style`: de rij zelf. `inset`: hoever de naam inspringt, gelijk met de tekst van de rij.
 */
export function WhoRow({
  people,
  style,
  containerStyle,
  inset = 0,
  accessibilityLabel,
  children,
}: {
  people: Who[];
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  inset?: number;
  accessibilityLabel?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!people.some(hasMore)) {
    return (
      <View style={containerStyle}>
        <View style={[styles.row, style]} accessible={accessibilityLabel ? true : undefined} accessibilityLabel={accessibilityLabel}>
          {children}
        </View>
      </View>
    );
  }
  return (
    <View style={containerStyle}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={open ? t('Verbergt de volledige naam', 'Hides the full name') : t('Toont de volledige naam', 'Shows the full name')}
        hitSlop={4}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.row, style, pressed && styles.pressed]}
      >
        {children}
        <ChevronRight size={18} color={COLORS.muted} style={open ? styles.turned : undefined} />
      </Pressable>
      {open ? (
        <View style={[styles.people, { paddingLeft: inset }]}>
          {people.map((who, index) => (
            <View key={index} style={styles.person}>
              {who.member ? <MemberAvatar member={who.member} size={32} ring={false} /> : null}
              <Text style={styles.name}>{who.fullName ?? who.name}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  pressed: { opacity: 0.6 },
  turned: { transform: [{ rotate: '90deg' }] },
  people: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.lg, rowGap: SPACING.sm, paddingTop: SPACING.sm, paddingBottom: SPACING.xs },
  person: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexShrink: 1 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 1 },
});
