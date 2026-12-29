import { Text, View } from 'react-native';

import type { AppGameKey } from '../../../api/contract';
import type { Visual } from '../../../spel/rounds';
import { FONTS } from '../../../theme/tokens';
import { MathText, mathSize } from './MathText';
import { SevenSegment } from './SevenSegment';
import { Blocks } from './scenes/Drawn';
import { lampje } from '../../../spel/blok/snel';
import { Pix } from '../blok/Pix';
import { fitText } from './svg';

const SERIF: AppGameKey[] = ['grafiek', 'afgeleiden', 'complex'];

/**
 * Wat er op een toets staat: een getal, een formule, een lampje of een vorm. `all` zijn de
 * teksten van elke toets: ze krijgen samen de grootte die voor de langste past.
 */
export function KeyLabel({ game, option, all, visual, width, height, color }: { game: AppGameKey; option: string; all: string[]; visual?: Visual; width: number; height: number; color: string }) {
  if (visual?.type === 'shape') return <Blocks cells={visual.cells} w={width - 24} h={height - 22} color="#E4572E" max={24} />;
  if (game === 'binair') return <SevenSegment text={option} height={Math.min(46, height * 0.5)} />;
  if (game === 'poorten') {
    const on = option === '1';
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pix id={`lampje:${on}`} maak={() => lampje(on)} px={2} />
        <Text style={{ fontFamily: FONTS.bold, fontSize: Math.min(58, height * 0.5), color }}>{option}</Text>
      </View>
    );
  }
  if (SERIF.includes(game)) {
    const short = (text: string) => text.replace('f′(x) = ', '');
    const size = Math.min(...all.map((text) => mathSize(short(text), width - 22, height - 14, 38)));
    return <MathText text={short(option)} size={size} color={color} />;
  }
  const size = Math.min(...all.map((text) => fitText(text, width - 18, Math.min(32, height * 0.4), 0.59)));
  return (
    <Text style={{ fontFamily: FONTS.bold, fontSize: size, color, fontVariant: ['tabular-nums'] }} numberOfLines={1}>
      {option}
    </Text>
  );
}
