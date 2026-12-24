import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { fitText } from '../wereld/svg';
import { useStopwatch } from './common';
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
    <Stage
      world={WORLDS.si}
      backdrop={<Felt />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${matched.size} van ${PAIRS} paren, ${turns} beurten`, `${matched.size} of ${PAIRS} pairs, ${turns} turns`)}</HudInfo>
        </Hud>
      }
    >
      <Measure>
        {(w, h) => {
          const cw = Math.floor(Math.min((w - 20 - 24) / 4, 118));
          const ch = Math.floor(Math.min((h - 16 - 30) / 4, cw * 1.55));
          return (
            <View style={{ gap: 10 }}>
              {[0, 1, 2, 3].map((row) => (
                <View key={row} style={styles.row}>
                  {cards.slice(row * 4, row * 4 + 4).map((card, column) => {
                    const index = row * 4 + column;
                    const found = matched.has(card.pair);
                    const shown = open.includes(index) || found;
                    return (
                      <Pressable
                        key={index}
                        accessibilityRole="button"
                        accessibilityLabel={shown ? card.text : t(`Kaartje ${index + 1}`, `Card ${index + 1}`)}
                        onPress={() => flip(index)}
                        style={({ pressed }) => [styles.card, { width: cw, height: ch }, shown && styles.cardOpen, found && styles.cardDone, pressed && !shown && styles.pressed]}
                      >
                        {shown ? <Face card={card} width={cw - 14} /> : <Back w={cw - 8} h={ch - 8} />}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** Lange woorden krijgen een vast koppelteken: anders werd de letter te klein, of brak ze willekeurig. */
const BREAKS: Record<string, string> = {
  fluxdichtheid: 'flux-\ndichtheid',
  verlichtingssterkte: 'verlich-\ntings-\nsterkte',
  geleidbaarheid: 'geleid-\nbaarheid',
  geabsorbeerde: 'geabsor-\nbeerde',
  dosisequivalent: 'dosis-\nequivalent',
  stroomsterkte: 'stroom-\nsterkte',
  lichtsterkte: 'licht-\nsterkte',
  hoeveelheid: 'hoeveel-\nheid',
  '(radioactief)': '(radio-\nactief)',
  '(radioactive)': '(radio-\nactive)',
};

function Face({ card, width }: { card: Card; width: number }) {
  if (card.face === 'unit') {
    return <Text style={[styles.unit, { fontSize: fitText(card.text, width, 50, 0.62) }]}>{card.text}</Text>;
  }
  const text = card.text.split(' ').map((word) => BREAKS[word] ?? word).join('\n');
  const longest = Math.max(...text.split('\n').map((part) => part.length));
  const size = Math.min(16, Math.floor((width / (longest * 0.57)) * 2) / 2);
  return <Text style={[styles.name, { fontSize: size, lineHeight: size * 1.22 }]}>{text}</Text>;
}

const Back = memo(function Back({ w, h }: { w: number; h: number }) {
  const step = 17;
  const columns = Math.floor((w - 10) / step);
  const rows = Math.floor((h - 10) / step);
  const d: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if ((row + column) % 2) continue;
      const x = w / 2 + (column - (columns - 1) / 2) * step;
      const y = h / 2 + (row - (rows - 1) / 2) * step;
      d.push(`M${x},${y - 6} l6,6 l-6,6 l-6,-6z`);
    }
  }
  return (
    <Svg width={w} height={h}>
      <Path d={d.join(' ')} fill="#FFD23F" />
    </Svg>
  );
});

/** Het rode tafelkleed. */
const Felt = memo(function Felt() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="kleed" width={38} height={76} patternUnits="userSpaceOnUse">
          <Circle cx={9} cy={19} r={2.6} fill="#8E2B44" />
          <Circle cx={28} cy={57} r={2.6} fill="#8E2B44" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#kleed)" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  card: {
    borderRadius: 13,
    backgroundColor: '#0E1A36',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  cardOpen: { backgroundColor: '#FFFDF6', borderColor: '#FFD23F' },
  cardDone: { backgroundColor: '#DDF3E4', borderColor: '#35C27E' },
  unit: { fontFamily: FONTS.serif, color: '#0E1A36' },
  name: { fontFamily: FONTS.bold, color: '#0E1A36', textAlign: 'center' },
});
