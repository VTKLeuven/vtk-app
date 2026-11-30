import { requireOptionalNativeModule } from 'expo';
import type { GlassView as GlassViewComponent } from 'expo-glass-effect';
import { BottomTabBarHeightCallbackContext, BottomTabBarHeightContext, type BottomTabBarProps } from 'expo-router/tabs';
import { useContext, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IS_DARK } from '../theme/mode';
import { COLORS, SPACING, TAB_GLASS } from '../theme/tokens';

/**
 * De tabbalk: een zwevende capsule van glas (optie A uit de ontwerpronde van
 * eind november 2026). De inhoud loopt eronder door; de gele pil achter de
 * actieve tab schuift naar de tab die je kiest, met een kleine veer en geen
 * gewiebel. Enkel iconen, zonder tekst eronder: de balk is zo compacter, en
 * de schermlezer leest de naam van elke tab (`accessibilityLabel`). Nog eens
 * tikken op de open tab brengt je naar boven (`useScrollToTop`).
 *
 * Er was eerst ook schuiven over de balk om van tab te wisselen; dat is er weer
 * uit (eind november 2026).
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

const BAR_HEIGHT = 58;
const PAD = 5;
const MAX_WIDTH = 380;
const ICON_SIZE = 23;
/** Bijna kritisch gedempt: de pil komt aan met een zweem van veer, zonder na te wiebelen. */
const LENS_SPRING = { damping: 26, stiffness: 260, mass: 1 } as const;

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
  const barWidth = Math.min(screenWidth - SPACING.xl * 2, MAX_WIDTH);
  const [rowWidth, setRowWidth] = useState(barWidth - PAD * 2);
  const tabWidth = rowWidth / count;

  const x = useSharedValue(state.index * tabWidth);
  const placed = useRef(false);
  useEffect(() => {
    if (!placed.current) {
      placed.current = true;
      x.value = state.index * tabWidth;
      return;
    }
    x.value = withSpring(state.index * tabWidth, LENS_SPRING);
  }, [state.index, tabWidth, x]);

  const lensStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const onRowLayout = (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width);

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
        <View role="tablist" style={styles.row} onLayout={onRowLayout}>
          <Animated.View pointerEvents="none" style={[styles.lens, { width: tabWidth }, lensStyle]} />
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = index === state.index;
            const color = focused ? COLORS.onTabActive : TAB_GLASS.inactive;
            const label = typeof options.title === 'string' ? options.title : route.name;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
                style={styles.tab}
              >
                {options.tabBarIcon?.({ focused, color, size: ICON_SIZE })}
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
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
  },
});
