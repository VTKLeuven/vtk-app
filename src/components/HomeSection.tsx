import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FONTS, SPACING } from '../theme/tokens';

/**
 * Was de zachte schaduw onder elke witte kaart. **In Glas (eind november 2026)
 * heeft de inhoud geen schaduw meer**: een witte cel op papier is genoeg, en
 * diepte komt enkel van het glas dat erboven zweeft. Dit blijft even leeg staan
 * tot elk scherm het niet meer gebruikt.
 *
 * @deprecated Gebruik geen schaduw in de inhoud.
 */
export const CARD_SHADOW = {} as const;

/**
 * Een deel van Home met zijn kop: een korte titel in navy ("Voor jou", "Ook
 * binnenkort") en eventueel een link rechts. Voorstel G.1 van november 2026; tot
 * dan was de kop een klein woord in kapitalen, maar onder het gele vlak verdween
 * dat.
 *
 * `bleed` laat de inhoud tot tegen de rand van het scherm lopen, voor een lijst
 * die je opzij veegt; de kop houdt zijn marge.
 */
export function HomeSection({
  title,
  link,
  bleed = false,
  children,
}: {
  title: string;
  link?: { label: string; accessibilityLabel: string; onPress: () => void };
  bleed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.section, bleed && styles.bleed]}>
      <View style={[styles.head, bleed && styles.headBleed]}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {link ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={link.accessibilityLabel}
            onPress={link.onPress}
            hitSlop={10}
          >
            <Text style={styles.link}>{link.label}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: SPACING.xl + 4, paddingHorizontal: SPACING.lg, gap: SPACING.md },
  bleed: { paddingHorizontal: 0 },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xs,
  },
  headBleed: { paddingHorizontal: SPACING.lg + SPACING.xs },
  title: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.5, color: COLORS.strong },
  link: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
