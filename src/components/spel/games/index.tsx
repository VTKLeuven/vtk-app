import { createElement, type ComponentType } from 'react';

import type { AppGameKey } from '../../../api/contract';
import { ROUND_MAKERS } from '../../../spel/rounds';
import { QuickFire } from './QuickFire';
import type { GameProps } from './types';

/**
 * Elk spel wordt pas geladen als je het opent: samen dragen ze een halve megabyte aan kaarten,
 * steden, vlaggen en woorden, en dat hoeft niet bij de start van de app.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const LOAD: Partial<Record<AppGameKey, () => ComponentType<GameProps>>> = {
  kraan: () => (require('./Kraan') as typeof import('./Kraan')).Kraan,
  sorteerband: () => (require('./Sorteerband') as typeof import('./Sorteerband')).Sorteerband,
  schatten: () => (require('./Schatten') as typeof import('./Schatten')).Schatten,
  relais: () => (require('./Relais') as typeof import('./Relais')).Relais,
  leidingen: () => (require('./Leidingen') as typeof import('./Leidingen')).Leidingen,
  zekeringen: () => (require('./Zekeringen') as typeof import('./Zekeringen')).Zekeringen,
  magazijn: () => (require('./Magazijn') as typeof import('./Magazijn')).Magazijn,
  geheugen: () => (require('./Geheugen') as typeof import('./Geheugen')).Geheugen,
  blijde: () => (require('./Blijde') as typeof import('./Blijde')).Blijde,
  binairo: () => (require('./Binairo') as typeof import('./Binairo')).Binairo,
  laser: () => (require('./Laser') as typeof import('./Laser')).Laser,
  robot: () => (require('./Robot') as typeof import('./Robot')).Robot,
  si: () => (require('./Si') as typeof import('./Si')).Si,
  stopwatch: () => (require('./Stopwatch') as typeof import('./Stopwatch')).Stopwatch,
  robotica: () => (require('./Robotica') as typeof import('./Robotica')).Robotica,
  douane: () => (require('./Douane') as typeof import('./Douane')).Douane,
  puzzelstuk: () => (require('./Puzzelstuk') as typeof import('./Puzzelstuk')).Puzzelstuk,
  vlaggenverf: () => (require('./Vlaggenverf') as typeof import('./Vlaggenverf')).Vlaggenverf,
  rij: () => (require('./Rij') as typeof import('./Rij')).Rij,
  zever: () => (require('./Zever') as typeof import('./Zever')).Zever,
  pintje: () => (require('./Pintje') as typeof import('./Pintje')).Pintje,
  pixelvlag: () => (require('./Pixelvlag') as typeof import('./Pixelvlag')).Pixelvlag,
  duim: () => (require('./Duim') as typeof import('./Duim')).Duim,
  ver: () => (require('./Ver') as typeof import('./Ver')).Ver,
  lift: () => (require('./Lift') as typeof import('./Lift')).Lift,
  lief: () => (require('./Lief') as typeof import('./Lief')).Lief,
  boor: () => (require('./Boor') as typeof import('./Boor')).Boor,
  stadland: () => (require('./StadLand') as typeof import('./StadLand')).StadLand,
  top10: () => (require('./Top10') as typeof import('./Top10')).Top10,
  kliekjes: () => (require('./Kliekjes') as typeof import('./Kliekjes')).Kliekjes,
  kroegen: () => (require('./Kroegen') as typeof import('./Kroegen')).Kroegen,
  delen: () => (require('./Delen') as typeof import('./Delen')).Delen,
  wipper: () => (require('./Wipper') as typeof import('./Wipper')).Wipper,
  vinger: () => (require('./Vinger') as typeof import('./Vinger')).Vinger,
};
/* eslint-enable @typescript-eslint/no-require-imports */

/** Het spel zelf, voor een sleutel uit `APP_GAMES`. */
export function GameView({ game, seed, onDone }: GameProps & { game: AppGameKey }) {
  const make = ROUND_MAKERS[game];
  if (make) return <QuickFire game={game} seed={seed} onDone={onDone} make={make} />;
  const load = LOAD[game];
  return load ? createElement(load(), { seed, onDone }) : null;
}
