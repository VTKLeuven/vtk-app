import { Eraser, PaintBucket, Pencil, Pipette, Trash2, Undo2 } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PALETTE } from '../../avatar/drawing';
import { t } from '../../i18n';
import { COLORS, SPACING } from '../../theme/tokens';

/**
 * Het gerei van elk tekenblad (29 december 2026 uit `DrawingBoard.tsx` gehaald): je avatar, een tekening op
 * bezoek en de muur van een groep hebben exact dezelfde knoppen en kleuren. Dat vroeg de gebruiker zo: de
 * muur had eerst een eigen palet en geen gom, emmer of pipet.
 */
export type DrawingTool = 'pen' | 'gum' | 'emmer' | 'pipet';
const TOOLS: { value: DrawingTool; label: string; Icon: typeof Pencil }[] = [
  { value: 'pen', label: t('Potlood', 'Pencil'), Icon: Pencil },
  { value: 'gum', label: t('Gom', 'Eraser'), Icon: Eraser },
  { value: 'emmer', label: t('Emmer', 'Fill'), Icon: PaintBucket },
  { value: 'pipet', label: t('Pipet', 'Colour picker'), Icon: Pipette },
];
/** Zoveel stappen terug; een stap is alles tussen je vinger neerzetten en loslaten. */
export const DRAWING_HISTORY = 40;

export function DrawingTools({
  tool,
  onTool,
  onUndo,
  onClear,
}: {
  tool: DrawingTool;
  onTool: (next: DrawingTool) => void;
  onUndo: () => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.tools}>
      {TOOLS.map(({ value, label, Icon }) => {
        const on = tool === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onTool(value)}
            style={({ pressed }) => [styles.tool, on && styles.toolOn, pressed && styles.pressed]}
          >
            <Icon color={on ? COLORS.onSelectedAccent : COLORS.strong} size={20} />
          </Pressable>
        );
      })}
      <View style={styles.flex} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Ongedaan maken', 'Undo')}
        onPress={onUndo}
        style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
      >
        <Undo2 color={COLORS.strong} size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Alles wissen', 'Clear everything')}
        onPress={onClear}
        style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
      >
        <Trash2 color={COLORS.strong} size={20} />
      </Pressable>
    </View>
  );
}

/** Hoe groot een kleur is, en de ruimte ertussen. */
export const SWATCH = 42;
export const SWATCH_GAP = SPACING.xs;

export function DrawingPalette({
  color,
  tool,
  onColor,
  onTool,
  size = SWATCH,
  gap = SWATCH_GAP,
}: {
  color: number;
  tool: DrawingTool;
  onColor: (next: number) => void;
  onTool: (next: DrawingTool) => void;
  size?: number;
  gap?: number;
}) {
  return (
    <View style={[styles.palette, { gap }]}>
      {PALETTE.map((hex, index) => {
        const on = index === color && tool !== 'gum';
        return (
          <Pressable
            key={hex}
            accessibilityRole="button"
            accessibilityLabel={t(`Kleur ${index + 1}`, `Colour ${index + 1}`)}
            accessibilityState={{ selected: on }}
            onPress={() => {
              onColor(index);
              if (tool === 'gum' || tool === 'pipet') onTool('pen');
            }}
            style={[styles.swatchRing, { width: size, height: size }, on && styles.swatchRingOn]}
          >
            <View style={[styles.swatch, { backgroundColor: hex }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Een zacht raster over het blad, zodat je ziet waar een pixel begint. Als eigen lijnen en niet als rand van
 * elk vakje: bij een vakje van 12,5 punten verdween anders de helft van de lijnen, en leek een pixel twee
 * keer zo breed als hoog.
 */
export const PixelGrid = memo(function PixelGrid({ count, cell }: { count: number; cell: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count - 1 }, (_, index) => {
        const at = (index + 1) * cell - StyleSheet.hairlineWidth;
        return (
          <View key={index} style={StyleSheet.absoluteFill}>
            <View style={[styles.column, { left: at }]} />
            <View style={[styles.line, { top: at }]} />
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, alignSelf: 'stretch' },
  tool: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: COLORS.selected },
  palette: { flexDirection: 'row', flexWrap: 'wrap' },
  swatchRing: { borderRadius: 21, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  swatchRingOn: { borderColor: COLORS.strong },
  swatch: { flex: 1, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.controlBorder },
  column: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(14, 26, 54, 0.14)' },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(14, 26, 54, 0.14)' },
});
