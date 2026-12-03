import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
import type { GameProps } from './types';

/** Een eenheid en haar grootheid, in het Nederlands en het Engels. */
const UNITS: [string, string, string][] = [
  ['N', 'kracht', 'force'],
  ['Pa', 'druk', 'pressure'],
  ['J', 'energie', 'energy'],
  ['W', 'vermogen', 'power'],
  ['C', 'lading', 'charge'],
  ['V', 'spanning', 'voltage'],
  ['Ω', 'weerstand', 'resistance'],
  ['F', 'capaciteit', 'capacitance'],
  ['H', 'inductantie', 'inductance'],
  ['T', 'magnetische fluxdichtheid', 'magnetic flux density'],
  ['Wb', 'magnetische flux', 'magnetic flux'],
  ['Hz', 'frequentie', 'frequency'],
  ['S', 'geleidbaarheid', 'conductance'],
  ['A', 'stroomsterkte', 'electric current'],
  ['K', 'temperatuur', 'temperature'],
  ['mol', 'hoeveelheid stof', 'amount of substance'],
  ['cd', 'lichtsterkte', 'luminous intensity'],
  ['lm', 'lichtstroom', 'luminous flux'],
  ['lx', 'verlichtingssterkte', 'illuminance'],
  ['Bq', 'activiteit (radioactief)', 'activity (radioactive)'],
  ['Gy', 'geabsorbeerde dosis', 'absorbed dose'],
  ['Sv', 'dosisequivalent', 'equivalent dose'],
];

const PAIRS = 8;

type Card = { pair: number; face: 'unit' | 'name'; text: string };

/**
 * SI-eenheden: memory met zestien kaartjes. Bij elke eenheid hoort een grootheid;
 * draai er twee om, en wat bij elkaar hoort blijft open. Je tijd telt tot alle
 * paren gevonden zijn. Het zaadje kiest welke acht eenheden en waar ze liggen.
 */
export function Si({ seed, onDone }: GameProps) {
  const cards = useMemo(() => {
    const rng = makeRng(seed);
    const chosen = rng.shuffle(UNITS).slice(0, PAIRS);
    return rng.shuffle(
      chosen.flatMap(([unit, nl, en], pair): Card[] => [
        { pair, face: 'unit', text: unit },
        { pair, face: 'name', text: t(nl, en) },
      ]),
    );
  }, [seed]);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [turns, setTurns] = useState(0);
  const watch = useStopwatch();
  const busy = useRef(false);
  const done = useRef(false);

  const flip = (index: number) => {
    if (busy.current || done.current || open.includes(index) || matched.has(cards[index].pair)) return;
    void Haptics.selectionAsync();
    if (open.length === 0) {
      setOpen([index]);
      return;
    }
    const first = open[0];
    setOpen([first, index]);
    setTurns((value) => value + 1);
    if (cards[first].pair === cards[index].pair) {
      const all = new Set(matched).add(cards[index].pair);
      setMatched(all);
      setOpen([]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (all.size === PAIRS) {
        done.current = true;
        const time = watch.stop();
        setTimeout(() => onDone(time), 600);
      }
      return;
    }
    busy.current = true;
    setTimeout(() => {
      setOpen([]);
      busy.current = false;
    }, 850);
  };

  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`${matched.size} van ${PAIRS} paren, ${turns} beurten`, `${matched.size} of ${PAIRS} pairs, ${turns} turns`)} />
      <View style={styles.grid}>
        {cards.map((card, index) => {
          const shown = open.includes(index) || matched.has(card.pair);
          return (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={shown ? card.text : t(`Kaartje ${index + 1}`, `Card ${index + 1}`)}
              onPress={() => flip(index)}
              style={[styles.card, shown && styles.cardOpen, matched.has(card.pair) && styles.cardDone]}
            >
              {shown ? (
                <Text
                  style={card.face === 'unit' ? styles.unit : styles.name}
                  adjustsFontSizeToFit
                  numberOfLines={card.face === 'unit' ? 1 : 3}
                >
                  {card.text}
                </Text>
              ) : (
                <View style={styles.back}>
                  <View style={styles.backDot} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  card: {
    width: '23%',
    aspectRatio: 0.78,
    borderRadius: 12,
    backgroundColor: PIXEL.navy,
    borderWidth: 2,
    borderColor: PIXEL.ink,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  cardOpen: { backgroundColor: PIXEL.white },
  cardDone: { backgroundColor: PIXEL.tiles.mint, borderColor: PIXEL.green },
  unit: { fontFamily: FONTS.bold, fontSize: 30, color: PIXEL.ink },
  name: { fontFamily: FONTS.semibold, fontSize: 13, color: PIXEL.ink, textAlign: 'center' },
  back: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: PIXEL.yellow, alignItems: 'center', justifyContent: 'center' },
  backDot: { width: 8, height: 8, backgroundColor: PIXEL.yellow },
});
