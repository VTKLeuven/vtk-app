import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, RefreshControl, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STUDY_DRAWING_PALETTE, STUDY_WALL_BATCH, STUDY_WALL_PIXEL_SECONDS, type AppStudyWall, type AppStudyWallErrorCode } from '../../api/contract';
import { ApiError } from '../../api/client';
import { fetchStudyWall, paintStudyWall } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { PLASTER } from '../../blokken/muur';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { WallImage, nextPixelText } from '../../components/studies/BlokMuur';
import { DRAWING_HISTORY, DrawingPalette, DrawingTools, PixelGrid, SWATCH, SWATCH_GAP, type DrawingTool } from '../../components/studies/DrawingControls';
import { CARD_SHADOW } from '../../components/HomeSection';
import { useHideTabBar } from '../../components/spel/wereld/immersive';
import { Button, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { t } from '../../i18n';
import { useScreenSize, useWide } from '../../layout';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';

const PIXEL_MINUTES = STUDY_WALL_PIXEL_SECONDS / 60;
const PIXEL_RULE = t(
  `Je krijgt een pixel voor elke ${PIXEL_MINUTES} minuten dat je studeert.`,
  `You get a pixel for every ${PIXEL_MINUTES} minutes you study.`,
);

/** Zoveel pixels breed en hoog is het stuk waarin je tekent. */
const VIEW = 25;
/** Zolang de muur open staat, zie je wat de anderen tekenen. */
const REFRESH_MS = 15_000;
/** Op een telefoon acht kleuren naast elkaar, zodat het palet drie rijen hoog is. */
const SWATCHES_PER_ROW = 8;
const TIGHT_GAP = 3;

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
  // Wat er naast het tekenblad staat: de kop, de hele muur met ernaast hoeveel pixels je hebt, het gerei en de kleuren.
  const overview = Math.round(Math.min(full * 0.6, 360));
  const tight = full < SWATCHES_PER_ROW * (SWATCH + SWATCH_GAP) + SWATCH;
  const swatch = tight ? Math.min(SWATCH, Math.floor((full - TIGHT_GAP * (SWATCHES_PER_ROW - 1)) / SWATCHES_PER_ROW)) : SWATCH;
  const swatchGap = tight ? TIGHT_GAP : SWATCH_GAP;
  const swatchRows = Math.ceil(STUDY_DRAWING_PALETTE.length / Math.floor((full + swatchGap) / (swatch + swatchGap)));
  const around =
    insets.top + insets.bottom + 76 + overview / 2 + 44 + swatchRows * (swatch + swatchGap) + SPACING.md * 5 + SPACING.lg * 2;
  // Een geheel aantal punten per pixel, zodat elk vakje precies even groot is.
  const cell = Math.floor(Math.min(full - SPACING.md * 2, Math.max(250, height - around)) / VIEW);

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
        <View style={[styles.column, { width: full }]}>
          <Wall
            groupId={id}
            wall={wall}
            width={overview}
            cell={cell}
            swatch={swatch}
            swatchGap={swatchGap}
            onActive={setBusyDrawing}
            onSaved={resource.set}
            onReload={resource.reload}
          />
        </View>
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
  cell,
  swatch,
  swatchGap,
  onActive,
  onSaved,
  onReload,
}: {
  groupId: string;
  wall: AppStudyWall;
  /** Hoe breed de hele muur staat. */
  width: number;
  /** Hoe groot een pixel is op het tekenblad. */
  cell: number;
  swatch: number;
  swatchGap: number;
  onActive: (active: boolean) => void;
  onSaved: (wall: AppStudyWall) => void;
  onReload: () => Promise<void>;
}) {
  const [color, setColor] = useState(0);
  const [tool, setTool] = useState<DrawingTool>('pen');
  const [pending, setPending] = useState<Pending>(NOTHING);
  const [busy, setBusy] = useState(false);
  // Linksboven van het stuk dat je groot ziet, geteld vanaf het midden van de muur.
  const [view, setView] = useState({ x: -Math.floor(VIEW / 2), y: -Math.floor(VIEW / 2) });
  const halfW = wall.width / 2;
  const halfH = wall.height / 2;

  // Een snelle veeg geeft meerdere bewegingen voor er opnieuw getekend wordt.
  const latest = useRef(pending);
  const last = useRef<{ x: number; y: number } | null>(null);
  // Ongedaan maken gaat per aanraking: alles wat er bijkwam tussen je vinger neerzetten en loslaten.
  const history = useRef<Pending[]>([]);
  const before = useRef<Pending | null>(null);
  const change = (next: Pending) => {
    latest.current = next;
    setPending(next);
  };
  const remember = (state: Pending) => {
    history.current = [...history.current.slice(-(DRAWING_HISTORY - 1)), state];
  };
  /** Een stap in de lopende aanraking; wat niets verandert, is ook geen stap terug. */
  const step = (next: Pending, changed: boolean) => {
    if (!changed) return;
    if (before.current) remember(before.current);
    before.current = null;
    change(next);
  };
  const left = Math.max(0, wall.left - pending.size);
  const board = cell * VIEW;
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
  /** De kleur op deze plaats, met wat je er zelf net zette, in base 36; `.` is kaal. */
  const charAt = (state: Pending, x: number, y: number) => state.get(keyOf(x, y))?.color.toString(36) ?? onWall(x, y);
  type Draft = Map<string, { x: number; y: number; color: number }>;
  /**
   * Eén pixel, zolang je er hebt; van kleur wisselen kost er geen extra. De gom haalt weg wat je zelf nog
   * niet bewaarde: wat al op de muur staat, blijft tot iemand erover tekent.
   */
  const put = (next: Draft, x: number, y: number): boolean => {
    const key = keyOf(x, y);
    // Wat er al zo staat, zou een pixel kosten voor niets.
    if (tool === 'gum' || onWall(x, y) === color.toString(36)) return next.delete(key);
    if (next.get(key)?.color === color || (!next.has(key) && next.size >= wall.left)) return false;
    next.set(key, { x, y, color });
    return true;
  };
  /** De emmer: van waar je tikt naar buiten, binnen het stuk dat je ziet en zolang je pixels hebt. */
  const pour = (next: Draft, at: { x: number; y: number }): boolean => {
    const from = charAt(latest.current, at.x, at.y);
    if (from === color.toString(36)) return false;
    const seen = new Set([keyOf(at.x, at.y)]);
    const queue = [at];
    let changed = false;
    for (let index = 0; index < queue.length; index += 1) {
      const { x, y } = queue[index];
      if (put(next, x, y)) changed = true;
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        const inside = nx >= view.x && ny >= view.y && nx < view.x + VIEW && ny < view.y + VIEW;
        if (!inside || seen.has(keyOf(nx, ny)) || charAt(latest.current, nx, ny) !== from) continue;
        seen.add(keyOf(nx, ny));
        queue.push({ x: nx, y: ny });
      }
    }
    return changed;
  };
  const start = (event: GestureResponderEvent) => {
    onActive(true);
    const at = cellAt(event);
    last.current = null;
    before.current = latest.current;
    if (!at) return;
    if (tool === 'pipet') {
      const picked = parseInt(charAt(latest.current, at.x, at.y), 36);
      if (Number.isNaN(picked)) return;
      setColor(picked);
      setTool('pen');
      return;
    }
    const next = new Map(latest.current);
    if (tool === 'emmer') {
      step(next, pour(next, at));
      return;
    }
    last.current = at;
    step(next, put(next, at.x, at.y));
  };
  const move = (event: GestureResponderEvent) => {
    if (tool !== 'pen' && tool !== 'gum') return;
    const at = cellAt(event);
    const from = last.current;
    if (!at || (from && at.x === from.x && at.y === from.y)) return;
    const next = new Map(latest.current);
    // Van het vorige pixel naar dit, zodat een snelle veeg geen gaten laat.
    const origin = from ?? at;
    const steps = Math.max(1, Math.abs(at.x - origin.x), Math.abs(at.y - origin.y));
    let changed = false;
    for (let index = from ? 1 : 0; index <= steps; index += 1) {
      const x = Math.round(origin.x + ((at.x - origin.x) * index) / steps);
      const y = Math.round(origin.y + ((at.y - origin.y) * index) / steps);
      if (put(next, x, y)) changed = true;
    }
    last.current = at;
    step(next, changed);
  };
  const end = () => {
    onActive(false);
    last.current = null;
    before.current = null;
  };
  const undo = () => {
    const previous = history.current.pop();
    if (previous) change(previous);
  };
  const clear = () => {
    if (latest.current.size === 0) return;
    Alert.alert(
      t('Alles wissen?', 'Clear everything?'),
      t('Wat je nog niet bewaarde, gaat weg. De muur zelf blijft.', 'What you did not save yet goes away. The wall itself stays.'),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        {
          text: t('Wissen', 'Clear'),
          style: 'destructive',
          onPress: () => {
            remember(latest.current);
            change(NOTHING);
          },
        },
      ],
    );
  };

  /**
   * De server neemt hoogstens `STUDY_WALL_BATCH` pixels in één keer, dus meer gaat in stukken. Na elk stuk
   * gaat enkel weg wat bewaard is: loopt het halverwege mis, dan staat de rest er nog.
   */
  const save = async () => {
    setBusy(true);
    try {
      const keys = [...latest.current.keys()];
      for (let index = 0; index < keys.length; index += STUDY_WALL_BATCH) {
        const batch = keys.slice(index, index + STUDY_WALL_BATCH).flatMap((key) => latest.current.get(key) ?? []);
        if (batch.length === 0) continue;
        const saved = await paintStudyWall(groupId, batch);
        const rest = new Map(latest.current);
        for (const pixel of batch) {
          const key = keyOf(pixel.x, pixel.y);
          if (rest.get(key)?.color === pixel.color) rest.delete(key);
        }
        onSaved(saved);
        history.current = [];
        change(rest);
      }
    } catch (error) {
      const code = error instanceof ApiError ? (error.code as AppStudyWallErrorCode | undefined) : undefined;
      Alert.alert(
        t('Dat lukte niet', 'That did not work'),
        code === 'NOT_ENOUGH_PIXELS'
          ? t('Zoveel pixels heb je niet meer.', 'You do not have that many pixels left.')
          : messageFor(error instanceof Error ? error : null),
      );
      void onReload();
    } finally {
      setBusy(false);
    }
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

  return (
    <>
      <View style={styles.top}>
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
              <Dot
                key={keyOf(pixel.x, pixel.y)}
                left={(pixel.x + halfW) * small}
                top={(pixel.y + halfH) * small}
                size={small}
                color={STUDY_DRAWING_PALETTE[pixel.color]}
              />
            ))}
            <View
              style={[styles.frame, { left: (view.x + halfW) * small, top: (view.y + halfH) * small, width: VIEW * small, height: VIEW * small }]}
            >
              <View style={styles.frameInner} />
            </View>
          </WallImage>
        </View>
        <View style={styles.side}>
          <Text style={styles.title}>{left === 1 ? t('Nog 1 pixel', '1 pixel left') : t(`Nog ${left} pixels`, `${left} pixels left`)}</Text>
          {/* De knop komt over de uitleg, zodat het tekenblad eronder niet verschuift bij je eerste pixel. */}
          <View style={styles.under}>
            <Text style={[styles.hint, pending.size > 0 && styles.hidden]} accessibilityElementsHidden={pending.size > 0}>
              {left === 0 && pending.size === 0 ? nextPixelText(wall) : PIXEL_RULE}
            </Text>
            {pending.size > 0 ? (
              <View style={styles.save}>
                <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={busy} />
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.card}>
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
          <PixelGrid count={VIEW} cell={cell} />
        </View>
        <DrawingTools tool={tool} onTool={setTool} onUndo={undo} onClear={clear} />
      </View>

      <DrawingPalette color={color} tool={tool} onColor={setColor} onTool={setTool} size={swatch} gap={swatchGap} />
    </>
  );
}

