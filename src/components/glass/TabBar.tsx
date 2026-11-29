import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { use, useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../i18n';
import { useLayout } from '../../theme/layout';
import { COLORS, FONTS, RADIUS } from '../../theme/tokens';
import { BarGlassContext, GlassSurface } from './GlassSurface';

/** Of het toetsenbord open staat; dan hoort er geen tabbalk boven te zweven. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(show, () => setOpen(true));
    const b = Keyboard.addListener(hide, () => setOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return open;
}

/**
 * De tabbalk van Glas (eind november 2026): een zwevende glazen capsule onderaan,
 * waar de inhoud onder doorloopt. Op iOS 26 is dat echt Liquid Glass; elders een
 * bijna dekkende capsule met een haarlijn.
 *
 * Geen geel meer: de actieve tab is een navy icoon, gevuld, op een navy waas,
 * met een vet label. Op een tablet (vanaf 600 pt) staan de labels naast de
 * iconen en wordt de capsule niet breder dan 560.
 *
 * Een tik doet wat de standaardbalk doet: `tabPress` uitsturen en enkel wisselen
 * als de tab nog niet open is. Daar hangen "terug naar de wortel" en "naar
 * boven" (`useScrollToTop`) aan, dus die werken zoals voordien.
 *
 * De balk meldt zijn hoogte aan de schermen (`useBottomInset`), zodat de laatste
 * rij boven de capsule uitkomt. Gaat het toetsenbord open, dan schuift hij weg;
 * de gemelde hoogte blijft, zodat er niets verspringt.
 */
export function GlassTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const layout = useLayout();
  const reportHeight = use(BottomTabBarHeightCallbackContext);
  const keyboardOpen = useKeyboardOpen();
  const gap = Math.max(insets.bottom - 8, 12);
  const beside = layout.tabLabels === 'beside';
  const focusedOptions = descriptors[state.routes[state.index].key].options;
  if (StyleSheet.flatten(focusedOptions.tabBarStyle)?.display === 'none') return null;

  return (
    <View
      pointerEvents={keyboardOpen ? 'none' : 'box-none'}
      style={[
        styles.root,
        { paddingBottom: gap, paddingLeft: 14 + insets.left, paddingRight: 14 + insets.right },
        keyboardOpen && styles.hidden,
      ]}
    >
      <GlassSurface
        accessibilityRole="tablist"
        onLayout={(event) => reportHeight?.(Math.round(event.nativeEvent.layout.height) + gap)}
        style={[styles.capsule, beside ? styles.capsuleBeside : null, { maxWidth: layout.tabBarMaxWidth }]}
      >
        <BarGlassContext value>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = index === state.index;
            const label = typeof options.title === 'string' ? options.title : route.name;
            const color = focused ? COLORS.strong : COLORS.muted;
            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            const onLongPress = () => {
              emitter.emit({ type: 'tabLongPress', target: route.key });
            };
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  options.tabBarAccessibilityLabel ??
                  t(`${label}, tab ${index + 1} van ${state.routes.length}`, `${label}, tab ${index + 1} of ${state.routes.length}`)
                }
                onPress={onPress}
                onLongPress={onLongPress}
                style={[styles.item, beside && styles.itemBeside]}
              >
                <View style={[styles.pill, beside && styles.pillBeside, focused && styles.pillOn]}>
                  {options.tabBarIcon?.({ focused, color, size: 22 })}
                  {beside ? (
                    <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.label, styles.labelBeside, { color }, focused && styles.labelOn]}>
                      {label}
                    </Text>
                  ) : null}
                </View>
                {beside ? null : (
                  <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.label, { color }, focused && styles.labelOn]}>
                    {label}
                  </Text>
                )}
                {options.tabBarBadge != null ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{String(options.tabBarBadge)}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </BarGlassContext>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  hidden: { transform: [{ translateY: 200 }] },
  capsule: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: 32,
  },
  capsuleBeside: { minHeight: 52, borderRadius: 27 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 44 },
  itemBeside: { flexDirection: 'row' },
  pill: {
    minWidth: 56,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    // Altijd een achtergrond, ook doorzichtig: krijgt een vlak er op Android pas
    // later een, dan tekent het zijn afgeronde hoeken niet en wordt de pil vierkant.
    backgroundColor: 'transparent',
  },
  pillBeside: { flexDirection: 'row', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20 },
  pillOn: { backgroundColor: COLORS.wash },
  label: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 13 },
  labelBeside: { fontSize: 13, lineHeight: 16 },
  labelOn: { fontFamily: FONTS.bold },
  badge: {
    position: 'absolute',
    top: 0,
    right: '24%',
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.dangerLine,
  },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: '#FFFFFF' },
});
