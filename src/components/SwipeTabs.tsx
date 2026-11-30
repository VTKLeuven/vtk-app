import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/** Vanaf hoeveel opzij een veeg van tabblad wisselt. */
const SWITCH_PX = 64;
/** Of korter, maar snel genoeg (punten per milliseconde). */
const SWITCH_VELOCITY = 0.45;
const SWITCH_MIN_PX = 28;
/** Hoe ver de inhoud de vinger volgt: een hint, geen pagina die meeschuift. */
const FOLLOW = 0.3;
const FOLLOW_MAX = 36;
/** Waar het nieuwe tabblad vandaan inschuift. */
const ENTER_PX = 44;

/**
 * Opzij vegen tussen de tabbladen van een tabscherm (Kalender, Studies,
 * Tickets), naast tikken op de pillen in de kop.
 *
 * Bewust een gebaar en geen pager met de tabbladen naast elkaar: elk tabblad is
 * een eigen weergave met een eigen kop en een eigen scroll, en Kalender deelt
 * zijn gegevens tussen twee ervan. Naar links vegen opent het volgende tabblad,
 * naar rechts het vorige; de inhoud volgt de vinger een klein stukje en het
 * nieuwe tabblad schuift in van de kant waar het vandaan komt.
 *
 * Het is een `PanResponder` en geen gebaar van gesture-handler, en dat is de
 * kern: een gewone ScrollView die zelf opzij scrolt (de dagen van de planning,
 * de tickets van een bestelling, de pillen als ze niet passen) neemt de veeg
 * over zodra ze begint te scrollen, en dit geeft hem dan af. Er gebeurt pas iets
 * bij het loslaten, dus een veeg die halverwege overgenomen wordt, doet hier
 * niets. Een verticale veeg claimt het nooit.
 */
export function SwipeTabs<T extends string>({
  value,
  options,
  onChange,
  style,
  children,
}: {
  value: T;
  /** De tabbladen in de volgorde van de pillen. */
  options: readonly T[];
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [offset] = useState(() => new Animated.Value(0));

  // Het gebaar wordt één keer gemaakt; wat het nodig heeft, leest het hier.
  const latest = useRef({ value, options, onChange });
  useLayoutEffect(() => {
    latest.current = { value, options, onChange };
  });

  const neighbour = (direction: 1 | -1): T | null => {
    const { value: current, options: all } = latest.current;
    const index = all.indexOf(current);
    if (index < 0) return null;
    return all[index + direction] ?? null;
  };

  const settle = () => {
    Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 20 }).start();
  };

  // De callbacks lezen `latest`, maar pas wanneer het gebaar loopt, nooit tijdens
  // de render; de regel ziet het verschil niet (zoals in PlanningView).
  /* eslint-disable react-hooks/refs */
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 14 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.8,
      onPanResponderMove: (_, gesture) => {
        // Zonder tabblad aan die kant volgt de inhoud nog minder: er is niets.
        const open = neighbour(gesture.dx < 0 ? 1 : -1) !== null;
        const follow = gesture.dx * (open ? FOLLOW : FOLLOW / 3);
        offset.setValue(Math.max(-FOLLOW_MAX, Math.min(FOLLOW_MAX, follow)));
      },
      onPanResponderRelease: (_, gesture) => {
        const far = Math.abs(gesture.dx) > SWITCH_PX;
        const fast = Math.abs(gesture.vx) > SWITCH_VELOCITY && Math.abs(gesture.dx) > SWITCH_MIN_PX;
        const direction: 1 | -1 = gesture.dx < 0 ? 1 : -1;
        const next = far || fast ? neighbour(direction) : null;
        if (!next) {
          settle();
          return;
        }
        latest.current.onChange(next);
        offset.setValue(direction * ENTER_PX);
        Animated.timing(offset, { toValue: 0, duration: 180, useNativeDriver: true }).start();
      },
      // Een ScrollView eronder die zelf opzij scrolt, gaat voor.
      onPanResponderTerminationRequest: () => true,
      onPanResponderTerminate: settle,
    }),
  );
  /* eslint-enable react-hooks/refs */

  const opacity = offset.interpolate({
    inputRange: [-ENTER_PX, 0, ENTER_PX],
    outputRange: [0.55, 1, 0.55],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[styles.root, style, { opacity, transform: [{ translateX: offset }] }]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