/** Een pixel die je nog niet bewaarde, op de hele muur; het kunnen er honderden zijn, dus enkel een nieuwe tekent. */
const Dot = memo(function Dot({ left, top, size, color }: { left: number; top: number; size: number; color: string }) {
  return <View style={[styles.dot, { left, top, width: size, height: size, backgroundColor: color }]} />;
});

/** Eén rij van het blad; enkel een rij die veranderde, tekent opnieuw. */
const Row = memo(function Row({ cells, size }: { cells: string; size: number }) {
  return (
    <View style={styles.row}>
      {Array.from(cells, (char, index) => (
        <View
          key={index}
          style={{ width: size, height: size, backgroundColor: STUDY_DRAWING_PALETTE[parseInt(char, 36)] ?? PLASTER }}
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
  board: { borderRadius: 8, overflow: 'hidden', backgroundColor: PLASTER },
  row: { flexDirection: 'row' },
  column: { alignSelf: 'center', gap: SPACING.md },
  top: { flexDirection: 'row', gap: SPACING.md },
  side: { flex: 1, minWidth: 0, gap: SPACING.sm },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  under: { minHeight: 52 },
  hidden: { opacity: 0 },
  save: { position: 'absolute', top: 0, left: 0, right: 0 },
  card: { backgroundColor: COLORS.raised, borderRadius: 20, padding: SPACING.md, gap: SPACING.md, alignItems: 'center', ...CARD_SHADOW },
});
