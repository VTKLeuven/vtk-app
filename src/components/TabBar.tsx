import { requireOptionalNativeModule } from 'expo';
import type { GlassView as GlassViewComponent } from 'expo-glass-effect';
import { BottomTabBarHeightCallbackContext, BottomTabBarHeightContext, type BottomTabBarProps } from 'expo-router/tabs';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ViewInstance,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, SPACING, TAB_GLASS } from '../theme/tokens';

/**
 * De tabbalk: een zwevende capsule van glas (optie A uit de ontwerpronde van
 * eind november 2026). De inhoud loopt eronder door; de gele pil achter de
 * actieve tab veert mee naar de tab die je kiest.
 *
 * **Schuiven over de balk** werkt zoals een tik: leg je vinger op de balk en
 * beweeg opzij, dan volgt de pil je vinger en licht de tab eronder op. Bij het
 * loslaten ga je naar die tab. Een gewone tik blijft een gewone tik, ook voor
 * `useScrollToTop` (nog eens tikken op de open tab brengt je naar boven).
 *
 * **Het glas.** Op iOS 26 is het echt Liquid Glass (`GlassView` uit
 * `expo-glass-effect`). Die module laden we optioneel, zoals `src/wallet.ts`:
 * bestaat ze niet in deze build of in Expo Go, dan valt de app niet om maar
 * tekent de balk een bijna dekkend vlak met dezelfde vorm, rand en schaduw. Dat
 * is ook wat Android krijgt; zonder native blur leest een doorschijnende balk
 * niet boven een foto.
 *
 * **De ruimte eronder.** Omdat de balk over de inhoud zweeft, moet een scherm
 * onderaan zelf plaats laten. De balk meldt hoeveel via
 * `BottomTabBarHeightCallbackContext`; een scherm leest dat met `useTabBarSpace`
 * of zet een `TabBarSpacer` onderaan zijn scroll. `HeadScroll` doet dat vanzelf.
 * Buiten de tabs (de modals) is die ruimte 0.
 */

const glassModule =
  Platform.OS === 'ios' ? requireOptionalNativeModule<{ isLiquidGlassAvailable?: boolean }>('ExpoGlassEffect') : null;
const NativeGlass: typeof GlassViewComponent | null = glassModule?.isLiquidGlassAvailable
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('expo-glass-effect') as typeof import('expo-glass-effect')).GlassView
  : null;

const BAR_HEIGHT = 68;
const PAD = 6;
const MAX_WIDTH = 480;
const ICON_SIZE = 23;
/** Een lichte overschot, zodat de pil aankomt zoals een druppel. */
const LENS_SPRING = { damping: 15, stiffness: 190, mass: 0.9 } as const;
/** Hoe ver je opzij moet bewegen voor een tik een veeg wordt. */
const DRAG_SLOP = 8;

/** Hoeveel plaats een scherm onderaan moet laten voor de balk (0 buiten de tabs). */
export function useTabBarSpace(): number {
  return useContext(BottomTabBarHeightContext) ?? 0;
}

/**
 * De marge onder een vaste balk onderaan een scherm (het totaal en de knop bij
 * bestellen), zodat ze net boven de zwevende tabbalk staat in plaats van eronder.
 */
export function barMargin(space: number): number {
  return space > 0 ? space - SPACING.xs : SPACING.sm;
}

