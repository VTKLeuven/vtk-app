import { Eraser, PaintBucket, Pencil, Pipette, Plus, Trash2, Undo2 } from 'lucide-react-native';
import { memo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';

import { STUDY_AVATAR_DRAWN, STUDY_DRAWING_PRICE, STUDY_DRAWING_SLOTS, type AppStudyShop } from '../api/contract';
import { fetchStudyShop, updateStudyShop } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { BACKGROUND, EMPTY, PALETTE, SIZE, colorAt, fill, paint } from '../avatar/drawing';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { barMargin, useTabBarSpace } from '../components/TabBar';
import { YellowHead } from '../components/YellowHead';
import { shopErrorText } from '../components/studies/BlokDoelen';
import { Coins, DrawingImage } from '../components/studies/blokArt';
import { Button, ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';

type Tool = 'pen' | 'gum' | 'emmer' | 'pipet';
const TOOLS: { value: Tool; label: string; Icon: typeof Pencil }[] = [
  { value: 'pen', label: t('Potlood', 'Pencil'), Icon: Pencil },
  { value: 'gum', label: t('Gom', 'Eraser'), Icon: Eraser },
  { value: 'emmer', label: t('Emmer', 'Fill'), Icon: PaintBucket },
  { value: 'pipet', label: t('Pipet', 'Colour picker'), Icon: Pipette },
];
/** Zoveel stappen terug. */
const HISTORY = 40;
const KEY = `avatar:${STUDY_AVATAR_DRAWN}`;

/**
 * Je eigen avatar tekenen (december 2026): 20 bij 20 pixels, zoals de andere avatars, in
 * de kleuren van die avatars, op drie plaatsen naast elkaar. Tekenen en bewaren is gratis, zodat je al tekent terwijl je
 * spaart; pas om ze in de ranglijst in de plaats van je foto te zetten, koop je het
 * tekenblad (`STUDY_DRAWING_PRICE`).
 */
export default function TekenenScreen() {
  const { width } = useWindowDimensions();
  const resource = useResource('studeren-winkel', fetchStudyShop);
  const [fresh, setFresh] = useState<AppStudyShop | null>(null);
  const shop = fresh ?? resource.data;
  const [slot, setSlot] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<(string | null)[]>(() => Array.from({ length: STUDY_DRAWING_SLOTS }, () => null));
  const [color, setColor] = useState(0);
  const [tool, setTool] = useState<Tool>('pen');
  const [drawingNow, setDrawingNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const history = useRef<string[]>([]);
  const last = useRef<number | null>(null);
  const tabSpace = useTabBarSpace();

  const head = (
    <YellowHead
      title={t('Je avatar tekenen', 'Draw your avatar')}
      back
      right={shop ? <Coins amount={shop.coins} size={28} color={HEAD.ink} /> : undefined}
    />
  );
  if (!shop) {
    return (
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je tekening ophalen', 'Loading your drawing')} />
        )}
      </HeadScroll>
    );
  }

  const savedAll = shop.drawings ?? [];
  const wornSlot = shop.avatar === STUDY_AVATAR_DRAWN ? (shop.drawingSlot ?? 0) : null;
  // Je opent op de tekening die je draagt.
  const current = slot ?? wornSlot ?? 0;
  const saved = savedAll[current] ?? null;
  const draft = drafts[current];
  const drawing = draft ?? saved ?? EMPTY;
  const changed = draft !== null && (drawing !== (saved ?? EMPTY) || !saved);
  const owned = shop.owned.includes(KEY);
  const wearing = wornSlot === current;
  const setDraft = (next: string | null | ((value: string | null) => string)) =>
    setDrafts((all) => all.map((value, index) => (index === current ? (typeof next === 'function' ? next(value) : next) : value)));
  const pick = (index: number) => {
    history.current = [];
    setSlot(index);
  };
  const short = STUDY_DRAWING_PRICE - shop.coins;

  const board = Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 420);
  const cell = board / SIZE;

  const remember = () => {
    history.current = [...history.current.slice(-(HISTORY - 1)), drawing];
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
    setDraft((value) => {
      let next = value ?? saved ?? EMPTY;
      if (from === null) return paint(next, to, ink);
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
      return next;
    });
  };
  const start = (event: GestureResponderEvent) => {
    const at = cellAt(event);
    setDrawingNow(true);
    last.current = null;
    if (at === null) return;
    if (tool === 'pipet') {
      setColor(colorAt(drawing, at));
      setTool('pen');
      return;
    }
    remember();
    if (tool === 'emmer') {
      setDraft(fill(drawing, at, color));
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
    setDrawingNow(false);
    last.current = null;
  };
  const undo = () => {
    const previous = history.current.pop();
    if (previous !== undefined) setDraft(previous);
  };
  const clear = () => {
    Alert.alert(t('Alles wissen?', 'Clear everything?'), t('Je begint dan met een leeg blad.', 'You start again with an empty sheet.'), [
      { text: t('Annuleren', 'Cancel'), style: 'cancel' },
      {
        text: t('Wissen', 'Clear'),
        style: 'destructive',
        onPress: () => {
          remember();
          setDraft(EMPTY);
        },
      },
    ]);
  };

  const act = async (steps: () => Promise<void>) => {
    setBusy(true);
    try {
      await steps();
      void resource.refresh();
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
    } finally {
      setBusy(false);
    }
  };
  const save = () =>
    act(async () => {
      setFresh(await updateStudyShop({ drawing, slot: current }));
      setDraft(null);
    });
  const wear = (on: boolean) =>
    act(async () => setFresh(await updateStudyShop(on ? { avatar: STUDY_AVATAR_DRAWN, slot: current } : { avatar: null })));
  const remove = () =>
    Alert.alert(t('Tekening verwijderen?', 'Delete drawing?'), undefined, [
      { text: t('Annuleren', 'Cancel'), style: 'cancel' },
      {
        text: t('Verwijderen', 'Delete'),
        style: 'destructive',
        onPress: () =>
          void act(async () => {
            setFresh(await updateStudyShop({ drawing: null, slot: current }));
            history.current = [];
            setDraft(null);
          }),
      },
    ]);
  const buy = () =>
    Alert.alert(
      t('Tekenblad kopen?', 'Buy the drawing board?'),
      t(
        `Voor ${STUDY_DRAWING_PRICE} bakstenen staat je tekening in de plaats van je foto. Daarna teken je zo vaak je wil.`,
        `For ${STUDY_DRAWING_PRICE} bricks your drawing replaces your photo. After that you can redraw it as often as you like.`,
      ),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        {
          text: t('Kopen', 'Buy'),
          onPress: () =>
            void act(async () => {
              if (changed || !saved) await updateStudyShop({ drawing, slot: current });
              setDraft(null);
              await updateStudyShop({ buy: KEY });
              setFresh(await updateStudyShop({ avatar: STUDY_AVATAR_DRAWN, slot: current }));
            }),
        },
      ],
    );

  return (
    <View style={styles.root}>
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content} scrollEnabled={!drawingNow}>
        <View style={styles.slots} accessibilityRole="tablist">
          {Array.from({ length: STUDY_DRAWING_SLOTS }, (_, index) => {
            const on = index === current;
            const shown = drafts[index] ?? savedAll[index] ?? null;
            return (
              <Pressable
                key={index}
                accessibilityRole="tab"
                accessibilityLabel={t(`Tekening ${index + 1}`, `Drawing ${index + 1}`)}
                accessibilityState={{ selected: on }}
                onPress={() => pick(index)}
                style={({ pressed }) => [styles.slot, on && styles.slotOn, pressed && styles.pressed]}
              >
                {shown ? (
                  <DrawingImage drawing={shown} size={52} />
                ) : (
                  <View style={styles.slotEmpty}>
                    <Plus color={COLORS.muted} size={22} />
                  </View>
                )}
                <Text style={styles.slotText} numberOfLines={1}>
                  {wornSlot === index
                    ? t('Draag je', 'Wearing')
                    : drafts[index] !== null
                      ? t('Niet bewaard', 'Not saved')
                      : savedAll[index]
                        ? t(`Tekening ${index + 1}`, `Drawing ${index + 1}`)
                        : t('Leeg', 'Empty')}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.card}>
          <View
            style={[styles.board, { width: board, height: board }]}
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
              <Row key={row} cells={drawing.slice(row * SIZE, row * SIZE + SIZE)} size={cell} />
            ))}
          </View>

          <View style={styles.tools}>
            {TOOLS.map(({ value, label, Icon }) => {
              const on = tool === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: on }}
                  onPress={() => setTool(value)}
                  style={({ pressed }) => [styles.tool, on && styles.toolOn, pressed && styles.pressed]}
                >
                  <Icon color={on ? COLORS.onSelectedAccent : COLORS.strong} size={20} />
                </Pressable>
              );
            })}
            <View style={styles.flex} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Ongedaan maken', 'Undo')}
              onPress={undo}
              style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
            >
              <Undo2 color={COLORS.strong} size={20} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Alles wissen', 'Clear everything')}
              onPress={clear}
              style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
            >
              <Trash2 color={COLORS.strong} size={20} />
            </Pressable>
          </View>
        </View>

        <View style={styles.palette}>
          {PALETTE.map((hex, index) => {
            const on = index === color && tool !== 'gum';
            return (
              <Pressable
                key={hex}
                accessibilityRole="button"
                accessibilityLabel={t(`Kleur ${index + 1}`, `Colour ${index + 1}`)}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setColor(index);
                  if (tool === 'gum' || tool === 'pipet') setTool('pen');
                }}
                style={[styles.swatchRing, on && styles.swatchRingOn]}
              >
                <View style={[styles.swatch, { backgroundColor: hex }]} />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.preview}>
          <DrawingImage drawing={drawing} size={56} />
          <DrawingImage drawing={drawing} size={36} />
          <Text style={[styles.hint, styles.flex]}>
            {t('Zo sta je in de ranglijst van je groep.', 'This is how you appear on your group leaderboard.')}
          </Text>
        </View>

        {saved && !changed ? (
          <Text style={styles.link} onPress={remove}>
            {t('Deze tekening verwijderen', 'Delete this drawing')}
          </Text>
        ) : null}

        {saved && !changed ? (
          owned ? (
            <View style={styles.wearRow}>
              <Text style={[styles.body, styles.flex]}>
                {wearing
                  ? t('Je tekening staat in de ranglijst in de plaats van je foto.', 'Your drawing replaces your photo on the leaderboard.')
                  : wornSlot !== null
                    ? t(`In de ranglijst staat nu tekening ${wornSlot + 1}.`, `The leaderboard now shows drawing ${wornSlot + 1}.`)
                    : t('In de ranglijst staat nu je foto of een andere avatar.', 'The leaderboard now shows your photo or another avatar.')}
              </Text>
              <Button
                label={wearing ? t('Toon mijn foto', 'Show my photo') : t('Gebruik deze', 'Use this one')}
                variant="ghost"
                disabled={busy}
                onPress={() => void wear(!wearing)}
              />
            </View>
          ) : (
            <View style={styles.wearRow}>
              <View style={styles.flex}>
                <Coins amount={STUDY_DRAWING_PRICE} size={22} />
                <Text style={styles.hint}>
                  {short > 0
                    ? t(`Je tekening is bewaard. Nog ${short} bakstenen, dan kan je ze dragen.`, `Your drawing is saved. ${short} more bricks and you can wear it.`)
                    : t('Je tekening is bewaard. Koop het tekenblad om ze te dragen.', 'Your drawing is saved. Buy the board to wear it.')}
                </Text>
              </View>
              <Button label={t('Kopen', 'Buy')} disabled={busy || short > 0} busy={busy} onPress={buy} />
            </View>
          )
        ) : null}

        <Text style={styles.hint}>
          {owned
            ? t(
                `Je bewaart ${STUDY_DRAWING_SLOTS} tekeningen naast elkaar en wisselt wanneer je wil; bewaren is altijd gratis.`,
                `You keep ${STUDY_DRAWING_SLOTS} drawings side by side and switch whenever you like; saving is always free.`,
              )
            : t(
                `Tekenen en bewaren is gratis, zodat je al kan beginnen terwijl je spaart. Om ze als avatar te dragen, koop je het tekenblad voor ${STUDY_DRAWING_PRICE} bakstenen.`,
                `Drawing and saving are free, so you can start while you save up. To wear it as your avatar, buy the board for ${STUDY_DRAWING_PRICE} bricks.`,
              )}
        </Text>
      </HeadScroll>

      {changed ? (
        <View style={[styles.bar, { marginBottom: barMargin(tabSpace) }]}>
          <View style={styles.flex}>
            <Text style={styles.barTotal}>{t('Gratis bewaren', 'Save for free')}</Text>
            {draft !== null ? (
              <Text
                style={styles.link}
                onPress={() => {
                  history.current = [];
                  setDraft(null);
                }}
              >
                {t('Terugzetten', 'Reset')}
              </Text>
            ) : null}
          </View>
          <View style={styles.barButton}>
            <Button label={t('Bewaren', 'Save')} disabled={busy} busy={busy} onPress={() => void save()} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Eén rij van het blad; enkel een rij die veranderde, tekent opnieuw. */
const Row = memo(function Row({ cells, size }: { cells: string; size: number }) {
  return (
    <View style={styles.row}>
      {Array.from(cells, (char, index) => (
        <View key={index} style={[styles.cell, { width: size, height: size, backgroundColor: PALETTE[parseInt(char, 36)] }]} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, gap: SPACING.lg },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  body: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  link: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong, textDecorationLine: 'underline' },
  slots: { flexDirection: 'row', gap: SPACING.sm },
  slot: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: SPACING.sm,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  slotOn: { borderColor: COLORS.strong },
  slotEmpty: {
    width: 52,
    height: 52,
    borderRadius: 52 * 0.28,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.ink },
  card: { backgroundColor: COLORS.raised, borderRadius: 20, padding: SPACING.md, gap: SPACING.md, alignItems: 'center', ...CARD_SHADOW },
  board: { borderRadius: RADIUS.sm, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  // Een zacht raster, zodat je ziet waar een pixel begint; in de avatar zelf staat het niet.
  cell: { borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(14, 26, 54, 0.1)' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, alignSelf: 'stretch' },
  tool: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: COLORS.selected },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  swatchRing: { width: 42, height: 42, borderRadius: 21, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  swatchRingOn: { borderColor: COLORS.strong },
  swatch: { flex: 1, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.controlBorder },
  preview: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  wearRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginHorizontal: SPACING.md,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.navy,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  barTotal: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  barButton: { minWidth: 130 },
});
