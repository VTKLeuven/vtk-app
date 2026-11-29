import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useLayout } from '../theme/layout';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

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
 * Een deel van Home met zijn kop: een korte titel ("Voor jou", "Ook binnenkort")
 * en eventueel een link rechts. Zoals de delen van de App Store: een titel in
 * het vet, geen kapitalen, want Home is een overzicht en geen instellingenlijst.
 *
 * Het deel zet zelf geen marge: het staat in de inhoud van `GlassScroll`, die
 * die al heeft. `bleed` laat de inhoud tot tegen de rand van het scherm lopen,
 * voor een lijst die je opzij veegt; de kop houdt zijn marge.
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
  const layout = useLayout();
  return (
    <View style={[styles.section, bleed && { marginHorizontal: -layout.inset }]}>
      <View style={[styles.head, bleed && { paddingHorizontal: layout.inset + SPACING.xs }]}>
        <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.6}>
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
  section: { gap: SPACING.md },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xs,
  },
  title: { ...TYPE.title2, flexShrink: 1, color: COLORS.ink },
  link: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
});
