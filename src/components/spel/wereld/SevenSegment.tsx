import { segmenten } from '../../../spel/blok/snel';
import { Pix } from '../blok/Pix';

/** Een getal op een display met zeven segmenten; wat uit staat, zie je flauw. */
export function SevenSegment({ text, height }: { text: string; height: number }) {
  return <Pix id={`seg:${text}`} maak={() => segmenten(text)} px={height >= 40 ? 2 : 1.5} />;
}
