import { G } from 'react-native-svg';
import Svg from 'react-native-svg';

import { R } from './svg';

const SEGMENTS: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };

/** Een getal op een display met zeven segmenten; wat uit staat, zie je flauw. */
export function SevenSegment({ text, height: h }: { text: string; height: number }) {
  const w = h * 0.56;
  const s = h * 0.13;
  const step = w + h * 0.2;
  const m = h / 2;
  const boxes: [string, number, number, number, number][] = [
    ['a', s * 0.6, 0, w - s * 1.2, s], ['d', s * 0.6, h - s, w - s * 1.2, s], ['g', s * 0.6, m - s / 2, w - s * 1.2, s],
    ['f', 0, s * 0.6, s, m - s * 0.9], ['e', 0, m + s * 0.3, s, m - s * 0.9], ['b', w - s, s * 0.6, s, m - s * 0.9], ['c', w - s, m + s * 0.3, s, m - s * 0.9],
  ];
  return (
    <Svg width={text.length * step - h * 0.2} height={h}>
      {[...text].map((digit, index) => (
        <G key={index}>
          {boxes.map(([name, x, y, bw, bh]) => (
            <R key={name} x={index * step + x} y={y} w={bw} h={bh} c={SEGMENTS[digit]?.includes(name) ? '#FF5A47' : '#331310'} r={s / 2.4} />
          ))}
        </G>
      ))}
    </Svg>
  );
}
