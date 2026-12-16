import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useNavigation } from 'expo-router';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import type { AppStudyCityPeriod } from '../../api/contract';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { usePagerLock } from '../TabPager';
import { YellowRoundButton } from '../YellowHead';

/** Een dag, week, maand of academiejaar, en terugbladeren: Mijn Leuven en Statistieken. */

export const PERIODS: { value: AppStudyCityPeriod; label: string }[] = [
  { value: 'dag', label: t('Dag', 'Day') },
  { value: 'week', label: t('Week', 'Week') },
  { value: 'maand', label: t('Maand', 'Month') },
  { value: 'jaar', label: t('Jaar', 'Year') },
];

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', ...options });
const LONG_DAY = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT_DAY = formatter({ day: 'numeric', month: 'short' });
const MONTH = formatter({ month: 'long', year: 'numeric' });

export function rangeText(range: { period: AppStudyCityPeriod; from: string; to: string }): string {
  const from = new Date(`${range.from}T12:00:00Z`);
  const to = new Date(`${range.to}T12:00:00Z`);
  if (range.period === 'dag') return LONG_DAY.format(from);
  if (range.period === 'week') return `${SHORT_DAY.format(from)} ${t('tot', 'to')} ${SHORT_DAY.format(to)}`;
  if (range.period === 'maand') return MONTH.format(from);
  return t(
    `Academiejaar ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
    `Academic year ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
  );
}

/** Een groot getal met de periode eronder, en een pijl terug en een vooruit. */
export function PeriodStepper({
  title,
  line,
  hasOlder,
  back,
  onBack,
}: {
  title: string;
  line: string;
  hasOlder: boolean;
  /** 0 is de lopende periode. */
  back: number;
  onBack: (next: number) => void;
}) {
  return (
    <View style={styles.root}>
      <YellowRoundButton label={t('Vroeger', 'Earlier')} disabled={!hasOlder} onPress={() => onBack(back + 1)}>
        <ChevronLeft color={COLORS.strong} size={18} />
      </YellowRoundButton>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
      <YellowRoundButton label={t('Later', 'Later')} disabled={back === 0} onPress={() => onBack(back - 1)}>
        <ChevronRight color={COLORS.strong} size={18} />
      </YellowRoundButton>
    </View>
  );
}

/** Zoveel pixels opzij (of een snelle veeg), en een periode verder of terug. */
/**
 * Of er vóór een periode nog iets is, zoals elke pagina van een `PeriodPager` het meldt:
 * pas dan komt er links een vroegere pagina bij. `scope` is de soort periode (dag, week);
 * een andere soort begint opnieuw.
 */
export function useOlderMap(scope: string) {
  const [map, setMap] = useState<Record<string, boolean>>({});
  const report = useCallback(
    (back: number, value: boolean) =>
      setMap((current) => (current[`${scope}:${back}`] === value ? current : { ...current, [`${scope}:${back}`]: value })),
    [scope],
  );
  const hasOlder = useCallback((back: number) => map[`${scope}:${back}`] ?? false, [map, scope]);
  return { hasOlder, report };
}

/** Hoe lang na openen of wisselen de buurpagina's erbij komen, zodat openen en vegen vloeiend blijven. */
const NEIGHBOUR_DELAY_MS = 200;

/**
 * De periodes als pagina's naast elkaar (december 2026), zoals de tabbladen van Studies
 * (`TabPager`) en de dagen van Alma: een horizontale `ScrollView` met paging, dus de
 * inhoud volgt je vinger één op één en klikt native op haar plaats, en op en neer
 * scrollen blijft van het scherm. Er staan er hoogstens drie: vroeger, deze, later.
 * De zichtbare pagina tekent meteen; de buren volgen kort daarna zodat openen of wisselen
 * van groep niet tegelijk twee grote ranglijsten opbouwt, maar de buur er toch staat zodra
 * je veegt.
 *
 * Een pagina houdt haar `key` (haar `back`) wanneer ze in het midden komt, dus na het
 * vastklikken wordt niets opnieuw getekend: enkel de scroll springt naar het nieuwe
 * midden, met exact hetzelfde beeld. Een tik op een pijl (`onBack` vanuit de pagina)
 * schuift er geanimeerd naartoe. De hoogte volgt de pagina in het midden. Geef een
 * andere `key` bij een andere soort periode.
 */
