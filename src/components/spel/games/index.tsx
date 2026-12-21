import type { AppGameKey } from '../../../api/contract';
import { ROUND_MAKERS } from '../../../spel/rounds';
import { Binairo } from './Binairo';
import { Blijde } from './Blijde';
import { Geheugen } from './Geheugen';
import { Kraan } from './Kraan';
import { Laser } from './Laser';
import { Leidingen } from './Leidingen';
import { Magazijn } from './Magazijn';
import { QuickFire } from './QuickFire';
import { Relais } from './Relais';
import { Robot } from './Robot';
import { Robotica } from './Robotica';
import { Schatten } from './Schatten';
import { Si } from './Si';
import { Sorteerband } from './Sorteerband';
import { Stopwatch } from './Stopwatch';
import type { GameProps } from './types';
import { Zekeringen } from './Zekeringen';

/**
 * Draaien kost drie seconden per fout en niet twee (intake #53): met vier keuzes en een
 * tekening die je moet bekijken, haalde blind op de eerste tikken meer dan echt proberen.
 */
const PENALTY_MS: Partial<Record<AppGameKey, number>> = { draaien: 3_000 };

/** Het spel zelf, voor een sleutel uit `APP_GAMES`. */
export function GameView({ game, seed, onDone }: GameProps & { game: AppGameKey }) {
  const make = ROUND_MAKERS[game];
  if (make) return <QuickFire seed={seed} onDone={onDone} make={make} penaltyMs={PENALTY_MS[game]} />;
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
    case 'geheugen':
      return <Geheugen seed={seed} onDone={onDone} />;
    case 'blijde':
      return <Blijde seed={seed} onDone={onDone} />;
    case 'binairo':
      return <Binairo seed={seed} onDone={onDone} />;
    case 'laser':
      return <Laser seed={seed} onDone={onDone} />;
    case 'robot':
      return <Robot seed={seed} onDone={onDone} />;
    case 'si':
      return <Si seed={seed} onDone={onDone} />;
    case 'stopwatch':
      return <Stopwatch seed={seed} onDone={onDone} />;
    case 'robotica':
      return <Robotica seed={seed} onDone={onDone} />;
    default:
      return null;
  }
}
