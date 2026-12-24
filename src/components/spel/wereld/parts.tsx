import Svg, { G, Path, Polygon } from 'react-native-svg';

import { C, L, R } from './svg';

/** De onderdelen op de sorteerband, in een vlak van 80 op 80. */
export type PartKey = 'moer' | 'vijs' | 'chip' | 'tandwiel';

export function Part({ kind, size }: { kind: PartKey; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      {kind === 'moer' ? <Nut /> : kind === 'vijs' ? <Screw /> : kind === 'chip' ? <Chip /> : <Cog />}
    </Svg>
  );
}

function Nut() {
  const points = Array.from({ length: 6 }, (_, index) => {
    const angle = ((60 * index + 30) * Math.PI) / 180;
    return `${(40 + 34 * Math.cos(angle)).toFixed(1)},${(39 + 34 * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
  return (
    <G>
      <G transform="translate(0 4)">
        <Polygon points={points} fill="#5F6B80" />
      </G>
      <Polygon points={points} fill="#C3CBD8" />
      <C x={40} y={39} r={23} c="#E3E8F0" />
      <C x={40} y={39} r={15} c="#5F6B80" />
      <C x={40} y={41} r={12.5} c="#2B3448" />
    </G>
  );
}

function Screw() {
  return (
    <G>
      <Path d="M31,24 h18 v38 l-9,13 l-9,-13z" fill="#E0A919" />
      {[0, 1, 2, 3, 4].map((index) => (
        <L key={index} x1={28} y1={35 + index * 8} x2={52} y2={30 + index * 8} c="#8A6410" w={3.4} />
      ))}
      <Path d="M20,8 h40 q5,0 5,5 v9 q0,3 -3,3 h-44 q-3,0 -3,-3 v-9 q0,-5 5,-5z" fill="#F2C230" />
      <R x={15} y={19} w={50} h={6} c="#B98C12" r={3} />
      <R x={36.5} y={8} w={7} h={9} c="#8A6410" r={1} />
    </G>
  );
}

function Chip() {
  return (
    <G>
      {[-1.5, -0.5, 0.5, 1.5].map((row) => (
        <R key={row} x={7} y={37 + row * 14} w={66} h={7} c="#D9A83A" r={2} />
      ))}
      <R x={17} y={8} w={46} h={64} c="#1B2130" r={6} />
      <R x={17} y={8} w={46} h={8} c="#39435A" r={5} />
      <C x={27} y={26} r={4} c="#7C87A3" />
      <R x={28} y={43} w={24} h={4.5} c="#7C87A3" r={2} />
      <R x={28} y={53} w={15} h={4.5} c="#7C87A3" r={2} />
    </G>
  );
}

function Cog() {
  return (
    <G>
      {Array.from({ length: 4 }, (_, index) => (
        <G key={index} rotation={index * 45} originX={40} originY={40}>
          <R x={32} y={5} w={16} h={70} c="#D26A32" r={4} />
        </G>
      ))}
      <C x={40} y={40} r={27} c="#D26A32" />
      <C x={40} y={40} r={21} c="#EB8A4E" />
      <C x={40} y={40} r={10} c="#7A3512" />
    </G>
  );
}