/** Een leeg blok zo hoog als de balk, voor onderaan een scroll of een lijst. */
export function TabBarSpacer() {
  const space = useTabBarSpace();
  return <View style={{ height: space }} />;
}

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const bottom = Math.max(insets.bottom - SPACING.sm, SPACING.md);
  const space = bottom + BAR_HEIGHT + SPACING.md;

  const keyboard = useKeyboardShown();
  // Met het toetsenbord open is de balk weg, en dan hoeft er ook geen plaats voor.
  const setHeight = useContext(BottomTabBarHeightCallbackContext);
  useEffect(() => {
    setHeight?.(keyboard ? 0 : space);
  }, [setHeight, space, keyboard]);

  const count = state.routes.length;
  const barWidth = Math.min(screenWidth - SPACING.lg * 2, MAX_WIDTH);
  const [rowWidth, setRowWidth] = useState(barWidth - PAD * 2 - 2);
  const tabWidth = rowWidth / count;

  // Welke tab onder je vinger ligt terwijl je over de balk schuift.
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? state.index;

  const x = useSharedValue(state.index * tabWidth);
  const scale = useSharedValue(1);
  const placed = useRef(false);
  useEffect(() => {
    if (hover !== null) return;
    if (!placed.current) {
      placed.current = true;
      x.value = state.index * tabWidth;
      return;
    }
    x.value = withSpring(state.index * tabWidth, LENS_SPRING);
  }, [hover, state.index, tabWidth, x]);

  const lensStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { scale: scale.value }],
  }));

  const pressTab = (index: number) => {
    const route = state.routes[index];
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (index !== state.index && !event.defaultPrevented) navigateToTab(route.key);
  };

  const row = useRef<ViewInstance>(null);
  const rowLeft = useRef(0);
  const hovered = useRef<number | null>(null);
  const onRowLayout = (event: LayoutChangeEvent) => {
    setRowWidth(event.nativeEvent.layout.width);
    row.current?.measureInWindow((left) => {
      rowLeft.current = left;
    });
  };

  const panResponder = useMemo(() => {
    const follow = (event: GestureResponderEvent) => {
      const finger = event.nativeEvent.pageX - rowLeft.current;
      const left = clamp(finger - tabWidth / 2, 0, (count - 1) * tabWidth);
      x.value = left;
      const index = clamp(Math.round(left / tabWidth), 0, count - 1);
      if (index !== hovered.current) {
        hovered.current = index;
        setHover(index);
      }
    };
    const end = (target: number | null) => {
      scale.value = withSpring(1, LENS_SPRING);
      hovered.current = null;
      setHover(null);
      if (target !== null && target !== state.index) {
        pressTab(target);
      }
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        Math.abs(gesture.dx) > DRAG_SLOP && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: (event) => {
        scale.value = withSpring(1.08, LENS_SPRING);
        follow(event);
      },
      onPanResponderMove: (event) => follow(event),
      onPanResponderRelease: () => end(hovered.current),
      onPanResponderTerminate: () => end(null),
      onPanResponderTerminationRequest: () => false,
    });
    // pressTab hangt enkel af van wat hieronder staat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, tabWidth, state.index, state.routes, x, scale]);

  if (keyboard) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <View style={[styles.bar, { width: barWidth }, NativeGlass ? null : styles.fallback]}>
        {NativeGlass ? (
          <NativeGlass
            style={[StyleSheet.absoluteFill, styles.glass]}
            glassEffectStyle="regular"
            colorScheme={IS_DARK ? 'dark' : 'light'}
          />
        ) : null}
        <View ref={row} role="tablist" style={styles.row} onLayout={onRowLayout} {...panResponder.panHandlers}>
          <Animated.View pointerEvents="none" style={[styles.lens, { width: tabWidth }, lensStyle]} />
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = index === shown;
            const color = focused ? COLORS.onTabActive : TAB_GLASS.inactive;
            const label = typeof options.title === 'string' ? options.title : route.name;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: index === state.index }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                onPress={() => pressTab(index)}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={styles.tab}
              >
                {options.tabBarIcon?.({ focused, color, size: ICON_SIZE })}
                <Text numberOfLines={1} style={[styles.label, { color }, focused && styles.labelActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Of het toetsenbord open staat. Op Android schuift een zwevende balk anders mee
 * naar boven en gaat ze boven het toetsenbord over het invoerveld hangen.
 */
function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  bar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    padding: PAD,
  },
  fallback: {
    backgroundColor: TAB_GLASS.fill,
    borderWidth: 1,
    borderColor: TAB_GLASS.rim,
    boxShadow: TAB_GLASS.shadow,
  },
  glass: { borderRadius: BAR_HEIGHT / 2 },
  row: { flex: 1, flexDirection: 'row' },
  lens: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: (BAR_HEIGHT - PAD * 2) / 2,
    backgroundColor: COLORS.tabActive,
    boxShadow: TAB_GLASS.lensShadow,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontFamily: FONTS.medium, fontSize: 11 },
  labelActive: { fontFamily: FONTS.bold },
});
