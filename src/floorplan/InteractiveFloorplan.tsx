import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, Pressable, Text, LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedReaction,
  runOnJS,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import Svg, { G, SvgXml } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Plus, Minus, Maximize2 } from 'lucide-react-native';
import { ExportedFloorplanData, ExportedBooth } from './types';
import { useFloorplanGestures } from './useFloorplanGestures';
import { BoothNode, BoothLod } from './BoothNode';
import { parseSvgViewBox } from './svgParser';

import { COLORS, SPACING, RADIUS, TEXT, HIT_TARGET, getCategoryColor } from './theme';
import { GlassSurface } from '../components/glass/GlassSurface';
import { t } from '../i18n';

/** Zoom thresholds at which more label detail is revealed. */
const LOD_NUMBER_AT = 1.9;
const LOD_NAME_AT = 3.6;

export interface InteractiveFloorplanProps {
  data: ExportedFloorplanData;
  selectedBoothId?: number | null;
  selectedCategoryId?: number | null;
  searchedBoothId?: number | null;
  onSelectBooth: (booth: ExportedBooth) => void;
  /**
   * Zoveel blijft er onderaan vrij voor de zwevende tabbalk (Glas): het plan
   * loopt eronder door tot de rand, de legende en de knoppen staan erboven.
   */
  bottomInset?: number;
}

export const InteractiveFloorplan: React.FC<InteractiveFloorplanProps> = ({
  data,
  selectedBoothId = null,
  selectedCategoryId = null,
  searchedBoothId = null,
  onSelectBooth,
  bottomInset = 0,
}) => {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [lod, setLod] = useState<BoothLod>(0);
  const [isZoomed, setIsZoomed] = useState(false);

  const viewBox = useMemo(() => parseSvgViewBox(data.svg), [data.svg]);
  const viewBoxStr = `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`;

  const { animatedStyle, composedGesture, scale, resetZoom, zoomBy, focusOnPoint } =
    useFloorplanGestures({
      contentWidth: viewBox.width,
      contentHeight: viewBox.height,
      containerWidth: size.width,
      containerHeight: size.height,
    });

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
  }, []);

  // Detail level is derived on the UI thread and only crosses back to JS when a
  // threshold is actually passed, so scrubbing the pinch costs no re-renders.
  useAnimatedReaction(
    () => {
      const s = scale.value;
      const level: BoothLod = s >= LOD_NAME_AT ? 2 : s >= LOD_NUMBER_AT ? 1 : 0;
      return { level, zoomed: s > 1.05 };
    },
    (current, previous) => {
      if (!previous || current.level !== previous.level) {
        runOnJS(setLod)(current.level);
      }
      if (!previous || current.zoomed !== previous.zoomed) {
        runOnJS(setIsZoomed)(current.zoomed);
      }
    },
    []
  );

  // Fly to a stand picked from search, once the canvas has been measured.
  useEffect(() => {
    if (!searchedBoothId || !size.width) return;
    const target = data.booths.find(
      (b) => b.id === searchedBoothId || b.booth_number === searchedBoothId
    );
    if (!target || !('x' in target.coords)) return;
    const { x, y, width, height } = target.coords;
    focusOnPoint(x + width / 2, y + height / 2, 5);
  }, [searchedBoothId, data.booths, focusOnPoint, size.width]);

  const handleZoom = useCallback(
    (factor: number) => {
      Haptics.selectionAsync();
      zoomBy(factor);
    },
    [zoomBy]
  );

  const handleReset = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    resetZoom();
  }, [resetZoom]);

  // The background artwork is expensive to parse; keep it out of the render path.
  const baseMap = useMemo(
    () =>
      data.svg ? (
        <SvgXml xml={data.svg} width="100%" height="100%" />
      ) : null,
    [data.svg]
  );

  const booths = useMemo(
    () => {
      // Sort booths so that selected or searched booths are at the end (rendered on top)
      const sortedBooths = [...data.booths].sort((a, b) => {
        const aActive = a.id === selectedBoothId || a.booth_number === selectedBoothId || a.id === searchedBoothId || a.booth_number === searchedBoothId;
        const bActive = b.id === selectedBoothId || b.booth_number === selectedBoothId || b.id === searchedBoothId || b.booth_number === searchedBoothId;
        if (aActive && !bActive) return 1;
        if (!aActive && bActive) return -1;
        return 0;
      });

      return sortedBooths.map((booth) => {
        const isSelected =
          booth.id === selectedBoothId || booth.booth_number === selectedBoothId;
        const isSearched =
          booth.id === searchedBoothId || booth.booth_number === searchedBoothId;
        const isHighlighted = selectedCategoryId
          ? (booth.company?.category ?? []).some((c) => c.id === selectedCategoryId)
          : true;

        const highlightColor = (isHighlighted && selectedCategoryId !== null) ? getCategoryColor(selectedCategoryId) : undefined;

        return (
          <BoothNode
            key={booth.id}
            booth={booth}
            isSelected={isSelected}
            isHighlighted={isHighlighted}
            highlightColor={highlightColor}
            isFlickering={isSearched}
            lod={lod}
            onSelect={onSelectBooth}
          />
        );
      });
    },
    [data.booths, selectedBoothId, searchedBoothId, selectedCategoryId, lod, onSelectBooth]
  );

  return (
    <View style={styles.container} onLayout={onLayout}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.canvasWrapper, animatedStyle]}>
          {baseMap ? <View style={StyleSheet.absoluteFill}>{baseMap}</View> : null}

          <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
            <Svg viewBox={viewBoxStr} width="100%" height="100%">
              <G>{booths}</G>
            </Svg>
          </View>
        </Animated.View>
      </GestureDetector>

      {/* Zoom hint, shown only while the map is at rest, so it never nags. */}
      {!isZoomed && (
        <Animated.View
          entering={FadeIn.delay(600).duration(400)}
          exiting={FadeOut.duration(150)}
          style={styles.hint}
          pointerEvents="none"
        >
          <Text style={styles.hintText}>{t('Knijp of tik twee keer om in te zoomen', 'Pinch or double-tap to zoom in')}</Text>
        </Animated.View>
      )}

      {/* Map key. Three colours, three meanings, no guessing. Op glas: de legende
          en de knoppen zweven boven het plan, boven de tabbalk. */}
      <GlassSurface
        fallback="raised"
        style={[styles.legend, { bottom: SPACING.md + bottomInset }]}
        pointerEvents="none"
      >
        <LegendDot color={COLORS.floorplan.boothDefaultFill} edge={COLORS.floorplan.boothDefaultStroke} label={t('Bedrijf', 'Company')} />
        <LegendDot color={COLORS.floorplan.boothEmptyFill} edge={COLORS.floorplan.boothEmptyStroke} label={t('Vrij', 'Free')} />
        <LegendDot color={COLORS.selected} edge={COLORS.selectedEdge} thick label={t('Gekozen', 'Selected')} />
      </GlassSurface>

      {/* Controls sit in the thumb zone, bottom-right, above the sheet. */}
      <GlassSurface fallback="raised" style={[styles.controlsBar, { bottom: SPACING.md + bottomInset }]}>
        <Pressable
          style={({ pressed }) => [styles.controlButton, pressed && styles.controlPressed]}
          onPress={() => handleZoom(1.6)}
          accessibilityLabel={t('Inzoomen', 'Zoom in')}
          accessibilityRole="button"
        >
          <Plus size={20} color={COLORS.primary} strokeWidth={2.5} />
        </Pressable>

        <View style={styles.controlDivider} />

        <Pressable
          style={({ pressed }) => [styles.controlButton, pressed && styles.controlPressed]}
          onPress={() => handleZoom(1 / 1.6)}
          accessibilityLabel={t('Uitzoomen', 'Zoom out')}
          accessibilityRole="button"
        >
          <Minus size={20} color={COLORS.primary} strokeWidth={2.5} />
        </Pressable>

        {isZoomed && (
          <>
            <View style={styles.controlDivider} />
            <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)}>
              <Pressable
                style={({ pressed }) => [styles.controlButton, pressed && styles.controlPressed]}
                onPress={handleReset}
                accessibilityLabel={t('Heel het plan tonen', 'Show the whole plan')}
                accessibilityRole="button"
              >
                <Maximize2 size={18} color={COLORS.primary} strokeWidth={2.5} />
              </Pressable>
            </Animated.View>
          </>
        )}
      </GlassSurface>
    </View>
  );
};

