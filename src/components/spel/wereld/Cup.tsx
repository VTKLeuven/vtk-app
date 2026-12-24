import Svg, { Path, Rect } from 'react-native-svg';

/** De beker bij een record, een gewonnen uitdaging of de eerste plaats. */
export function Cup({ width = 150 }: { width?: number }) {
  return (
    <Svg width={width} height={width * 0.82} viewBox="16 18 168 138">
      <Path d="M58 40h-24q0 40 32 46M142 40h24q0 40 -32 46" fill="none" stroke="#FFD23F" strokeWidth={10} strokeLinecap="round" />
      <Rect x={92} y={104} width={16} height={28} fill="#D9A212" />
      <Path d="M58 30h84v34a42 46 0 0 1 -84 0z" fill="#FFD23F" />
      <Path d="M112 30h30v34a42 46 0 0 1 -42 46q20 -20 12 -80z" fill="#D9A212" />
      <Rect x={52} y={24} width={96} height={11} rx={5.5} fill="#FFE48A" />
      <Rect x={68} y={130} width={64} height={17} rx={5} fill="#0E1A36" />
    </Svg>
  );
}
