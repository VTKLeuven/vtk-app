import { forwardRef } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type ScrollViewProps } from 'react-native';

import { useBottomInset } from './head/insets';

/**
 * Een scherm dat scrolt, met de kop erin.
 *
 * @deprecated Sinds Glas (eind november 2026) is dit `GlassScroll`, met een
 * vaste navigatiebalk en een grote titel. Dit blijft tot elk scherm omgezet is;
 * het krijgt al wel de ruimte onderaan voor de zwevende tabbalk, en geen gele
 * overscroll meer.
 */
export const HeadScroll = forwardRef<ScrollViewInstance, ScrollViewProps & { head: React.ReactNode }>(function HeadScroll(
  { head, contentContainerStyle, children, ...rest },
  ref,
) {
  const bottomInset = useBottomInset();
  return (
    <ScrollView ref={ref} {...rest} contentContainerStyle={[styles.container, { paddingBottom: bottomInset }]}>
      {head}
      <View style={contentContainerStyle}>{children}</View>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: { flexGrow: 1 },
});