export const PeriodPager = memo(function PeriodPager({
  back,
  hasOlder,
  onBack,
  renderPage,
}: {
  back: number;
  /** Of de periode `back` een vroegere heeft (`useOlderMap`). */
  hasOlder: (back: number) => boolean;
  onBack: (next: number) => void;
  renderPage: (back: number) => React.ReactNode;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(Math.round(windowWidth));
  const [heights, setHeights] = useState<Record<number, number>>({});
  const scroller = useRef<ScrollViewInstance>(null);
  const older = hasOlder(back);
  const olderPage = older ? back + 1 : null;
  const newerPage = back > 0 ? back - 1 : null;
  const pages = [...(olderPage !== null ? [olderPage] : []), back, ...(newerPage !== null ? [newerPage] : [])];
  const center = older ? 1 : 0;
  /** De periode die nu in beeld staat; na een veeg is dat al de nieuwe. */
  const visible = useRef(back);
  const [initialOffset] = useState(() => ({ x: center * Math.round(windowWidth), y: 0 }));
  // Sinds de groep een kamer van Blokken is (16 december 2026), ligt deze pager in die van
  // Studies: aan de rand mag een veeg niet doorlopen naar Cursusdienst.
  const lock = usePagerLock();

  // Welke pagina's al getekend zijn: de zichtbare altijd meteen, de buren na een korte pauze.
  const [mounted, setMounted] = useState<ReadonlySet<number>>(() => new Set([back]));
  if (!mounted.has(back)) setMounted(new Set([...mounted, back]));
  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted((previous) => {
        const next = new Set<number>([back]);
        if (olderPage !== null) next.add(olderPage);
        if (newerPage !== null) next.add(newerPage);
        if (next.size === previous.size && [...next].every((page) => previous.has(page))) return previous;
        return next;
      });
    }, NEIGHBOUR_DELAY_MS);
    return () => clearTimeout(timer);
  }, [back, olderPage, newerPage]);

  const mountNeighbors = () => {
    setMounted((previous) => {
      if ((olderPage === null || previous.has(olderPage)) && (newerPage === null || previous.has(newerPage))) return previous;
      const next = new Set(previous);
      if (olderPage !== null) next.add(olderPage);
      if (newerPage !== null) next.add(newerPage);
      return next;
    });
  };

  // Sinds iOS 26 veegt een stack over het hele scherm terug, en die native veeg won van
  // deze. Vanaf de rand blijft terugvegen werken.
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ fullScreenGestureEnabled: false });
    return () => navigation.setOptions({ fullScreenGestureEnabled: undefined });
  }, [navigation]);

  // Waar de scroll hoort te staan, voor wat na het tekenen nog bijstuurt.
  const target = useRef({ center, width });
  useLayoutEffect(() => {
    target.current = { center, width };
  }, [center, width]);
  /** Je vinger ligt op de pager of hij glijdt nog uit: dan stuurt niets bij. */
  const dragging = useRef(false);
  /** Een pijl schuift geanimeerd; tot dan stuurt niets bij. */
  const animatingUntil = useRef(0);
  /** Of de pager na het loslaten nog uitglijdt. */
  const gliding = useRef(false);

  const pageKey = pages.join(',');
  useLayoutEffect(() => {
    const at = pages.indexOf(visible.current);
    if (at >= 0 && at !== center) {
      // Een pijl: eerst waar je was, dan geanimeerd naar de nieuwe periode.
      animatingUntil.current = Date.now() + 600;
      scroller.current?.scrollTo({ x: at * width, animated: false });
      scroller.current?.scrollTo({ x: center * width, animated: true });
    } else {
      scroller.current?.scrollTo({ x: center * width, animated: false });
    }
    visible.current = back;
    // `pages` volgt uit `pageKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey, center, width, back]);

  /**
   * De scroll terug op de pagina in het midden zetten, na elke verandering van de inhoud.
   * Komt er links een vroegere periode bij, dan schuiven `maintainVisibleContentPosition`
   * en de `scrollTo` hierboven elk op hun moment, en op iOS raakte dat bij het openen van
   * een groot scherm (Praesidium) soms uit de pas: dan stond de pager op gisteren terwijl
   * `back` nog 0 was. Na het tekenen van de inhoud klopt het zo altijd.
   */
  const align = () => {
    if (dragging.current || Date.now() < animatingUntil.current) return;
    const { center: at, width: size } = target.current;
    scroller.current?.scrollTo({ x: at * size, animated: false });
  };

  const settle = (x: number) => {
    // Enkel een veeg kiest een andere periode. Een `scrollTo` zonder animatie meldt op iOS
    // ook het einde van een scroll, en die mag `back` niet verzetten.
    if (!dragging.current) return;
    dragging.current = false;
    const next = pages[Math.max(0, Math.min(pages.length - 1, Math.round(x / Math.max(1, width))))];
    if (next === undefined || next === back) return;
    visible.current = next;
    onBack(next);
  };

  const height = heights[back];
  return (
    <View
      style={styles.pagerFrame}
      onLayout={(event: LayoutChangeEvent) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next > 0 && next !== width) setWidth(next);
      }}
    >
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        directionalLockEnabled
        // Komt er links een vroegere periode bij, dan blijft wat in beeld staat staan.
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        // Enkel de eerste plaats: een `contentOffset` die verandert, schuift op iOS mee
        // bovenop `maintainVisibleContentPosition`, en dan stond de pager een pagina te ver.
        contentOffset={initialOffset}
        contentContainerStyle={styles.pagerContent}
        style={height ? { height } : null}
        onTouchStart={lock.onTouchStart}
        onTouchEnd={lock.onTouchEnd}
        onTouchCancel={lock.onTouchCancel}
        onScrollBeginDrag={() => {
          dragging.current = true;
          gliding.current = false;
          lock.onScrollBeginDrag();
          mountNeighbors();
        }}
        onMomentumScrollBegin={() => {
          gliding.current = true;
        }}
        onScrollEndDrag={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          lock.onScrollEndDrag();
          // Precies op een pagina losgelaten: dan glijdt er niets uit en komt er geen einde.
          const x = event.nativeEvent.contentOffset.x;
          setTimeout(() => {
            if (dragging.current && !gliding.current) settle(x);
          }, 120);
        }}
        onMomentumScrollEnd={(event: NativeSyntheticEvent<NativeScrollEvent>) => settle(event.nativeEvent.contentOffset.x)}
        onContentSizeChange={align}
        onLayout={align}
      >
        {pages.map((page) => {
          const isMounted = page === back || mounted.has(page);
          return (
            <View
              key={page}
              style={[styles.page, { width }]}
              onLayout={(event: LayoutChangeEvent) => {
                if (!isMounted) return;
                const next = Math.ceil(event.nativeEvent.layout.height);
                setHeights((current) => (current[page] === next ? current : { ...current, [page]: next }));
              }}
            >
              {isMounted ? renderPage(page) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  // De pager loopt tot de rand van het scherm; elke pagina zet haar eigen marge terug.
  pagerFrame: { marginHorizontal: -SPACING.lg },
  pagerContent: { alignItems: 'flex-start' },
  page: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md, gap: SPACING.lg },
  root: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  text: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1.2, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  line: { ...TYPE.small, fontSize: 14, color: COLORS.body, textAlign: 'center' },
});
