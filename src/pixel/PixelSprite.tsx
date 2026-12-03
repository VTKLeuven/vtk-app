import { memo, useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { PIXEL, type PixelTile } from '../theme/tokens';

/**
 * Een sprite: rijen tekens, elk teken één pixel. `.` is leeg; de andere tekens
 * staan in `colors` (een sleutel van `PIXEL` of een eigen kleur uit `PIXEL`).
 *
 * Zo staat een tekening in de code als iets wat je kan lezen en bijwerken, en
 * blijft ze scherp op elke grootte: het is SVG met harde randen, geen PNG die
 * uitvloeit.
 */
export type Sprite = {
  rows: readonly string[];
  colors: Readonly<Record<string, string>>;
};

type Run = { x: number; y: number; w: number; color: string };

/** Naast elkaar liggende pixels van dezelfde kleur worden één rechthoek. */
function runsOf(sprite: Sprite): Run[] {
  const runs: Run[] = [];
  sprite.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const char = row[x];
      const color = char === '.' || char === ' ' ? null : sprite.colors[char];
      if (!color) {
        x += 1;
        continue;
      }
      let end = x + 1;
      while (end < row.length && row[end] === char) end += 1;
      runs.push({ x, y, w: end - x, color });
      x = end;
    }
  });
  return runs;
}

export const PixelSprite = memo(function PixelSprite({
  sprite,
  size,
  style,
}: {
  sprite: Sprite;
  /** De breedte in punten; de hoogte volgt de verhouding van de sprite. */
  size: number;
  style?: StyleProp<ViewStyle>;
}) {
  const runs = useMemo(() => runsOf(sprite), [sprite]);
  const width = Math.max(...sprite.rows.map((row) => row.length));
  const height = sprite.rows.length;
  return (
    <View style={style} accessible={false} pointerEvents="none">
      <Svg width={size} height={(size * height) / width} viewBox={`0 0 ${width} ${height}`}>
        {runs.map((run, index) => (
          // Een fractie breder, anders zie je op sommige schermen naden tussen de pixels.
          <Rect key={index} x={run.x} y={run.y} width={run.w + 0.02} height={1.02} fill={run.color} />
        ))}
      </Svg>
    </View>
  );
});

/** Een sprite op haar pastel tegel, zoals de avatars. */
export function PixelTileView({
  sprite,
  tile,
  size,
  radius,
  style,
}: {
  sprite: Sprite;
  tile: PixelTile;
  size: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius ?? size * 0.26,
          backgroundColor: PIXEL.tiles[tile],
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <PixelSprite sprite={sprite} size={size * 0.72} />
    </View>
  );
}
