import { type ImageSource } from 'expo-image';
import { useScrollToTop } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppImageCrop } from '../../api/contract';
import { useLayout } from '../../theme/layout';
import { COLORS, SPACING } from '../../theme/tokens';
import { CroppedPhoto } from '../CroppedPhoto';
import { ContentWidth, type ContentKind } from './ContentWidth';
import { useBottomInset } from './insets';
import { LargeTitle } from './LargeTitle';
import { NavBar } from './NavBar';
import { useCollapsingHead } from './useCollapsingHead';

/** Een foto bovenaan een scherm, zoals de affiche van een evenement. */
export type ScreenPhoto = {
  image: ImageSource | number;
  /** De uitsnede van een eventfoto; zonder snijdt de foto rond het midden. */
  crop?: AppImageCrop | null;
  /** Iets op de rand van foto en papier, zoals een `DatePin`. */
  pin?: React.ReactNode;
  height?: number;
};

type Props = Omit<ScrollViewProps, 'onScroll' | 'refreshControl' | 'contentContainerStyle'> & {
  ref?: React.Ref<Animated.ScrollView>;
  title: string;
  /** `large` voor een tabscherm; een doorklikscherm heeft `title1`. */
  size?: 'large' | 'title1';
  kicker?: string | null;
  subtitle?: string | null;
  /** Een terugknop, als er iets is om naar terug te keren. Standaard aan. */
  back?: boolean;
  /** Ronde glazen knoppen rechts in de balk (`GlassButton`). */
  right?: React.ReactNode;
  /** Wat onder de titel bij de kop hoort: een segmented control, chips, een zoekveld. */
  headChildren?: React.ReactNode;
  photo?: ScreenPhoto;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Hoe breed de inhoud op een tablet mag worden; zie `ContentWidth`. */
  width?: ContentKind;
  /**
   * De marge links en rechts van de inhoud (`layout.inset`: 16 op een telefoon,
   * meer op een tablet). Uit voor inhoud die zelf tot de rand loopt.
   */
  inset?: boolean;
  /** De stijl van de inhoud onder de kop. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** De scrollpositie, voor een scherm dat er zelf iets mee doet. */
  onScrollY?: (y: number) => void;
  /**
   * Een balk die vlak boven de tabbalk zweeft, zoals het totaal met "Bestellen".
   * De inhoud krijgt onderaan ruimte voor zijn hoogte, zodat de laatste rij
   * erboven uitkomt.
   */
  floating?: React.ReactNode;
};

/**
 * Een scherm dat scrolt, met de kop van Glas (eind november 2026): de vaste
 * navigatiebalk bovenaan, de grote titel in de inhoud, de inhoud eronder, en
 * onderaan genoeg ruimte voor de zwevende tabbalk. Vervangt `HeadScroll`,
 * `PageHead`, `YellowHead` en `PhotoHead` in één.
 *
 * - Tik op de tab van een tabscherm en het scrolt naar boven (`useScrollToTop`).
 * - Trek omlaag om te verversen met `onRefresh`; de draaier staat onder de balk.
 * - Met `photo` staat er een foto over de volle breedte bovenaan, de knoppen
 *   erboven, en de titel op papier eronder.
 *
 * Een scherm met een FlatList of SectionList gebruikt `useCollapsingHead`,
 * `NavBar` en `LargeTitle` zelf; dit is enkel voor een gewone ScrollView.
 */
export function GlassScroll({
  ref,
  title,
  size = 'title1',
  kicker,
  subtitle,
  back = true,
  right,
  headChildren,
  photo,
  refreshing = false,
  onRefresh,
  width = 'reading',
  inset = true,
  contentContainerStyle,
  onScrollY,
  floating,
  children,
  ...rest
}: Props) {
  const head = useCollapsingHead({ onScroll: onScrollY });
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const inner = useRef<Animated.ScrollView>(null);
  useScrollToTop(inner);
  const floatingBottom = useBottomInset(SPACING.sm);
  const [floatingHeight, setFloatingHeight] = useState(0);
  const bottomRoom = head.bottomInset + (floating ? floatingHeight + SPACING.sm : 0);

  const setRef = useCallback(
    (node: Animated.ScrollView | null) => {
      inner.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const hasPhoto = photo != null;
  const photoHeight = hasPhoto ? Math.min((photo.height ?? 260) + insets.top, layout.regular ? 440 : 10000) : 0;
  const { glassFrom, barHeight } = head;
  useEffect(() => {
    glassFrom.value = hasPhoto ? Math.max(2, photoHeight - barHeight) : 2;
  }, [hasPhoto, photoHeight, barHeight, glassFrom]);

  return (
    <View style={styles.screen}>
      <NavBar head={head} title={title} back={back} right={right} overPhoto={hasPhoto} />
      <Animated.ScrollView
        ref={setRef}
        onScroll={head.scrollHandler}
        scrollEventThrottle={16}
        scrollIndicatorInsets={{ top: head.barHeight, bottom: bottomRoom }}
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
        contentContainerStyle={{ paddingBottom: bottomRoom }}
        {...rest}
      >
        {hasPhoto ? (
          <View style={{ height: photoHeight }}>
            <View style={[StyleSheet.absoluteFill, styles.photo]}>
              <CroppedPhoto source={photo.image} crop={photo.crop} kind="hero" />
            </View>
            {photo.pin ? <View style={[styles.pin, { right: layout.gutter }]}>{photo.pin}</View> : null}
          </View>
        ) : null}
        <LargeTitle
          head={head}
          title={title}
          size={size}
          kicker={kicker}
          subtitle={subtitle}
          spacer={!hasPhoto}
          offsetTop={photoHeight}
          width={width}
          trailingRoom={hasPhoto && photo.pin ? 76 : 0}
        >
          {headChildren}
        </LargeTitle>
        <ContentWidth kind={width} style={[inset && { paddingHorizontal: layout.inset }, contentContainerStyle]}>
          {children}
        </ContentWidth>
      </Animated.ScrollView>
      {floating ? (
        <View
          pointerEvents="box-none"
          onLayout={(event) => setFloatingHeight(Math.round(event.nativeEvent.layout.height))}
          style={[
            styles.floating,
            { bottom: floatingBottom, left: (layout.width - layout.contentWidth) / 2, width: layout.contentWidth },
          ]}
        >
          {floating}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.paper },
  photo: { backgroundColor: COLORS.band, overflow: 'hidden' },
  pin: { position: 'absolute', bottom: -30, zIndex: 2 },
  floating: { position: 'absolute' },
});
