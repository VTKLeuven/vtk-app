import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';
import { useScreenSize } from '../layout';
import { useWebScrollRest } from '../webScroll';

/** Hoe lang na het openen de buren van het open tabblad erbij komen. */
const NEIGHBOUR_DELAY_MS = 250;

/**
 * De tabbladen van een tabscherm (Kalender, Studies, Tickets) naast elkaar, zodat
 * je ertussen veegt zoals tussen pagina's: de inhoud volgt je vinger één op één
 * en klikt native op haar plaats. Een tik op een pil in de kop schuift naar dat
 * tabblad.
 *
 * Tot eind november 2026 was dit `SwipeTabs`: een gebaar dat de inhoud een stukje
 * liet volgen en het nieuwe tabblad pas bij het loslaten opbouwde. Dat haperde,
 * want het oude tabblad sprong eerst naar de andere kant en het nieuwe kwam pas
 * halverwege de animatie in beeld.
 *
 * **Elk tabblad blijft staan zodra het één keer getekend is**, met zijn scroll en
 * zijn gegevens. Het open tabblad komt meteen; zijn buren kort daarna, zodat er
 * iets staat wanneer je begint te vegen, maar het openen van de tab er niet op
 * wacht. Een tabblad verder dan dat komt er pas wanneer je ernaartoe gaat.
 *
 * Een horizontale lijst in een tabblad (de dagen van de planning, de tickets van
 * een bestelling) gaat voor: die scrolt zelf, en pas daarbuiten veeg je van
 * tabblad.
 *
 * **De kop blijft staan; enkel de pagina schuift.** Elk tabblad tekent zijn eigen
 * gele kop (ze scrolt mee weg met zijn eigen scroll), maar `YellowHead` schuift
 * tijdens het vegen precies tegen de pager in (`usePagerHeadShift`), op de native
 * driver. Elke pagina knipt op haar rand, dus tijdens een veeg zie je links de
 * kop van het ene tabblad en rechts die van het andere, op dezelfde plaats.
 * Omdat elk tabblad de pil van het **open** tabblad als gekozen toont (niet zijn
 * eigen), zijn die twee helften gelijk: één kop die stilstaat, en de pil
 * verspringt pas wanneer de nieuwe pagina op haar plaats staat.
 */

type PagerPage = { scrollX: Animated.Value; offset: number };
const PagerPageContext = createContext<PagerPage | null>(null);

/**
 * De verschuiving die een kop in een tabblad van een `TabPager` op zijn plaats
 * houdt terwijl de pagina opzij schuift. Buiten een pager: niets.
 */
export function usePagerHeadShift() {
  const page = useContext(PagerPageContext);
  return useMemo(
    () => (page ? { transform: [{ translateX: Animated.subtract(page.scrollX, page.offset) }] } : null),
    [page],
  );
}

const PagerLockContext = createContext<((locked: boolean) => void) | null>(null);

/**
 * Houdt de pager tegen zolang je vinger op een eigen rij ligt die je opzij veegt (de
 * gebouwen van Blokken). Zonder geeft iOS een veeg aan het einde van die rij door, en
 * sta je ineens op het volgende tabblad. Spreid het resultaat op de `ScrollView`.
 */
export function usePagerLock() {
  const setLocked = useContext(PagerLockContext);
  const dragging = useRef(false);
  useEffect(() => () => setLocked?.(false), [setLocked]);
  return useMemo(() => {
    // Android stuurt `onTouchCancel` zodra de rij zelf begint te schuiven; dan
    // beslist het einde van dat schuiven.
    const release = () => {
      if (!dragging.current) setLocked?.(false);
    };
    return {
      onTouchStart: () => setLocked?.(true),
      onTouchEnd: release,
      onTouchCancel: release,
      onScrollBeginDrag: () => {
        dragging.current = true;
        setLocked?.(true);
      },
      onScrollEndDrag: () => {
        dragging.current = false;
        setLocked?.(false);
      },
    };
  }, [setLocked]);
}

/**
 * De scroll van de pager, met het slot als eigen state: de pagina's komen als
 * `children` binnen en tekenen dus niet opnieuw wanneer het slot verandert.
 */
function LockableScroll({
  onUnlock,
  children,
  ...props
}: React.ComponentProps<typeof Animated.ScrollView> & { onUnlock: () => void }) {
  const [locked, setLocked] = useState(false);
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !locked) onUnlock();
    was.current = locked;
  }, [locked, onUnlock]);
  return (
    <PagerLockContext.Provider value={setLocked}>
      <Animated.ScrollView {...props} scrollEnabled={!locked}>
        {children}
      </Animated.ScrollView>
    </PagerLockContext.Provider>
  );
}

