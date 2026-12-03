import type { AppGameKey } from '../../../api/contract';
import { ROUND_MAKERS } from '../../../spel/rounds';
import { Kraan } from './Kraan';
import { Leidingen } from './Leidingen';
import { Magazijn } from './Magazijn';
import { QuickFire } from './QuickFire';
import { Relais } from './Relais';
import { Schatten } from './Schatten';
import { Sorteerband } from './Sorteerband';
import type { GameProps } from './types';
import { Zekeringen } from './Zekeringen';

/** Het spel zelf, voor een sleutel uit `APP_GAMES`. */
export function GameView({ game, seed, onDone }: GameProps & { game: AppGameKey }) {
  const make = ROUND_MAKERS[game];
  if (make) return <QuickFire seed={seed} onDone={onDone} make={make} />;
  switch (game) {
    case 'kraan':
      return <Kraan seed={seed} onDone={onDone} />;
    case 'sorteerband':
      return <Sorteerband seed={seed} onDone={onDone} />;
    case 'schatten':
      return <Schatten seed={seed} onDone={onDone} />;
    case 'relais':
      return <Relais seed={seed} onDone={onDone} />;
    case 'leidingen':
      return <Leidingen seed={seed} onDone={onDone} />;
    case 'zekeringen':
      return <Zekeringen seed={seed} onDone={onDone} />;
    case 'magazijn':
      return <Magazijn seed={seed} onDone={onDone} />;
    default:
      return null;
  }
}
