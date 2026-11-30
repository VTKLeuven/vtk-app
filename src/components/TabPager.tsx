import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';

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
 */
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
  const { width: windowWidth } = useWindowDimensions();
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
  const shown = useRef(index);
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (width === 0) return;
    if (!placed.current) {
      placed.current = true;
      shown.current = index;
      scroller.current?.scrollTo({ x: index * width, animated: false });
      return;
    }
    if (shown.current === index) return;
    shown.current = index;
    scroller.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next !== width) {
      placed.current = false;
      setWidth(next);
    }
  };

  const onSettle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width === 0) return;
    const at = Math.round(event.nativeEvent.contentOffset.x / width);
    const option = options[Math.min(Math.max(at, 0), options.length - 1)];
    shown.current = at;
    if (option && option !== value) onChange(option);
  };

  return (
    <View style={[styles.root, style]} onLayout={onLayout}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        bounces={false}
        overScrollMode="never"
        directionalLockEnabled
        scrollsToTop={false}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentOffset={{ x: index * width, y: 0 }}
        onMomentumScrollEnd={onSettle}
        style={styles.root}
      >
        {options.map((option) => (
          <View key={option} style={[styles.page, { width }]}>
            {mounted.has(option) ? renderPage(option, option === value) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1 },
});
