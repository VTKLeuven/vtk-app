import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { Undo2 } from 'lucide-react-native';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STUDY_DRAWING_PALETTE, STUDY_WALL_BATCH, type AppStudyWall, type AppStudyWallErrorCode } from '../../api/contract';
import { ApiError } from '../../api/client';
import { fetchStudyWall, paintStudyWall } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { PLASTER } from '../../blokken/muur';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { WallImage, nextPixelText } from '../../components/studies/BlokMuur';
import { useHideTabBar } from '../../components/spel/wereld/immersive';
import { Button, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { t } from '../../i18n';
import { useScreenSize, useWide } from '../../layout';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';

/** Zoveel pixels breed en hoog is het stuk waarin je tekent. */
const VIEW = 25;
/** Zolang de muur open staat, zie je wat de anderen tekenen. */
const REFRESH_MS = 15_000;
const SWATCHES_PER_ROW = 11;

/** Een plaats op de muur, geteld vanaf het midden: zo blijft ze juist als de muur intussen groeit. */
const keyOf = (x: number, y: number) => `${x},${y}`;
type Pending = ReadonlyMap<string, { x: number; y: number; color: number }>;
const NOTHING: Pending = new Map();
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * De muur van je groep (29 december 2026, 3A uit
 * https://claude.ai/artifact/AVSwND5KzToAVpHu7XeJPN): bovenaan de hele muur, met een kader rond
 * het stuk dat eronder groot staat. Wat je tekent, staat er eerst enkel voor jou, tot je het
 * bewaart; hoeveel pixels je mag zetten, beslist de server (`studyWall.ts` op de site).
 */
export default function MuurScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useScreenSize();
  const insets = useSafeAreaInsets();
  // Zonder tabbalk past alles op een telefoon op één scherm: de muur zelf neemt elke veeg, dus scrollen gaat hier moeilijk.
  useHideTabBar();
  const resource = useResource('studiegroep-muur', () => fetchStudyWall(id), id);
  const { revalidate } = resource;
  const wall = resource.data;
  const [busyDrawing, setBusyDrawing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void revalidate();
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [revalidate]),
  );

  const wide = useWide();
  const full = Math.min(width, wide ? 760 : 560) - SPACING.lg * 2;
  // Wat er naast het tekenblad staat: de kop, de hele muur, de kleuren en de regel eronder.
  const around = insets.top + insets.bottom + 76 + full / 2 + 88 + 52 + SPACING.md * 4 + SPACING.lg;
  const board = Math.min(full, Math.max(250, height - around));

  // Een lijn van links naar rechts is voor iOS ook de veeg terug (zie `DrawingBoard.tsx`).
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);

  return (
    <HeadScroll
      head={<YellowHead title={t('Jullie muur', 'Your wall')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      scrollEnabled={!busyDrawing}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {wall ? (
        <Wall
          groupId={id}
          wall={wall}
          width={full}
          board={board}
          onActive={setBusyDrawing}
          onSaved={resource.set}
          onReload={resource.reload}
        />
      ) : resource.error ? (
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      ) : (
        <Loading label={t('De muur ophalen', 'Loading the wall')} />
      )}
    </HeadScroll>
  );
}

function Wall({
  groupId,
  wall,
  width,
  board,
  onActive,
  onSaved,
  onReload,
}: {
  groupId: string;
  wall: AppStudyWall;
  width: number;
  /** Hoe breed en hoog het tekenblad is. */
  board: number;
  onActive: (active: boolean) => void;
  onSaved: (wall: AppStudyWall) => void;
  onReload: () => Promise<void>;
}) {
  const [color, setColor] = useState(0);
  const [pending, setPending] = useState<Pending>(NOTHING);
  const [busy, setBusy] = useState(false);
  // Linksboven van het stuk dat je groot ziet, geteld vanaf het midden van de muur.
  const [view, setView] = useState({ x: -Math.floor(VIEW / 2), y: -Math.floor(VIEW / 2) });
  const halfW = wall.width / 2;
  const halfH = wall.height / 2;

  // Een snelle veeg geeft meerdere bewegingen voor er opnieuw getekend wordt.
  const latest = useRef(pending);
  const last = useRef<{ x: number; y: number } | null>(null);
  const change = (next: Pending) => {
    latest.current = next;
    setPending(next);
  };
  const left = Math.min(wall.left, STUDY_WALL_BATCH) - pending.size;

  const cell = board / VIEW;
  const small = width / wall.width;

  const look = (event: GestureResponderEvent) => {
    const x = Math.round(event.nativeEvent.locationX / small - VIEW / 2);
    const y = Math.round(event.nativeEvent.locationY / small - VIEW / 2);
    const next = { x: clamp(x, 0, wall.width - VIEW) - halfW, y: clamp(y, 0, wall.height - VIEW) - halfH };
    setView((prev) => (prev.x === next.x && prev.y === next.y ? prev : next));
  };

  const cellAt = (event: GestureResponderEvent) => {
    const x = Math.floor(event.nativeEvent.locationX / cell);
    const y = Math.floor(event.nativeEvent.locationY / cell);
    return x < 0 || y < 0 || x >= VIEW || y >= VIEW ? null : { x: view.x + x, y: view.y + y };
  };
  const onWall = (x: number, y: number) => wall.pixels[(y + halfH) * wall.width + x + halfW];
  /** Eén pixel, zolang je er hebt; van kleur wisselen kost er geen extra. */
  const put = (next: Map<string, { x: number; y: number; color: number }>, x: number, y: number) => {
    const key = keyOf(x, y);
    // Wat er al zo staat, zou een pixel kosten voor niets.
    if (onWall(x, y) === color.toString(36)) {
      next.delete(key);
      return;
    }
    if (!next.has(key) && next.size >= Math.min(wall.left, STUDY_WALL_BATCH)) return;
    next.set(key, { x, y, color });
  };
  const start = (event: GestureResponderEvent) => {
    onActive(true);
    const at = cellAt(event);
    last.current = at;
    if (!at) return;
    const next = new Map(latest.current);
    // Nog een tik op wat je net zette, haalt het weer weg.
    if (next.get(keyOf(at.x, at.y))?.color === color) next.delete(keyOf(at.x, at.y));
    else put(next, at.x, at.y);
    change(next);
  };
  const move = (event: GestureResponderEvent) => {
    const at = cellAt(event);
    const from = last.current;
    if (!at || (from && at.x === from.x && at.y === from.y)) return;
    const next = new Map(latest.current);
    // Van het vorige pixel naar dit, zodat een snelle veeg geen gaten laat.
    const steps = from ? Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y)) : 1;
    const origin = from ?? at;
    for (let step = 1; step <= steps; step += 1) {
      put(next, Math.round(origin.x + ((at.x - origin.x) * step) / steps), Math.round(origin.y + ((at.y - origin.y) * step) / steps));
    }
    last.current = at;
    change(next);
  };
  const end = () => {
    onActive(false);
    last.current = null;
  };

  const save = () => {
    setBusy(true);
    paintStudyWall(groupId, [...pending.values()])
      .then((next) => {
        onSaved(next);
        change(NOTHING);
      })
      .catch((error: unknown) => {
        const code = error instanceof ApiError ? (error.code as AppStudyWallErrorCode | undefined) : undefined;
        Alert.alert(
          t('Dat lukte niet', 'That did not work'),
          code === 'NOT_ENOUGH_PIXELS'
            ? t('Zoveel pixels heb je niet meer.', 'You do not have that many pixels left.')
            : messageFor(error instanceof Error ? error : null),
        );
        void onReload();
      })
      .finally(() => setBusy(false));
  };

  const rows = useMemo(
    () =>
      Array.from({ length: VIEW }, (_, row) => {
        const y = view.y + row;
        let cells = '';
        for (let col = 0; col < VIEW; col += 1) {
          const x = view.x + col;
          const own = pending.get(keyOf(x, y));
          cells += own ? own.color.toString(36) : (wall.pixels[(y + halfH) * wall.width + x + halfW] ?? '.');
        }
        return cells;
      }),
    [view, pending, wall, halfW, halfH],
  );
  const swatch = Math.floor((width - 6 * (SWATCHES_PER_ROW - 1)) / SWATCHES_PER_ROW);

  return (
    <>
      <View
        pointerEvents="box-only"
        accessibilityLabel={t('De hele muur', 'The whole wall')}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          onActive(true);
          look(event);
        }}
        onResponderMove={look}
        onResponderRelease={end}
        onResponderTerminate={end}
      >
        <WallImage wall={wall} width={width}>
          {[...pending.values()].map((pixel) => (
            <View
              key={keyOf(pixel.x, pixel.y)}
              style={[
                styles.dot,
                {
                  left: (pixel.x + halfW) * small,
                  top: (pixel.y + halfH) * small,
                  width: small,
                  height: small,
                  backgroundColor: STUDY_DRAWING_PALETTE[pixel.color],
                },
              ]}
            />
          ))}
          <View
            style={[styles.frame, { left: (view.x + halfW) * small, top: (view.y + halfH) * small, width: VIEW * small, height: VIEW * small }]}
          >
            <View style={styles.frameInner} />
          </View>
        </WallImage>
      </View>

      <View
        style={[styles.board, { width: board, height: board }]}
        pointerEvents="box-only"
        accessibilityLabel={t('Tekenblad', 'Drawing board')}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={start}
        onResponderMove={move}
        onResponderRelease={end}
        onResponderTerminate={end}
      >
        {rows.map((cells, row) => (
          <Row key={row} cells={cells} size={cell} />
        ))}
      </View>

      <View style={styles.palette}>
        {STUDY_DRAWING_PALETTE.map((hex, index) => (
          <Pressable
            key={hex}
            accessibilityRole="button"
            accessibilityLabel={t(`Kleur ${index + 1}`, `Colour ${index + 1}`)}
            accessibilityState={{ selected: index === color }}
            onPress={() => setColor(index)}
            hitSlop={3}
            style={[styles.ring, { width: swatch, height: swatch }, index === color && styles.ringOn]}
          >
            <View style={[styles.swatch, { backgroundColor: hex }]} />
          </Pressable>
        ))}
      </View>

      <View style={styles.foot}>
        <View style={styles.text}>
          <Text style={styles.title}>{left === 1 ? t('Nog 1 pixel', '1 pixel left') : t(`Nog ${left} pixels`, `${left} pixels left`)}</Text>
          {left === 0 && pending.size === 0 ? <Text style={styles.hint}>{nextPixelText(wall)}</Text> : null}
        </View>
        {pending.size > 0 ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Ongedaan maken', 'Undo')}
              onPress={() => change(new Map([...pending].slice(0, -1)))}
              style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
            >
              <Undo2 color={COLORS.strong} size={20} />
            </Pressable>
            <Button label={t('Bewaren', 'Save')} onPress={save} busy={busy} />
          </>
        ) : null}
      </View>
    </>
  );
}

/** Eén rij van het blad; enkel een rij die veranderde, tekent opnieuw. */
const Row = memo(function Row({ cells, size }: { cells: string; size: number }) {
  return (
    <View style={styles.row}>
      {Array.from(cells, (char, index) => (
        <View
          key={index}
          style={[styles.cell, { width: size, height: size, backgroundColor: STUDY_DRAWING_PALETTE[parseInt(char, 36)] ?? PLASTER }]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  dot: { position: 'absolute' },
  // Navy met een witte lijn erin: zo zie je het kader op elke kleur.
  frame: { position: 'absolute', borderWidth: 2, borderColor: '#0E1A36' },
  frameInner: { flex: 1, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.85)' },
  board: { alignSelf: 'center', borderRadius: 10, overflow: 'hidden', backgroundColor: PLASTER },
  row: { flexDirection: 'row' },
  cell: { borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(14, 26, 54, 0.14)' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: SPACING.xs },
  ring: { padding: 2, borderRadius: 9, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: COLORS.strong },
  swatch: { flex: 1, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.controlBorder },
  foot: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 52 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  undo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  pressed: { opacity: 0.6 },
});
