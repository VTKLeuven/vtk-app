import { APP_GAMES, type AppGameKey } from '../api/contract';
import { IS_EN, t } from '../i18n';
import {
  BITS,
  BOLT,
  CALCULATOR,
  CONVEYOR,
  CRANE,
  CRATE,
  FLASK,
  GATE,
  GEAR,
  GRAPH,
  LEVER,
  MAGNIFIER,
  PIPE,
  RESISTOR,
  RULER,
  SWITCH,
} from '../pixel/sprites';
import type { Sprite } from '../pixel/PixelSprite';
import type { PixelTile } from '../theme/tokens';

/**
 * De zestien spelletjes van Spelen, zoals de app ze toont. Welke er zijn en hoe
 * hun score telt (meer of minder is beter, binnen welke grenzen), staat in het
 * contract (`APP_GAMES`); de server weigert wat daarbuiten valt. Hier staat enkel
 * wat de app erbij nodig heeft: een naam, een tekening en de uitleg.
 *
 * `kind` zegt hoe de score leest: `count` (zoveel juist), `ms` (een tijd).
 */
export type GameInfo = {
  key: AppGameKey;
  name: string;
  /** Eén regel onder de naam. */
  tagline: string;
  /** Wat je moet doen, voor je begint. */
  howTo: string;
  sprite: Sprite;
  tile: PixelTile;
  kind: 'count' | 'ms';
  /** Wat er na het getal komt: "juist", "hoog", "op rij". Leeg bij een tijd. */
  unit: string;
};

