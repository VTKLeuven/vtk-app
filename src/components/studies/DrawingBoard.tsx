import { useNavigation } from 'expo-router';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { BACKGROUND, EMPTY, PALETTE, SIZE, colorAt, fill, paint } from '../../avatar/drawing';
import { t } from '../../i18n';
import { COLORS, RADIUS, SPACING } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { DRAWING_HISTORY, DrawingPalette, DrawingTools, PixelGrid, type DrawingTool } from './DrawingControls';

/**
 * Het tekenblad van 20 bij 20 pixels (december 2026): het blad zelf, potlood, gom, emmer
 * en pipet, ongedaan maken, alles wissen, en de kleuren van `STUDY_DRAWING_PALETTE`.
 * Je avatar tekenen (`tekenen.tsx`) en een tekening op bezoek (`bezoek/[id].tsx`) gebruiken
 * allebei dit blad; wat ermee gebeurt, beslist het scherm.
 *
 * Wil je een ander blad (een andere plaats bij je avatars), geef dan een andere `key`: zo
 * begint het ongedaan maken opnieuw.
 */
export function DrawingBoard({
  value,
  onChange,
  width,
  onActive,
  bare = false,
}: {
  value: string;
  onChange: (next: string) => void;
  /** Hoe breed het blad is; het is vierkant. */
  width: number;
  /** Terwijl je tekent, hoort de scroll eromheen stil te staan. */
  onActive?: (active: boolean) => void;
  /** Zonder eigen kaart, voor in een kaart die er al is. */
  bare?: boolean;
}) {
  const [color, setColor] = useState(0);
  const [tool, setTool] = useState<DrawingTool>('pen');
  const history = useRef<string[]>([]);
  const last = useRef<number | null>(null);
  // Een snelle veeg geeft meerdere bewegingen voor er opnieuw getekend wordt: elke stap
  // bouwt verder op de vorige en niet op wat er bij de laatste render stond.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const cell = width / SIZE;

  // Een lijn van links naar rechts is voor iOS ook de veeg terug, en die won: je stond
  // dan plots een scherm terug. Zolang het blad er staat, kan terug enkel met de knop.
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);

  const emit = (next: string) => {
    latest.current = next;
    onChange(next);
  };
  const remember = () => {
    history.current = [...history.current.slice(-(DRAWING_HISTORY - 1)), latest.current];
  };
  const cellAt = (event: GestureResponderEvent): number | null => {
    const x = Math.floor(event.nativeEvent.locationX / cell);
    const y = Math.floor(event.nativeEvent.locationY / cell);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return null;
    return y * SIZE + x;
  };
  /** Van het vorige pixel naar dit, zodat een snelle veeg geen gaten laat. */
  const stroke = (from: number | null, to: number) => {
    const ink = tool === 'gum' ? BACKGROUND : color;
    let next = latest.current;
    if (from === null) {
      emit(paint(next, to, ink));
      return;
    }
    let [x0, y0] = [from % SIZE, Math.floor(from / SIZE)];
    const [x1, y1] = [to % SIZE, Math.floor(to / SIZE)];
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let error = dx + dy;
    for (;;) {
      next = paint(next, y0 * SIZE + x0, ink);
      if (x0 === x1 && y0 === y1) break;
      const twice = 2 * error;
      if (twice >= dy) {
        error += dy;
        x0 += sx;
      }
      if (twice <= dx) {
        error += dx;
        y0 += sy;
      }
    }
    emit(next);
  };
  const start = (event: GestureResponderEvent) => {
    const at = cellAt(event);
    onActive?.(true);
    last.current = null;
    if (at === null) return;
    if (tool === 'pipet') {
      setColor(colorAt(latest.current, at));
      setTool('pen');
      return;
    }
    remember();
    if (tool === 'emmer') {
      emit(fill(latest.current, at, color));
      return;
    }
    stroke(null, at);
    last.current = at;
  };
  const move = (event: GestureResponderEvent) => {
    if (tool !== 'pen' && tool !== 'gum') return;
    const at = cellAt(event);
    if (at === null || at === last.current) return;
    stroke(last.current, at);
    last.current = at;
  };
  const end = () => {
    onActive?.(false);
    last.current = null;
  };
  const undo = () => {
    const previous = history.current.pop();
    if (previous !== undefined) emit(previous);
  };
  const clear = () => {
    Alert.alert(t('Alles wissen?', 'Clear everything?'), t('Je begint dan met een leeg blad.', 'You start again with an empty sheet.'), [
      { text: t('Annuleren', 'Cancel'), style: 'cancel' },
      {
        text: t('Wissen', 'Clear'),
        style: 'destructive',
        onPress: () => {
          remember();
          emit(EMPTY);
        },
      },
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.card, bare ? styles.cardBare : CARD_SHADOW]}>
        <View
          style={[styles.board, { width, height: width }]}
          pointerEvents="box-only"
          accessibilityLabel={t('Tekenblad van 20 bij 20 pixels', 'Drawing board of 20 by 20 pixels')}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={start}
          onResponderMove={move}
          onResponderRelease={end}
          onResponderTerminate={end}
        >
          {Array.from({ length: SIZE }, (_, row) => (
            <Row key={row} cells={value.slice(row * SIZE, row * SIZE + SIZE)} size={cell} />
          ))}
          <PixelGrid count={SIZE} cell={cell} />
        </View>

        <DrawingTools tool={tool} onTool={setTool} onUndo={undo} onClear={clear} />
      </View>

      <DrawingPalette color={color} tool={tool} onColor={setColor} onTool={setTool} />
    </View>
  );
}

/** Eén rij van het blad; enkel een rij die veranderde, tekent opnieuw. */
const Row = memo(function Row({ cells, size }: { cells: string; size: number }) {
  return (
    <View style={styles.row}>
      {Array.from(cells, (char, index) => (
        <View key={index} style={{ width: size, height: size, backgroundColor: PALETTE[parseInt(char, 36)] }} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: SPACING.lg, alignSelf: 'stretch' },
  card: { backgroundColor: COLORS.raised, borderRadius: 20, padding: SPACING.md, gap: SPACING.md, alignItems: 'center' },
  cardBare: { backgroundColor: 'transparent', padding: 0, borderRadius: 0 },
  board: { borderRadius: RADIUS.sm, overflow: 'hidden' },
  row: { flexDirection: 'row' },
});
