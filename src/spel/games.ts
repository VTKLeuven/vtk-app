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
  RULER,
  SWITCH,
  NETWORK,
  TANGENT,
  MATRIX,
  ARGAND,
  SEQUENCE,
  TUBES,
  PULLEY,
  ROTATE,
  RAM,
  TREBUCHET,
  BINAIRO,
  LASER,
  ROBOT,
  CARDS,
  STOPWATCH,
  ROBOTARM,
} from '../pixel/sprites';
import type { Sprite } from '../pixel/PixelSprite';
import type { PixelTile } from '../theme/tokens';

/**
 * De spelletjes van Spelen, zoals de app ze toont. Welke er zijn en hoe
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
    howTo: t('Een minuut om zoveel mogelijk sommen op te lossen. Fout kost je drie seconden.', 'One minute to solve as many sums as you can. A wrong answer costs three seconds.'),
    sprite: CALCULATOR,
    tile: 'yellow',
    unit: t('juist', 'correct'),
  },
  eenheden: {
    name: t('Eenheden', 'Units'),
    tagline: t('Van km naar mm zonder te twijfelen', 'From km to mm without hesitating'),
    howTo: t('Zet om naar de gevraagde eenheid. Een minuut, fout kost drie seconden.', 'Convert to the unit asked. One minute, a wrong answer costs three seconds.'),
    sprite: RULER,
    tile: 'sky',
    unit: t('juist', 'correct'),
  },
  poorten: {
    name: t('Logica', 'Logic'),
    tagline: t('Een schakeling van drie of vier poorten', 'A circuit of three or four gates'),
    howTo: t('Volg de schakeling van links naar rechts: wat komt er op het einde uit, 0 of 1? Drie poorten, later vier. Een minuut, fout kost drie seconden.', 'Follow the circuit from left to right: what comes out at the end, 0 or 1? Three gates, later four. One minute, a wrong answer costs three seconds.'),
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
    howTo: t('Welk element hoort bij het symbool? Een minuut, fout kost drie seconden.', 'Which element goes with the symbol? One minute, a wrong answer costs three seconds.'),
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
    howTo: t('De kraan brengt telkens een verdieping. Tik om ze te lossen. Wat uitsteekt, valt eraf; precies erop en ze blijft even breed.', 'The crane brings one floor at a time. Tap to release it. Whatever sticks out falls off; land it exactly and it stays as wide.'),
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
    howTo: t('Je ziet iets met zijn waarde. Is het volgende hoger of lager? Hoe langer je reeks, hoe dichter ze bij elkaar liggen. Eén fout en het is gedaan.', "You see something with its value. Is the next one higher or lower? The longer your streak, the closer they get. One mistake and you're out."),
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
  netwerk: {
    name: t('Vervangweerstand', 'Equivalent resistance'),
    tagline: t('Serie, parallel, en alles ertussen', 'Series, parallel and everything in between'),
    howTo: t('Hoe groot is de weerstand tussen A en B? Eerst twee weerstanden, later vier. Een minuut, fout kost drie seconden.', "What's the resistance between A and B? Two resistors first, four later. One minute, a wrong answer costs three seconds."),
    sprite: NETWORK,
    tile: 'peach',
    unit: t('juist', 'correct'),
  },
  afgeleiden: {
    name: t('Afgeleiden', 'Derivatives'),
    tagline: t('Kettingregel zonder nadenken', 'Chain rule without thinking'),
    howTo: t('Kies de afgeleide. Eerst de standaardfuncties, dan de kettingregel, later de productregel. Een minuut, fout kost drie seconden.', 'Pick the derivative. Standard functions first, then the chain rule, later the product rule. One minute, a wrong answer costs three seconds.'),
    sprite: TANGENT,
    tile: 'sky',
    unit: t('juist', 'correct'),
  },
  matrix: {
    name: t('Determinant', 'Determinant'),
    tagline: t('Lineaire algebra uit je hoofd', 'Linear algebra in your head'),
    howTo: t('Wat is de determinant? Twee op twee, later drie op drie met nullen. Een minuut, fout kost drie seconden.', "What's the determinant? Two by two, later three by three with zeros. One minute, a wrong answer costs three seconds."),
    sprite: MATRIX,
    tile: 'periwinkle',
    unit: t('juist', 'correct'),
  },
  complex: {
    name: t('Complexe getallen', 'Complex numbers'),
    tagline: t('i² = −1, en verder', 'i² = −1, and onwards'),
    howTo: t('Optellen, vermenigvuldigen, modulus, machten van i en het argument. Een minuut, fout kost drie seconden.', 'Add, multiply, modulus, powers of i and the argument. One minute, a wrong answer costs three seconds.'),
    sprite: ARGAND,
    tile: 'lilac',
    unit: t('juist', 'correct'),
  },
  reeksen: {
    name: t('Wat komt erna?', 'What comes next?'),
    tagline: t('Vind het patroon in de rij', 'Find the pattern'),
    howTo: t('Vijf getallen: wat is het zesde? Hoe verder, hoe sluwer het patroon. Een minuut, fout kost drie seconden.', 'Five numbers: what is the sixth? The further you get, the sneakier the pattern. One minute, a wrong answer costs three seconds.'),
    sprite: SEQUENCE,
    tile: 'mint',
    unit: t('juist', 'correct'),
  },
  reacties: {
    name: t('Reacties', 'Reactions'),
    tagline: t('Maak de vergelijking kloppend', 'Balance the equation'),
    howTo: t('Welke kleinste gehele coëfficiënten maken de reactie kloppend? Tel de atomen. Een minuut, fout kost drie seconden.', 'Which smallest whole coefficients balance the reaction? Count the atoms. One minute, a wrong answer costs three seconds.'),
    sprite: TUBES,
    tile: 'rose',
    unit: t('juist', 'correct'),
  },
  katrol: {
    name: t('Takel', 'Pulleys'),
    tagline: t('Tel de touwen', 'Count the ropes'),
    howTo: t('Hoeveel kracht heb je nodig om de last te heffen, en hoeveel touw trek je in? Tel de touwen die de onderste blok dragen. Een minuut.', 'How much force lifts the load, and how much rope do you pull? Count the ropes holding the lower block. One minute.'),
    sprite: PULLEY,
    tile: 'sand',
    unit: t('juist', 'correct'),
  },
  draaien: {
    name: t('Draaien', 'Rotations'),
    tagline: t('Ruimtelijk inzicht, zoals in de ijkingstoets', 'Spatial reasoning, like the entrance test'),
    howTo: t('Welke van de vier is dezelfde vorm, enkel gedraaid? Een spiegelbeeld telt niet. Een minuut, fout kost drie seconden.', 'Which of the four is the same shape, only rotated? A mirror image does not count. One minute, a wrong answer costs three seconds.'),
    sprite: ROTATE,
    tile: 'lilac',
    unit: t('juist', 'correct'),
  },
  geheugen: {
    name: t('Geheugenchip', 'Memory chip'),
    tagline: t('Onthoud welke cellen oplichtten', 'Remember which cells lit up'),
    howTo: t('Een paar cellen lichten even op. Tik ze daarna allemaal aan. Elke ronde één meer; drie fouten en je chip is vol.', 'A few cells light up for a moment. Then tap them all. One more each round; three mistakes and your chip is full.'),
    sprite: RAM,
    tile: 'sage',
    unit: t('rondes', 'rounds'),
  },
  blijde: {
    name: t('Blijde', 'Trebuchet'),
    tagline: t('Mik op de toren', 'Aim for the tower'),
    howTo: t('Kies de hoek, houd ingedrukt om op te spannen en laat los om te werpen. Tien worpen; midden in de roos is drie punten, de rand één.', 'Pick the angle, hold to wind up and let go to throw. Ten shots; dead centre is three points, the edge one.'),
    sprite: TREBUCHET,
    tile: 'sand',
    unit: t('punten', 'points'),
  },
  binairo: {
    name: t('Binaire puzzel', 'Binary puzzle'),
    tagline: t('Nullen en enen, eerlijk verdeeld', 'Ones and zeros, shared fairly'),
    howTo: t('Vul het rooster met 0 en 1. Per rij en kolom even veel van elk, nooit drie dezelfde naast elkaar, en geen twee rijen of kolommen gelijk. Tik om te wisselen.', 'Fill the grid with 0 and 1. Equal numbers of each per row and column, never three the same in a row, and no two rows or columns alike. Tap to switch.'),
    sprite: BINAIRO,
    tile: 'yellow',
    unit: '',
  },
  laser: {
    name: t('Laser', 'Laser'),
    tagline: t('Stuur de straal langs de spiegels', 'Steer the beam with mirrors'),
    howTo: t('Tik op een spiegel om hem te draaien. Laat de straal langs alle kristallen in de ontvanger eindigen.', 'Tap a mirror to turn it. Send the beam past every crystal and into the receiver.'),
    sprite: LASER,
    tile: 'rose',
    unit: '',
  },
  robot: {
    name: t('Robot', 'Robot'),
    tagline: t('Hij stopt pas aan een muur', 'It only stops at a wall'),
    howTo: t('Veeg of tik een pijl: de robot rijdt tot hij ergens tegen botst. Breng hem naar zijn laadpaal, drie keer na elkaar.', 'Swipe or tap an arrow: the robot drives until it hits something. Get it to its charger, three times in a row.'),
    sprite: ROBOT,
    tile: 'fog',
    unit: '',
  },
  si: {
    name: t('SI-eenheden', 'SI units'),
    tagline: t('Welke eenheid hoort bij welke grootheid?', 'Which unit goes with which quantity?'),
    howTo: t('Draai twee kaartjes om. Zoek bij elke eenheid haar grootheid: Pa bij druk, J bij energie. Zo snel mogelijk alle paren.', 'Turn over two cards. Match each unit to its quantity: Pa to pressure, J to energy. All pairs, as fast as you can.'),
    sprite: CARDS,
    tile: 'periwinkle',
    unit: '',
  },
  stopwatch: {
    name: t('Stopwatch', 'Stopwatch'),
    tagline: t('Tel de seconden zonder te kijken', 'Count the seconds without looking'),
    howTo: t('Start de klok en stop ze op de gevraagde tijd. Na een seconde verdwijnen de cijfers. Drie keer; wat je ernaast zit, telt op.', "Start the clock and stop it at the time asked. After one second the digits disappear. Three times; how far off you are adds up."),
    sprite: STOPWATCH,
    tile: 'mint',
    unit: '',
  },
  robotica: {
    name: t('Robotdokter', 'Robot doctor'),
    tagline: t('Regeltechniek en sensoren, in actie', 'Control and sensors, in action'),
    howTo: t(
      'Acht rondes. In drie doet een robot iets mis, zoals een arm die blijft zwaaien of een drone die wegdrijft: kies welke ingreep het oplost en kijk of hij het daarna wel doet. In twee stel je hem zelf af met schuifjes. In drie ben je zelf de robot: zoek uit waar hij staat, breng met een arm een blok naar de bak, en houd een slinger rechtop. Elke geslaagde ronde is 100 punten, met tot 50 extra voor wie snel of strak werkt.',
      'Eight rounds. In three, a robot misbehaves, like an arm that keeps swinging or a drone that drifts away: pick the fix and watch whether it gets it right. In two, you tune it yourself with sliders. In three, you are the robot: work out where it is, bring a block to the bin with an arm, and keep a pole upright. Each round you pass is 100 points, with up to 50 more for working fast or tight.',
    ),
    sprite: ROBOTARM,
    tile: 'peach',
    unit: t('punten', 'points'),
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

/**
 * De spelletjes die de app vandaag toont, in de volgorde van de server (Admin ›
 * Website › App › Spelletjes). Een sleutel die deze app niet kent, valt weg; een
 * antwoord van een oudere server (of uit een oude cache) zonder `lineup` toont
 * alles.
 */
export function lineupGames(spel: { lineup?: { games: string[] } | null } | null | undefined): GameInfo[] {
  const keys = spel?.lineup?.games;
  if (!keys) return GAMES;
  return keys.map(gameInfo).filter((info): info is GameInfo => info !== null);
}
