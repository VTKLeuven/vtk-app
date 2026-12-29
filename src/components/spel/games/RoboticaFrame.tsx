import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useScreenSize } from '../../../layout';
import { lab } from '../../../spel/blok/puzzels';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { PixDoek } from '../blok/Pix';
import { Measure, Stage } from '../wereld/Stage';
import { SCENE_H, SCENE_W, STRIP_H } from './RoboticaParts';

/** De toetsen in het paneel onderaan. */
export const LAB_KEY = { key: '#FFFFFF', keyInk: '#0E1A36', keyEdge: '#B9C4DA' };
export const LAB_KEY_MAIN = { key: '#FFD23F', keyInk: '#0E1A36', keyEdge: '#C9981A' };

/**
 * Het kader van elke ronde van Robotdokter: het lab bovenaan met de robot en zijn meetstrook,
 * en het bedieningspaneel eronder. Het beeld is zo breed als er plaats is; wat er in de hoogte
 * overblijft, gaat eerst naar het etiket boven het beeld en dan naar de meetstrook.
 */
export function LabFrame({
  hud,
  tile,
  chip,
  corner,
  scene,
  maxStrip = 120,
  children,
}: {
  hud: ReactNode;
  tile: string;
  chip: ReactNode;
  /** Rechts naast het etiket: inleveren of opgeven. */
  corner?: ReactNode;
  scene: (width: number, stripH: number) => ReactNode;
  /** Hoe hoog de meetstrook hoogstens wordt. */
  maxStrip?: number;
  children: ReactNode;
}) {
  const small = useScreenSize().height < 720;
  return (
    <Stage world={{ ...WORLDS.robotica, bg: tile }} backdrop={<PixDoek id={`lab:${tile}`} maak={lab(tile)} px={3} />} hud={hud} panel={<View style={small ? styles.panelSmall : styles.panel}>{children}</View>}>
      <Measure style={styles.lab}>
        {(w, h) => {
          const ratio = SCENE_H / SCENE_W;
          const width = Math.floor(Math.min(w, Math.max(200, (h - STRIP_H) / ratio)));
          const spare = Math.max(0, h - width * ratio - STRIP_H);
          const above = spare >= 50;
          const stripH = Math.round(Math.min(maxStrip, STRIP_H + spare - (above ? 50 : 0)));
          return (
            <View style={{ width }}>
              {/* Is het beeld smaller dan het scherm, dan loopt de meetstrook toch door. */}
              <View style={[styles.strip, { height: stripH, left: -(w - width) / 2, right: -(w - width) / 2 }]} />
              <View style={[styles.chips, above ? styles.chipsAbove : styles.chipsOver]} pointerEvents="box-none">
                {chip}
                {corner}
              </View>
              {scene(width, stripH)}
            </View>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** Het etiket boven het beeld: welke robot, of wat je nu doet. */
export function LabChip({ icon, children, fault = false }: { icon: ReactNode; children: string; fault?: boolean }) {
  return (
    <View style={[styles.chip, fault && styles.chipFault]} pointerEvents="none">
      {icon}
      <Text style={styles.chipText} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lab: { justifyContent: 'flex-end' },
  panel: { gap: 12 },
  panelSmall: { gap: 8 },
  strip: { position: 'absolute', bottom: 0, backgroundColor: PLAY.onAccent },
  chips: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, zIndex: 2 },
  chipsAbove: { height: 50 },
  chipsOver: { position: 'absolute', top: 6, left: 0, right: 0 },
  chip: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: PLAY.hud },
  chipFault: { backgroundColor: '#C22B22' },
  chipText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 13, color: '#FFFFFF' },
});
