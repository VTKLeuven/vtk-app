import { memo } from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { CLOVER } from '../theme/tokens';

/** Een blad als hartje, met de punt in het midden van het vak van 24 en de inkeping naar boven. */
const LEAF =
  'M12 11.2C10.2 9.9 7.9 8.1 7.9 5.6C7.9 3.8 9.1 2.6 10.5 2.6C11.3 2.6 11.8 3.1 12 4.6C12.2 3.1 12.7 2.6 13.5 2.6C14.9 2.6 16.1 3.8 16.1 5.6C16.1 8.1 13.8 9.9 12 11.2Z';
const STEM = 'M12 11.6C12.2 15.3 13.2 18.5 15.6 21.4';
const FILLS = [CLOVER.leaf, CLOVER.leafLight, CLOVER.leaf, CLOVER.leafLight];

/**
 * Het klavertje vier bij succes wensen, in plaats van de emoji (15 december 2026): die
 * stond in de ronde knop niet in het midden, omdat een tekstregel hem omhoog duwde, en
 * zag er bij elk toestel anders uit. Schuin als een X met een steel, want een plus leest
 * als een bloem. De blaadjes staan iets hoger, zodat het geheel met de steel in het
 * midden van zijn vak staat.
 */
export const Clover = memo(function Clover({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={STEM} fill="none" stroke={CLOVER.stem} strokeWidth={1.7} strokeLinecap="round" />
      <G transform="translate(12 10.2) rotate(45) translate(-12 -12)">
        {FILLS.map((fill, k) => (
          <Path key={k} d={LEAF} fill={fill} transform={k === 0 ? undefined : `rotate(${k * 90} 12 12)`} />
        ))}
      </G>
    </Svg>
  );
});