/**
 * Een vakje in de legende, met de vulling en de rand van de stand zoals op het
 * plan: zo blijft ook een donkere stand zichtbaar op het donkere glas. `thick`
 * is de dikkere navy rand van de gekozen stand.
 */
const LegendDot: React.FC<{ color: string; edge: string; thick?: boolean; label: string }> = ({
  color,
  edge,
  thick = false,
  label,
}) => (
  <View style={styles.legendItem}>
    <View style={[styles.legendSwatch, { backgroundColor: color, borderColor: edge, borderWidth: thick ? 1.5 : 1 }]} />
    <Text style={styles.legendLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.floorplan.canvas,
    overflow: 'hidden',
  },
  canvasWrapper: {
    width: '100%',
    height: '100%',
  },
  hint: {
    position: 'absolute',
    top: SPACING.md,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 30, 46, 0.82)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  hintText: {
    ...TEXT.label,
    color: COLORS.textInverse,
  },
  // Glas en geen schaduw: het vlak is glas waar dat kan, anders dekkend wit
  // (`raised`), ook in het donker leesbaar.
  legend: {
    position: 'absolute',
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendLabel: {
    ...TEXT.label,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  // Een staande capsule van glas, zoals de kaartknoppen op iOS.
  controlsBar: {
    position: 'absolute',
    right: SPACING.md,
    borderRadius: HIT_TARGET / 2,
  },
  controlButton: {
    width: HIT_TARGET,
    height: HIT_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Het icoon dimt en niet het glas: een opacity op het glas laat het wegvallen.
  controlPressed: {
    opacity: 0.7,
  },
  controlDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: SPACING.sm,
    backgroundColor: COLORS.border,
  },
});
