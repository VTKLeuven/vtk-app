import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { fmt } from '../../../spel/rounds';
import { makeRng } from '../../../spel/random';
import { COLORS, FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

type Item = [string, string, number];
type Group = { unit: string; items: Item[] };

/**
 * Wat je vergelijkt, per soort: enkel dingen met dezelfde eenheid naast elkaar.
 * **Enkel getallen die kloppen**, afgerond waar dat eerlijk is.
 */
const GROUPS: Group[] = [
  {
    unit: 'm',
    items: [
      ['De Eiffeltoren', 'The Eiffel Tower', 330],
      ['De Burj Khalifa', 'The Burj Khalifa', 828],
      ['Het Atomium', 'The Atomium', 102],
      ['De OLV-toren in Antwerpen', "Antwerp's cathedral tower", 123],
      ['De Sint-Romboutstoren in Mechelen', "Mechelen's St Rumbold's tower", 97],
      ['De toren van Pisa', 'The Tower of Pisa', 56],
      ['De Grote Piramide van Gizeh', 'The Great Pyramid of Giza', 139],
      ['Taipei 101', 'Taipei 101', 508],
      ['De Dom van Keulen', 'Cologne Cathedral', 157],
      ['De Mont Blanc (meting van 2023)', 'Mont Blanc (2023 survey)', 4806],
      ['De Mount Everest', 'Mount Everest', 8849],
      ['Het Signaal van Botrange', 'Signal de Botrange', 694],
      ['De Saturnus V-raket', 'The Saturn V rocket', 110],
      ['Het viaduct van Millau (hoogste punt)', 'Millau Viaduct (highest point)', 343],
      ['De Dom van Ulm', 'Ulm Minster', 162],
    ],
  },
  {
    unit: 'km/h',
    items: [
      ['Stappen', 'Walking', 5],
      ['Usain Bolt op zijn snelst', 'Usain Bolt at top speed', 45],
      ['Een TGV in dienst', 'A TGV in service', 320],
      ['De Concorde', 'Concorde', 2180],
      ['Geluid in lucht', 'Sound in air', 1235],
      ['Het ISS', 'The ISS', 28000],
      ['Een Boeing 747 op kruishoogte', 'A Boeing 747 cruising', 900],
      ['Het TGV-record van 2007', 'The 2007 TGV record', 575],
      ['De aarde aan de evenaar (draaiing)', 'Earth at the equator (rotation)', 1670],
      ['Een tsunami op open zee', 'A tsunami in open ocean', 750],
    ],
  },
  {
    unit: '°C',
    items: [
      ['Kookpunt van water', 'Boiling point of water', 100],
      ['Smeltpunt van ijzer', 'Melting point of iron', 1538],
      ['Smeltpunt van lood', 'Melting point of lead', 327],
      ['Smeltpunt van aluminium', 'Melting point of aluminium', 660],
      ['Smeltpunt van goud', 'Melting point of gold', 1064],
      ['Smeltpunt van wolfraam', 'Melting point of tungsten', 3422],
      ['Kookpunt van vloeibare stikstof', 'Boiling point of liquid nitrogen', -196],
      ['Droog ijs', 'Dry ice', -78.5],
      ['Het absolute nulpunt', 'Absolute zero', -273.15],
      ['Kookpunt van ethanol', 'Boiling point of ethanol', 78],
      ['Smeltpunt van gallium', 'Melting point of gallium', 29.8],
      ['Je lichaamstemperatuur', 'Your body temperature', 37],
      ['Een bliksemschicht', 'A lightning bolt', 30000],
    ],
  },
  {
    unit: '',
    items: [
      ['De telefoon (Bell)', 'The telephone (Bell)', 1876],
      ['De eerste vlucht van de Wrights', "The Wright brothers' first flight", 1903],
      ['De transistor', 'The transistor', 1947],
      ['KU Leuven', 'KU Leuven', 1425],
      ['Het Atomium', 'The Atomium', 1958],
      ['De eerste maanlanding', 'The first moon landing', 1969],
      ['De eerste trein in België', "Belgium's first train", 1835],
      ['Dynamiet', 'Dynamite', 1867],
      ['De Eiffeltoren', 'The Eiffel Tower', 1889],
      ['Bakeliet', 'Bakelite', 1907],
      ['Spoetnik', 'Sputnik', 1957],
      ['De eerste website', 'The first website', 1991],
      ['De Principia van Newton', "Newton's Principia", 1687],
      ['Linux', 'Linux', 1991],
      ['Python', 'Python', 1991],
      ['De QR-code', 'The QR code', 1994],
    ],
  },
  {
    unit: 'kg/m³',
    items: [
      ['Water', 'Water', 1000],
      ['IJzer', 'Iron', 7874],
      ['Aluminium', 'Aluminium', 2700],
      ['Goud', 'Gold', 19300],
      ['Lood', 'Lead', 11340],
      ['IJs', 'Ice', 917],
      ['Kwik', 'Mercury', 13534],
      ['Osmium', 'Osmium', 22590],
      ['Lithium', 'Lithium', 534],
      ['Koper', 'Copper', 8960],
      ['Titanium', 'Titanium', 4506],
    ],
  },
];

/** Jaartallen zonder komma: 1425, niet 1.425. */
const valueText = (group: Group, value: number) => (group.unit ? `${fmt(value)} ${group.unit}` : String(value));

/**
 * Hoger of lager: je ziet iets met zijn waarde, en raadt of het volgende hoger of
 * lager is. Telkens van dezelfde soort (hoogtes met hoogtes). Eén fout en het is
 * gedaan; de score is hoeveel je er op rij juist had.
 */
export function Schatten({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const draw = useMemo(
    () => () => {
      const group = rng.pick(GROUPS);
      const [a, b] = rng.shuffle(group.items.map((_, index) => index)).slice(0, 2);
      return { group, a: group.items[a], b: group.items[b] };
    },
    [rng],
  );
  const [pair, setPair] = useState(draw);
  const [streak, setStreak] = useState(0);
  const [reveal, setReveal] = useState<null | boolean>(null);
  const done = useRef(false);

  const guess = (higher: boolean) => {
    if (reveal !== null || done.current) return;
    const right = higher ? pair.b[2] >= pair.a[2] : pair.b[2] <= pair.a[2];
    setReveal(right);
    if (right) {
      void Haptics.selectionAsync();
      setTimeout(() => {
        setStreak((value) => value + 1);
        setPair(draw());
        setReveal(null);
      }, 900);
    } else {
      done.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => onDone(streak), 1400);
    }
  };

  const name = (item: Item) => t(item[0], item[1]);
  return (
    <View style={styles.root}>
      <Text style={styles.streak}>{t(`${streak} op rij`, `${streak} in a row`)}</Text>
      <View style={[styles.card, styles.cardKnown]}>
        <Text style={styles.name}>{name(pair.a)}</Text>
        <Text style={styles.value}>{valueText(pair.group, pair.a[2])}</Text>
      </View>
      <Text style={styles.versus}>{t('en dan...', 'and then...')}</Text>
      <View style={[styles.card, reveal === true && styles.cardGood, reveal === false && styles.cardBad]}>
        <Text style={styles.name}>{name(pair.b)}</Text>
        <Text style={styles.value}>{reveal === null ? '?' : valueText(pair.group, pair.b[2])}</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable accessibilityRole="button" onPress={() => guess(true)} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <ArrowUp size={22} color={COLORS.onSelected} />
          <Text style={styles.buttonText}>{t('Hoger', 'Higher')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => guess(false)} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <ArrowDown size={22} color={COLORS.onSelected} />
          <Text style={styles.buttonText}>{t('Lager', 'Lower')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  streak: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.strong },
  card: {
    borderRadius: 22,
    padding: SPACING.lg,
    minHeight: 120,
    backgroundColor: PIXEL.tiles.fog,
    justifyContent: 'center',
    gap: 6,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  cardKnown: { backgroundColor: PIXEL.tiles.yellow },
  cardGood: { borderColor: PIXEL.green },
  cardBad: { borderColor: PIXEL.red },
  name: { fontFamily: FONTS.semibold, fontSize: 18, color: PIXEL.ink },
  value: { fontFamily: FONTS.bold, fontSize: 30, color: PIXEL.ink },
  versus: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.muted, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: SPACING.sm },
  button: {
    flex: 1,
    height: 60,
    borderRadius: 999,
    backgroundColor: COLORS.selected,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.onSelected },
});