export function TabPager<T extends string>({
  value,
  options,
  onChange,
  renderPage,
  style,
}: {
  value: T;
  /** De tabbladen in de volgorde van de pillen. */
  options: readonly T[];
  onChange: (next: T) => void;
  renderPage: (option: T, active: boolean) => ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const scroller = useRef<ScrollViewInstance>(null);
  // Een tabscherm is zo breed als het scherm; `onLayout` zet het recht als dat niet zo is.
  const { width: windowWidth } = useScreenSize();
  const [width, setWidth] = useState(() => Math.round(windowWidth));
  const index = Math.max(0, options.indexOf(value));

  // Welke tabbladen al getekend zijn.
  const [mounted, setMounted] = useState<ReadonlySet<T>>(() => new Set([value]));
  if (!mounted.has(value)) setMounted(new Set([...mounted, value]));
  const before = options[index - 1];
  const after = options[index + 1];
  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted((previous) => {
        const next = new Set(previous);
        if (before) next.add(before);
        if (after) next.add(after);
        return next.size === previous.size ? previous : next;
      });
    }, NEIGHBOUR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [before, after]);

  // Het tabblad waar de pager nu staat, zodat een veeg die er al is niet nog
  // eens geanimeerd wordt wanneer `value` volgt.
  // Waar de pager staat, voor de kop die moet blijven staan.
  const [scrollX] = useState(() => new Animated.Value(index * width));
  const offset = useRef(index * width);
  useEffect(() => {
    const id = scrollX.addListener(({ value: x }) => {
      offset.current = x;
    });
    return () => scrollX.removeListener(id);
  }, [scrollX]);
  // Kwam het slot net te laat, dan was de pager al een stukje mee en bleef hij daar hangen.
  const straighten = useCallback(() => {
    const target = Math.round(offset.current / width) * width;
    if (width > 0 && Math.abs(offset.current - target) > 1) scroller.current?.scrollTo({ x: target, animated: true });
  }, [width]);
  // `options` is vaak een nieuwe array met dezelfde inhoud; de sleutel verandert enkel mee met de inhoud.
  const optionsKey = options.join('|');
  const pages = useMemo(
    () => new Map(optionsKey.split('|').map((option, at) => [option, { scrollX, offset: at * width }])),
    [optionsKey, scrollX, width],
  );

  /**
   * Zet de waarde achter de kop op de plaats waar de pager stilstaat, zonder op een
   * scroll-event te rekenen. `contentOffset` hieronder doet de pager op iOS en Android
   * meteen springen, en dat geeft maar één event. Op iOS hangt React Native de native
   * koppeling pas bij een volgende mount aan de scroll; springt de pager net dan (Kalender
   * die op Evenementen opent), dan ging dat event verloren en stond de gele kop een heel
   * scherm opzij, onzichtbaar, tot de volgende veeg (21 december 2026).
   * Op het web springt er niets: daar schuift de pager, met een event per stap.
   */
  const settleHead = useCallback(
    (at: number) => {
      if (Platform.OS !== 'web') scrollX.setValue(at * width);
    },
    [scrollX, width],
  );

  const shown = useRef(index);
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (width === 0) return;
    settleHead(index);
    if (!placed.current) {
      placed.current = true;
      shown.current = index;
      scroller.current?.scrollTo({ x: index * width, animated: false });
      return;
    }
    if (shown.current === index) return;
    shown.current = index;
    scroller.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width, settleHead]);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    // Een verborgen scherm kan 0 melden; dan zou elke pagina op dezelfde plaats komen te liggen.
    if (next > 0 && next !== width) {
      placed.current = false;
      setWidth(next);
    }
  };

  const settleAt = (x: number) => {
    if (width === 0) return;
    const at = Math.round(x / width);
    const option = options[Math.min(Math.max(at, 0), options.length - 1)];
    shown.current = at;
    settleHead(at);
    if (option && option !== value) onChange(option);
  };
  const onSettle = (event: NativeSyntheticEvent<NativeScrollEvent>) => settleAt(event.nativeEvent.contentOffset.x);
  const listener = useWebScrollRest(({ x }) => settleAt(x));
  // Op iOS en Android is `listener` er niet, en blijft deze koppeling dus dezelfde.
  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true, listener }),
    [scrollX, listener],
  );

  return (
    <View style={[styles.root, style]} onLayout={onLayout}>
      <LockableScroll
        ref={scroller}
        onUnlock={straighten}
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        directionalLockEnabled
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: index * width, y: 0 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onSettle}
        style={styles.root}
      >
        {options.map((option) => (
          // In de browser loopt Tab anders door de tabbladen ernaast, die je niet ziet.
          <View key={option} style={[styles.page, { width }]} {...(Platform.OS === 'web' ? { inert: option !== value } : null)}>
            <PagerPageContext.Provider value={pages.get(option) ?? null}>
              {mounted.has(option) ? renderPage(option, option === value) : null}
            </PagerPageContext.Provider>
          </View>
        ))}
      </LockableScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Knippen op de rand: zo vult de kop van elk tabblad precies zijn eigen stuk.
  page: { flex: 1, overflow: 'hidden' },
});
