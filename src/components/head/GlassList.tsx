import { useScrollToTop } from 'expo-router';
import { useCallback, useRef } from 'react';
import { FlatList, RefreshControl, StyleSheet, View, type FlatListProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { COLORS, SPACING } from '../../theme/tokens';
import { type ContentKind } from './ContentWidth';
import { LargeTitle } from './LargeTitle';
import { NavBar } from './NavBar';
import { useCollapsingHead } from './useCollapsingHead';

type Props<T> = Omit<FlatListProps<T>, 'onScroll' | 'refreshControl' | 'ListHeaderComponent' | 'ref'> & {
  ref?: React.Ref<FlatList<T>>;
  title: string;
  /** `large` voor een tabscherm; een doorklikscherm heeft `title1`. */
  size?: 'large' | 'title1';
  kicker?: string | null;
  subtitle?: string | null;
  back?: boolean;
  /** Ronde glazen knoppen rechts in de balk (`GlassButton`). */
  right?: React.ReactNode;
  /** Wat onder de titel bij de kop hoort: chips, een zoekveld. */
  headChildren?: React.ReactNode;
  /** Wat tussen de kop en de eerste rij staat, zoals een melding. */
  header?: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  width?: ContentKind;
};

/**
 * `GlassScroll` voor een lange lijst (Glas, eind november 2026): dezelfde balk,
 * dezelfde grote titel als eerste deel van de lijst, en onderaan ruimte voor de
 * tabbalk. Een rij die er als gegroepeerde lijst moet uitzien, zet je in
 * `GroupedItem`.
 *
 * Een tik op de tab van een tabscherm scrolt naar boven (`useScrollToTop`).
 */
export function GlassList<T>({
  ref,
  title,
  size = 'title1',
  kicker,
  subtitle,
  back = true,
  right,
  headChildren,
  header,
  refreshing = false,
  onRefresh,
  width = 'reading',
  contentContainerStyle,
  data,
  ...rest
}: Props<T>) {
  const head = useCollapsingHead();
  const inner = useRef<FlatList<T>>(null);
  useScrollToTop(inner);

  const setRef = useCallback(
    (node: FlatList<T> | null) => {
      inner.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as React.RefObject<FlatList<T> | null>).current = node;
    },
    [ref],
  );

  return (
    <View style={styles.screen}>
      <NavBar head={head} title={title} back={back} right={right} />
      <Animated.FlatList
        // De ref van een Animated.FlatList is de FlatList zelf.
        ref={setRef as never}
        data={data}
        onScroll={head.scrollHandler}
        scrollEventThrottle={16}
        scrollIndicatorInsets={{ top: head.barHeight, bottom: head.bottomInset }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              progressViewOffset={head.barHeight}
              tintColor={COLORS.strong}
              colors={[COLORS.strong]}
              progressBackgroundColor={COLORS.surface}
            />
          ) : undefined
        }
        ListHeaderComponent={
          <>
            <LargeTitle head={head} title={title} size={size} kicker={kicker} subtitle={subtitle} width={width}>
              {headChildren}
            </LargeTitle>
            <View style={styles.gap} />
            {header ?? null}
          </>
        }
        contentContainerStyle={[{ paddingBottom: head.bottomInset }, contentContainerStyle]}
        {...(rest as object)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.paper },
  gap: { height: SPACING.md },
});
