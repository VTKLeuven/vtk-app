import { requireOptionalNativeModule } from 'expo';
import type { GlassView as GlassViewComponent } from 'expo-glass-effect';
import { BottomTabBarHeightCallbackContext, BottomTabBarHeightContext, type BottomTabBarProps } from 'expo-router/tabs';
import { useContext, useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Search } from 'lucide-react-native';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { useTabBarHidden } from './spel/wereld/immersive';
import { SIDEBAR_GAP, SIDEBAR_LABELS_MIN, sidebarWidth, useWide } from '../layout';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { IS_DARK } from '../theme/mode';
import { COLORS, DARK_GLASS, FONTS, SPACING, TAB_GLASS } from '../theme/tokens';
import { useQuickItems } from './QuickLinks';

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

export function TabBar(props: BottomTabBarProps) {
  const wide = useWide();
  return wide ? <SideBar {...props} /> : <FloatingBar {...props} />;
}

/**
 * Breed (de webversie, een tablet liggend; zie `src/layout.ts`) staat de navigatie
 * als zijbalk links: het logo, zoeken, de vijf tabs met hun naam, wat je onder "Snel
 * naar" koos, en onderaan wie je bent. Smaller dan `SIDEBAR_LABELS_MIN` enkel de iconen.
 * Een scherm hoeft er niets voor te doen: onderaan is er dan geen balk en dus ook geen
 * plaats nodig.
 *
 * Het is een los navy paneel met dezelfde hoeken als de gele kop (23 december 2026); tot dan
 * was het een witte strook over de hele hoogte, en die vond de gebruiker lelijk.
 */
function SideBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const labels = width >= SIDEBAR_LABELS_MIN;
  const router = useTabRouter();
  const { viewer } = useApp();
  const quick = useQuickItems();
  // Op een laag venster gaan de tabs voor.
  const showQuick = labels && height >= SIDE_QUICK_MIN;

  return (
    <View style={{ width: sidebarWidth(width), paddingLeft: labels ? SIDEBAR_GAP : SPACING.md, paddingTop: insets.top + SIDEBAR_GAP, paddingBottom: insets.bottom + SIDEBAR_GAP }}>
      <View style={[side.panel, labels ? null : side.panelRail]}>
        <View style={[side.brand, labels ? null : side.brandRail]}>
          <Image
            source={require('../../assets/vtk-logo.png')}
            style={labels ? side.logo : side.logoRail}
            contentFit="contain"
            tintColor={COLORS.yellow}
            accessibilityLabel="VTK"
          />
        </View>
        <SideRow
          label={t('Zoeken', 'Search')}
          labels={labels}
          icon={<Search color={SIDE_INK.text} size={20} />}
          style={side.search}
          onPress={() => router.push('/zoeken')}
        />
        <View role="tablist" style={side.list}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = index === state.index;
            const label = typeof options.title === 'string' ? options.title : route.name;
            return (
              <SideRow
                key={route.key}
                tab
                label={label}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarButtonTestID}
                labels={labels}
                active={focused}
                icon={options.tabBarIcon?.({ focused, color: focused ? COLORS.onYellow : SIDE_INK.text, size: 21 })}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
              />
            );
          })}
        </View>
        {showQuick && quick.length > 0 ? (
          <View style={side.quick}>
            <Text style={side.heading}>{t('Snel naar', 'Quick links')}</Text>
            {quick.slice(0, SIDE_QUICK_MAX).map(({ key, label, icon: Icon, to }) => (
              <SideRow key={key} small label={label} labels icon={<Icon color={SIDE_INK.quiet} size={17} />} onPress={() => router.push(to)} />
            ))}
          </View>
        ) : null}
        <View style={side.flex} />
        <View style={[side.divider, labels ? null : side.dividerRail]} />
        <SideRow
          label={viewer ? viewer.name : t('Inloggen', 'Log in')}
          accessibilityLabel={viewer ? t('Je profiel', 'Your profile') : t('Inloggen', 'Log in')}
          labels={labels}
          icon={
            <View style={side.avatar}>
              {viewer?.avatarUrl ? (
                <Image source={{ uri: viewer.avatarUrl }} style={side.avatarImage} contentFit="cover" />
              ) : (
                <Text style={side.avatarText}>{viewer ? initials(viewer.name) : '?'}</Text>
              )}
            </View>
          }
          onPress={() => router.push(viewer ? '/profiel' : '/inloggen')}
        />
      </View>
    </View>
  );
}

/** Eén rij van de zijbalk; zonder tekst (`labels`) een rond icoon in het midden. */
function SideRow({
  label,
  accessibilityLabel,
  icon,
  labels,
  active = false,
  tab = false,
  small = false,
  testID,
  style,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  icon: React.ReactNode;
  labels: boolean;
  active?: boolean;
  tab?: boolean;
  small?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={tab ? 'tab' : 'button'}
      accessibilityState={tab ? { selected: active } : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      onPress={onPress}
      style={(s) => [
        side.item,
        small && side.itemSmall,
        labels ? null : side.itemRail,
        style,
        active ? side.itemActive : (s as { hovered?: boolean }).hovered ? side.itemHover : null,
        s.pressed && side.itemPressed,
      ]}
    >
      {icon}
      {labels ? (
        <Text style={[side.label, small && side.labelSmall, active && side.labelActive]} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase();
}

function FloatingBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const bottom = Math.max(insets.bottom - SPACING.sm, SPACING.md);
  const space = bottom + BAR_HEIGHT + SPACING.md;

  const keyboard = useKeyboardShown();
  // Terwijl je een spelletje speelt, is het scherm van het spel.
  const hidden = useTabBarHidden();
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

  if (keyboard || hidden) return null;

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

/** Zo hoog moet het venster zijn voor "Snel naar", en zoveel staan er hoogstens. */
const SIDE_QUICK_MIN = 720;
const SIDE_QUICK_MAX = 6;

/** Op het donkere paneel: gewone tekst, en wat er minder toe doet. */
const SIDE_INK = { text: COLORS.onDark, quiet: COLORS.onDarkMuted } as const;

const side = StyleSheet.create({
  panel: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: 28,
    backgroundColor: IS_DARK ? COLORS.surface : COLORS.band,
  },
  panelRail: { alignItems: 'center', paddingHorizontal: SPACING.sm },
  brand: { paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.lg },
  brandRail: { paddingHorizontal: 0 },
  logo: { width: 72, height: 40 },
  logoRail: { width: 44, height: 26 },
  list: { gap: 2 },
  quick: { marginTop: SPACING.xl, gap: 1 },
  heading: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xs,
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: SIDE_INK.quiet,
  },
  flex: { flex: 1 },
  divider: { height: 1, marginHorizontal: SPACING.md, marginBottom: SPACING.sm, backgroundColor: DARK_GLASS.border },
  dividerRail: { alignSelf: 'stretch', marginHorizontal: SPACING.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    height: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 16,
  },
  itemSmall: { height: 34, borderRadius: 12 },
  itemRail: { width: 48, height: 48, paddingHorizontal: 0, justifyContent: 'center' },
  itemActive: { backgroundColor: COLORS.yellow },
  itemHover: { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
  itemPressed: { opacity: 0.8 },
  search: { marginBottom: SPACING.md, backgroundColor: DARK_GLASS.background },
  label: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 15, color: SIDE_INK.text },
  labelSmall: { fontSize: 14, color: SIDE_INK.quiet },
  labelActive: { fontFamily: FONTS.semibold, color: COLORS.onYellow },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginLeft: -5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.yellow,
  },
  avatarImage: { width: 32, height: 32 },
  avatarText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.onYellow },
});