const INFO: Record<AppGameKey, Omit<GameInfo, 'key' | 'kind'>> = {
  rekenen: {
    name: t('Hoofdrekenen', 'Mental maths'),
    tagline: t('Zonder rekenmachine, zoals in het eerste jaar', 'No calculator, like first year'),
    howTo: t('Een minuut om zoveel mogelijk sommen op te lossen. Fout kost je twee seconden.', 'One minute to solve as many sums as you can. A wrong answer costs two seconds.'),
    sprite: CALCULATOR,
    tile: 'yellow',
    unit: t('juist', 'correct'),
  },
  eenheden: {
    name: t('Eenheden', 'Units'),
    tagline: t('Van km naar mm zonder te twijfelen', 'From km to mm without hesitating'),
    howTo: t('Zet om naar de gevraagde eenheid. Een minuut, fout kost twee seconden.', 'Convert to the unit asked. One minute, a wrong answer costs two seconds.'),
    sprite: RULER,
    tile: 'sky',
    unit: t('juist', 'correct'),
  },
  weerstand: {
    name: t('Kleurcode', 'Colour code'),
    tagline: t('Lees de banden van een weerstand', 'Read the bands on a resistor'),
    howTo: t('Welke waarde heeft de weerstand? Twee cijfers, dan het aantal nullen. Een minuut.', 'What value is the resistor? Two digits, then the number of zeros. One minute.'),
    sprite: RESISTOR,
    tile: 'peach',
    unit: t('juist', 'correct'),
  },
  poorten: {
    name: t('Logica', 'Logic'),
    tagline: t('AND, OR, XOR en hun kwade broers', 'AND, OR, XOR and their evil twins'),
    howTo: t('Wat komt er uit de poort, 0 of 1? Een minuut, fout kost twee seconden.', 'What comes out of the gate, 0 or 1? One minute, a wrong answer costs two seconds.'),
    sprite: GATE,
    tile: 'periwinkle',
    unit: t('juist', 'correct'),
  },
  binair: {
    name: t('Binair', 'Binary'),
    tagline: t('Enen en nullen naar gewone getallen', 'Ones and zeros to normal numbers'),
    howTo: t('Zet het binaire getal om naar het decimaal. Een minuut.', 'Convert the binary number to decimal. One minute.'),
    sprite: BITS,
    tile: 'mint',
    unit: t('juist', 'correct'),
  },
  elementen: {
    name: t('Elementen', 'Elements'),
    tagline: t('Het periodiek systeem, uit je hoofd', 'The periodic table, by heart'),
    howTo: t('Welk element hoort bij het symbool? Een minuut, fout kost twee seconden.', 'Which element goes with the symbol? One minute, a wrong answer costs two seconds.'),
    sprite: FLASK,
    tile: 'sage',
    unit: t('juist', 'correct'),
  },
  grafiek: {
    name: t('Grafieken', 'Graphs'),
    tagline: t('Welke functie is dat?', 'Which function is that?'),
    howTo: t('Kijk naar de grafiek en kies de functie. Een minuut.', 'Look at the graph and pick the function. One minute.'),
    sprite: GRAPH,
    tile: 'fog',
    unit: t('juist', 'correct'),
  },
  tandwielen: {
    name: t('Tandwielen', 'Gears'),
    tagline: t('Hoe snel draait het laatste wiel?', 'How fast does the last gear turn?'),
    howTo: t('Het eerste wiel draait aan een gegeven toerental. Hoe snel draait het laatste? Een minuut.', 'The first gear turns at a given speed. How fast does the last one turn? One minute.'),
    sprite: GEAR,
    tile: 'sand',
    unit: t('juist', 'correct'),
  },
  hefboom: {
    name: t('Hefboom', 'Lever'),
    tagline: t('Breng de wip in evenwicht', 'Balance the seesaw'),
    howTo: t('Welk gewicht moet er aan de andere kant om de hefboom in evenwicht te brengen? Een minuut.', 'What weight on the other side balances the lever? One minute.'),
    sprite: LEVER,
    tile: 'lilac',
    unit: t('juist', 'correct'),
  },
  kraan: {
    name: t('Torenkraan', 'Tower crane'),
    tagline: t('Stapel zo hoog als je kan', 'Stack as high as you can'),
    howTo: t('De kraan zwaait een balk heen en weer. Tik om hem te laten zakken. Wat uitsteekt, valt eraf.', 'The crane swings a beam back and forth. Tap to drop it. Whatever sticks out falls off.'),
    sprite: CRANE,
    tile: 'sky',
    unit: t('hoog', 'high'),
  },
  sorteerband: {
    name: t('Sorteerband', 'Conveyor'),
    tagline: t('Moer, vijs, chip of tandwiel', 'Nut, screw, chip or cog'),
    howTo: t('Tik op de bak waar het onderdeel in hoort, voor de tijd op is. Drie fouten en de band stopt.', 'Tap the bin the part belongs in, before time runs out. Three mistakes and the belt stops.'),
    sprite: CONVEYOR,
    tile: 'peach',
    unit: t('gesorteerd', 'sorted'),
  },
  schatten: {
    name: t('Hoger of lager', 'Higher or lower'),
    tagline: t('Is het meer of minder?', 'Is it more or less?'),
    howTo: t('Je ziet iets met zijn waarde. Is het volgende hoger of lager? Eén fout en het is gedaan.', "You see something with its value. Is the next one higher or lower? One mistake and you're out."),
    sprite: MAGNIFIER,
    tile: 'yellow',
    unit: t('op rij', 'in a row'),
  },
  relais: {
    name: t('Relais', 'Relay'),
    tagline: t('Hoe snel zijn je reflexen?', 'How fast are your reflexes?'),
    howTo: t('Tik zodra het lampje aangaat. Vijf keer, je gemiddelde telt. Te vroeg kost een seconde.', 'Tap as soon as the lamp lights up. Five times, your average counts. Too early costs a second.'),
    sprite: BOLT,
    tile: 'rose',
    unit: '',
  },
  leidingen: {
    name: t('Leidingen', 'Pipes'),
    tagline: t('Draai tot alles aangesloten is', 'Rotate until everything connects'),
    howTo: t('Tik op een stuk buis om het te draaien. Alles moet aan elkaar hangen, zonder open einde.', 'Tap a pipe to rotate it. Everything has to connect, with no open ends.'),
    sprite: PIPE,
    tile: 'mint',
    unit: '',
  },
  zekeringen: {
    name: t('Zekeringkast', 'Fuse box'),
    tagline: t('Zet alle lampen aan', 'Turn all the lights on'),
    howTo: t('Een schakelaar zet zichzelf en zijn buren om. Krijg alle lampen aan.', 'A switch flips itself and its neighbours. Get every light on.'),
    sprite: SWITCH,
    tile: 'fog',
    unit: '',
  },
  magazijn: {
    name: t('Magazijn', 'Warehouse'),
    tagline: t('Schuif de kisten op hun plaats', 'Slide the crates into place'),
    howTo: t('Schuif de kisten tot ze van 1 tot 8 op volgorde staan, met het lege vak rechtsonder.', 'Slide the crates until they read 1 to 8, with the empty spot bottom right.'),
    sprite: CRATE,
    tile: 'sand',
    unit: '',
  },
};

export const GAMES: GameInfo[] = APP_GAMES.map((game) => ({
  key: game.key,
  kind: game.order === 'low' ? 'ms' : 'count',
  ...INFO[game.key],
}));

export function gameInfo(key: string): GameInfo | null {
  return GAMES.find((game) => game.key === key) ?? null;
}

/** De grenzen uit het contract: een tijd onder het minimum telt als het minimum. */
export function clampScore(key: AppGameKey, score: number): number {
  const game = APP_GAMES.find((entry) => entry.key === key);
  if (!game) return Math.round(score);
  return Math.min(game.max, Math.max(game.min, Math.round(score)));
}

/** Een score zoals je ze leest: "12 juist", "0,245 s", "1:04". */
export function formatScore(info: GameInfo, score: number | null | undefined): string {
  if (score == null) return '-';
  if (info.kind === 'count') return info.unit ? `${score} ${info.unit}` : String(score);
  if (score < 10_000) {
    const seconds = (score / 1000).toFixed(score < 1000 ? 3 : 2);
    return `${IS_EN ? seconds : seconds.replace('.', ',')} s`;
  }
  const total = Math.round(score / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
