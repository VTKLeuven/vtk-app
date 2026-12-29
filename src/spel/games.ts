import { APP_GAMES, type AppGameKey } from '../api/contract';
import { IS_EN, t } from '../i18n';
import { penaltySeconds } from './penalty';

/**
 * De spelletjes van Spelen, zoals de app ze toont. Welke er zijn en hoe
 * hun score telt (meer of minder is beter, binnen welke grenzen), staat in het
 * contract (`APP_GAMES`); de server weigert wat daarbuiten valt. Hier staat enkel
 * wat de app erbij nodig heeft: een naam en de uitleg.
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
  kind: 'count' | 'ms';
  /** Wat er na het getal komt: "juist", "hoog", "op rij". Leeg bij een tijd. */
  unit: string;
};

/** De uitleg van een spel van een minuut, met wat een fout antwoord daar kost. */
function quick(game: AppGameKey, nl: string, en: string): string {
  const cost = penaltySeconds(game);
  return t(`${nl} Je hebt een minuut; een fout antwoord kost ${cost} seconden.`, `${en} You have one minute; a wrong answer costs ${cost} seconds.`);
}

const INFO: Record<AppGameKey, Omit<GameInfo, 'key' | 'kind'>> = {
  rekenen: {
    name: t('Hoofdrekenen', 'Mental maths'),
    tagline: t('Zonder rekenmachine, zoals in het eerste jaar', 'No calculator, like first year'),
    howTo: quick('rekenen', 'Los zoveel mogelijk sommen op.', 'Solve as many sums as you can.'),
    unit: t('juist', 'correct'),
  },
  eenheden: {
    name: t('Eenheden', 'Units'),
    tagline: t('Van km naar mm zonder te twijfelen', 'From km to mm without hesitating'),
    howTo: quick('eenheden', 'Zet om naar de gevraagde eenheid.', 'Convert to the unit asked.'),
    unit: t('juist', 'correct'),
  },
  poorten: {
    name: t('Logica', 'Logic'),
    tagline: t('Een schakeling van drie of vier poorten', 'A circuit of three or four gates'),
    howTo: quick('poorten', 'Volg de schakeling van links naar rechts: wat komt er op het einde uit, 0 of 1? Drie poorten, later vier.', 'Follow the circuit from left to right: what comes out at the end, 0 or 1? Three gates, later four.'),
    unit: t('juist', 'correct'),
  },
  binair: {
    name: t('Binair', 'Binary'),
    tagline: t('Enen en nullen naar gewone getallen', 'Ones and zeros to normal numbers'),
    howTo: quick('binair', 'Zet het binaire getal om naar het decimaal.', 'Convert the binary number to decimal.'),
    unit: t('juist', 'correct'),
  },
  elementen: {
    name: t('Elementen', 'Elements'),
    tagline: t('Het periodiek systeem, uit je hoofd', 'The periodic table, by heart'),
    howTo: quick('elementen', 'Welk element hoort bij het symbool?', 'Which element goes with the symbol?'),
    unit: t('juist', 'correct'),
  },
  grafiek: {
    name: t('Grafieken', 'Graphs'),
    tagline: t('Welke functie is dat?', 'Which function is that?'),
    howTo: quick('grafiek', 'Kijk naar de grafiek en kies de functie.', 'Look at the graph and pick the function.'),
    unit: t('juist', 'correct'),
  },
  tandwielen: {
    name: t('Tandwielen', 'Gears'),
    tagline: t('Hoe snel draait het laatste wiel?', 'How fast does the last gear turn?'),
    howTo: quick('tandwielen', 'Het eerste wiel draait aan een gegeven toerental. Hoe snel draait het laatste?', 'The first gear turns at a given speed. How fast does the last one turn?'),
    unit: t('juist', 'correct'),
  },
  hefboom: {
    name: t('Hefboom', 'Lever'),
    tagline: t('Breng de wip in evenwicht', 'Balance the seesaw'),
    howTo: quick('hefboom', 'Welk gewicht moet er aan de andere kant om de hefboom in evenwicht te brengen?', 'What weight on the other side balances the lever?'),
    unit: t('juist', 'correct'),
  },
  kraan: {
    name: t('Torenkraan', 'Tower crane'),
    tagline: t('Stapel zo hoog als je kan', 'Stack as high as you can'),
    howTo: t('De kraan brengt telkens een verdieping. Tik om ze te lossen. Wat uitsteekt, valt eraf; precies erop en ze blijft even breed.', 'The crane brings one floor at a time. Tap to release it. Whatever sticks out falls off; land it exactly and it stays as wide.'),
    unit: t('hoog', 'high'),
  },
  sorteerband: {
    name: t('Sorteerband', 'Conveyor'),
    tagline: t('Moer, vijs, chip of tandwiel', 'Nut, screw, chip or cog'),
    howTo: t('Tik op de bak waar het onderdeel in hoort, voor de tijd op is. Drie fouten en de band stopt.', 'Tap the bin the part belongs in, before time runs out. Three mistakes and the belt stops.'),
    unit: t('gesorteerd', 'sorted'),
  },
  schatten: {
    name: t('Hoger of lager', 'Higher or lower'),
    tagline: t('Is het meer of minder?', 'Is it more or less?'),
    howTo: t('Je ziet iets met zijn waarde. Is het volgende hoger of lager? Hoe langer je reeks, hoe dichter ze bij elkaar liggen. Eén fout en het is gedaan.', "You see something with its value. Is the next one higher or lower? The longer your streak, the closer they get. One mistake and you're out."),
    unit: t('op rij', 'in a row'),
  },
  relais: {
    name: t('Relais', 'Relay'),
    tagline: t('Hoe snel zijn je reflexen?', 'How fast are your reflexes?'),
    howTo: t('Tik zodra het lampje aangaat. Vijf keer, je gemiddelde telt. Te vroeg kost een seconde.', 'Tap as soon as the lamp lights up. Five times, your average counts. Too early costs a second.'),
    unit: '',
  },
  leidingen: {
    name: t('Leidingen', 'Pipes'),
    tagline: t('Draai tot alles aangesloten is', 'Rotate until everything connects'),
    howTo: t('Tik op een stuk buis om het te draaien. Alles moet aan elkaar hangen, zonder open einde.', 'Tap a pipe to rotate it. Everything has to connect, with no open ends.'),
    unit: '',
  },
  zekeringen: {
    name: t('Zekeringkast', 'Fuse box'),
    tagline: t('Zet alle lampen aan', 'Turn all the lights on'),
    howTo: t('Een schakelaar zet zichzelf en zijn buren om. Krijg alle lampen aan.', 'A switch flips itself and its neighbours. Get every light on.'),
    unit: '',
  },
  magazijn: {
    name: t('Magazijn', 'Warehouse'),
    tagline: t('Schuif de kisten op hun plaats', 'Slide the crates into place'),
    howTo: t('Schuif de kisten tot ze van 1 tot 8 op volgorde staan, met het lege vak rechtsonder.', 'Slide the crates until they read 1 to 8, with the empty spot bottom right.'),
    unit: '',
  },
  netwerk: {
    name: t('Vervangweerstand', 'Equivalent resistance'),
    tagline: t('Serie, parallel, en alles ertussen', 'Series, parallel and everything in between'),
    howTo: quick('netwerk', 'Hoe groot is de weerstand tussen A en B? Eerst twee weerstanden, later vier.', "What's the resistance between A and B? Two resistors first, four later."),
    unit: t('juist', 'correct'),
  },
  afgeleiden: {
    name: t('Afgeleiden', 'Derivatives'),
    tagline: t('Kettingregel zonder nadenken', 'Chain rule without thinking'),
    howTo: quick('afgeleiden', 'Kies de afgeleide. Eerst de standaardfuncties, dan de kettingregel, later de productregel.', 'Pick the derivative. Standard functions first, then the chain rule, later the product rule.'),
    unit: t('juist', 'correct'),
  },
  matrix: {
    name: t('Determinant', 'Determinant'),
    tagline: t('Lineaire algebra uit je hoofd', 'Linear algebra in your head'),
    howTo: quick('matrix', 'Wat is de determinant? Twee op twee, later drie op drie met nullen.', "What's the determinant? Two by two, later three by three with zeros."),
    unit: t('juist', 'correct'),
  },
  complex: {
    name: t('Complexe getallen', 'Complex numbers'),
    tagline: t('i² = −1, en verder', 'i² = −1, and onwards'),
    howTo: quick('complex', 'Optellen, vermenigvuldigen, modulus, machten van i en het argument.', 'Add, multiply, modulus, powers of i and the argument.'),
    unit: t('juist', 'correct'),
  },
  reeksen: {
    name: t('Wat komt erna?', 'What comes next?'),
    tagline: t('Vind het patroon in de rij', 'Find the pattern'),
    howTo: quick('reeksen', 'Vijf getallen: wat is het zesde? Hoe verder, hoe sluwer het patroon.', 'Five numbers: what is the sixth? The further you get, the sneakier the pattern.'),
    unit: t('juist', 'correct'),
  },
  reacties: {
    name: t('Reacties', 'Reactions'),
    tagline: t('Maak de vergelijking kloppend', 'Balance the equation'),
    howTo: quick('reacties', 'Welke kleinste gehele coëfficiënten maken de reactie kloppend? Tel de atomen.', 'Which smallest whole coefficients balance the reaction? Count the atoms.'),
    unit: t('juist', 'correct'),
  },
  katrol: {
    name: t('Takel', 'Pulleys'),
    tagline: t('Tel de touwen', 'Count the ropes'),
    howTo: quick('katrol', 'Hoeveel kracht heb je nodig om de last te heffen, en hoeveel touw trek je in? Tel de touwen die de onderste blok dragen.', 'How much force lifts the load, and how much rope do you pull? Count the ropes holding the lower block.'),
    unit: t('juist', 'correct'),
  },
  draaien: {
    name: t('Draaien', 'Rotations'),
    tagline: t('Ruimtelijk inzicht, zoals in de ijkingstoets', 'Spatial reasoning, like the entrance test'),
    howTo: quick('draaien', 'Welke van de vier is dezelfde vorm, enkel gedraaid? Een spiegelbeeld telt niet.', 'Which of the four is the same shape, only rotated? A mirror image does not count.'),
    unit: t('juist', 'correct'),
  },
  geheugen: {
    name: t('Geheugenchip', 'Memory chip'),
    tagline: t('Onthoud welke cellen oplichtten', 'Remember which cells lit up'),
    howTo: t('Een paar cellen lichten even op. Tik ze daarna allemaal aan. Elke ronde één meer, tot je chip vol is of je drie fouten maakt. Stop je vroeger, dan telt je score ook.', 'A few cells light up for a moment. Then tap them all. One more each round, until your chip is full or you make three mistakes. If you stop earlier, your score counts too.'),
    unit: t('rondes', 'rounds'),
  },
  blijde: {
    name: t('Blijde', 'Trebuchet'),
    tagline: t('Mik op de toren', 'Aim for the tower'),
    howTo: t('Kies de hoek, houd ingedrukt om op te spannen en laat los om te werpen. Tien worpen; midden in de roos is drie punten, de rand één.', 'Pick the angle, hold to wind up and let go to throw. Ten shots; dead centre is three points, the edge one.'),
    unit: t('punten', 'points'),
  },
  binairo: {
    name: t('Binaire puzzel', 'Binary puzzle'),
    tagline: t('Nullen en enen, eerlijk verdeeld', 'Ones and zeros, shared fairly'),
    howTo: t('Vul het rooster met 0 en 1. Per rij en kolom even veel van elk, nooit drie dezelfde naast elkaar, en geen twee rijen of kolommen gelijk. Tik om te wisselen.', 'Fill the grid with 0 and 1. Equal numbers of each per row and column, never three the same in a row, and no two rows or columns alike. Tap to switch.'),
    unit: '',
  },
  laser: {
    name: t('Laser', 'Laser'),
    tagline: t('Stuur de straal langs de spiegels', 'Steer the beam with mirrors'),
    howTo: t('Tik op een spiegel om hem te draaien. Laat de straal langs alle kristallen in de ontvanger eindigen.', 'Tap a mirror to turn it. Send the beam past every crystal and into the receiver.'),
    unit: '',
  },
  robot: {
    name: t('Robot', 'Robot'),
    tagline: t('Hij stopt pas aan een muur', 'It only stops at a wall'),
    howTo: t('Veeg of tik een pijl: de robot rijdt tot hij ergens tegen botst. Breng hem naar zijn laadpaal, drie keer na elkaar.', 'Swipe or tap an arrow: the robot drives until it hits something. Get it to its charger, three times in a row.'),
    unit: '',
  },
  si: {
    name: t('SI-eenheden', 'SI units'),
    tagline: t('Welke eenheid hoort bij welke grootheid?', 'Which unit goes with which quantity?'),
    howTo: t('Draai twee kaartjes om. Zoek bij elke eenheid haar grootheid: Pa bij druk, J bij energie. Zo snel mogelijk alle paren.', 'Turn over two cards. Match each unit to its quantity: Pa to pressure, J to energy. All pairs, as fast as you can.'),
    unit: '',
  },
  stopwatch: {
    name: t('Stopwatch', 'Stopwatch'),
    tagline: t('Tel de seconden zonder te kijken', 'Count the seconds without looking'),
    howTo: t('Start de klok en stop ze op de gevraagde tijd. Na een seconde verdwijnen de cijfers. Drie keer; wat je ernaast zit, telt op.', "Start the clock and stop it at the time asked. After one second the digits disappear. Three times; how far off you are adds up."),
    unit: '',
  },
  robotica: {
    name: t('Robotdokter', 'Robot doctor'),
    tagline: t('Regeltechniek en sensoren, in actie', 'Control and sensors, in action'),
    howTo: t(
      'Acht rondes. In drie doet een robot iets mis, zoals een arm die blijft zwaaien of een drone die wegdrijft: kies welke ingreep het oplost en kijk of hij het daarna wel doet. In twee stel je hem zelf af met schuifjes. In drie ben je zelf de robot: zoek uit waar hij staat, breng met een arm een blok naar de bak, en houd een slinger rechtop. Elke geslaagde ronde is 100 punten, met tot 50 extra voor wie snel of strak werkt.',
      'Eight rounds. In three, a robot misbehaves, like an arm that keeps swinging or a drone that drifts away: pick the fix and watch whether it gets it right. In two, you tune it yourself with sliders. In three, you are the robot: work out where it is, bring a block to the bin with an arm, and keep a pole upright. Each round you pass is 100 points, with up to 50 more for working fast or tight.',
    ),
    unit: t('punten', 'points'),
  },
  douane: {
    name: t('Douanecontrole', 'Customs check'),
    tagline: t('Een container zonder etiket. Wat zit erin?', "A container without a label. What's inside?"),
    howTo: t('De kaart toont wie dit product verkoopt: hoe donkerder, hoe meer. Raad welk van de vier producten het is. Een tip toont de landen, een tweede wie het koopt, maar kost punten.', 'The map shows who sells this product: the darker, the more. Guess which of the four products it is. A hint shows the countries, a second one who buys it, but hints cost points.'),
    unit: t('punten', 'points'),
  },
  puzzelstuk: {
    name: t('Puzzelstuk', 'Missing piece'),
    tagline: t('Een land is uit de kaart gevallen', 'A country fell out of the map'),
    howTo: t('Sleep het land naar de plaats waar het hoort. Er staan geen grenzen op de kaart, dus kijk goed naar de vorm. Hoe dichter, hoe meer punten.', 'Drag the country to where it belongs. The map has no borders, so look closely at the shape. The closer, the more points.'),
    unit: t('punten', 'points'),
  },
  vlaggenverf: {
    name: t('Vlaggenverf', 'Paint the flag'),
    tagline: t('Kleur de vlag in, uit het hoofd', 'Colour in the flag from memory'),
    howTo: t('De lijnen van de vlag staan er al. Kies een pot verf en tik op een vlak. Elk juist vlak telt. Wapenschilden laten we weg, en dat staat er dan bij.', 'The outline of the flag is there. Pick a pot of paint and tap a part. Every correct part counts. We leave out coats of arms, and say so when we do.'),
    unit: t('punten', 'points'),
  },
  rij: {
    name: t('Op een rij', 'In a row'),
    tagline: t('Steek elk land op de juiste plaats', 'Put each country in the right spot'),
    howTo: t('Er ligt al een land. Je krijgt er telkens een bij: tik op de plaats waar het past, van klein naar groot of van arm naar rijk. De rij wordt langer, dus de gaten worden krapper.', 'One country is already there. You get one more each time: tap the spot where it fits, from small to large or from poor to rich. The row gets longer, so the gaps get tighter.'),
    unit: t('juist', 'correct'),
  },
  zever: {
    name: t('Echt of zever', 'Fact or fib'),
    tagline: t('Straffe weetjes over landen. Klopt het?', 'Wild facts about countries. True or not?'),
    howTo: t('Lees de uitspraak en zeg of ze echt is of zever. Hoe sneller, hoe meer punten. Daarna lees je hoe het echt zit.', 'Read the claim and say whether it is a fact or a fib. The faster, the more points. Then you read how it really is.'),
    unit: t('punten', 'points'),
  },
  pintje: {
    name: t('Een pintje, alstublieft', 'One beer, please'),
    tagline: t('Iemand bestelt een pintje. Waar zit je?', 'Someone orders a beer. Where are you?'),
    howTo: t('Je ziet een bestelling in een andere taal. Kies in welk land je op café zit. Hoe sneller, hoe meer punten.', 'You see an order in another language. Pick the country you are in. The faster, the more points.'),
    unit: t('punten', 'points'),
  },
  pixelvlag: {
    name: t('Pixelvlag', 'Pixel flag'),
    tagline: t('Een vlag in negen blokken. Welk land?', 'A flag in nine blocks. Which country?'),
    howTo: t('Typ welk land je denkt te zien. Mis? Dan wordt de vlag scherper, en minder waard. Vijf vlaggen, en de laatste is een lastige.', 'Type the country you think you see. Wrong? Then the flag gets sharper, and worth less. Five flags, and the last one is tricky.'),
    unit: t('punten', 'points'),
  },
  duim: {
    name: t('Duim omhoog', 'Thumbs up'),
    tagline: t('Lift van België naar de andere kant van de wereld', 'Hitchhike from Belgium to the other side of the world'),
    howTo: t('Je staat in België en je moet naar een ver land. Typ telkens een buurland van waar je staat. Eén land op je weg is dicht: daar moet je rond. Hoe minder grenzen je over moet, hoe meer punten.', 'You are in Belgium and have to get to a faraway country. Each time, type a neighbour of where you are. One country on your way is closed: you have to go around it. The fewer borders you cross, the more points.'),
    unit: t('punten', 'points'),
  },
  ver: {
    name: t('Zo ver mogelijk', 'As far as you can'),
    tagline: t('Een land dat past, zo ver mogelijk van Leuven', 'A country that fits, as far from Leuven as possible'),
    howTo: t('Je krijgt een opdracht, zoals "een land zonder zee". Typ een land dat past. Je eerste juiste land telt, met een punt per kilometer tot Leuven.', 'You get a task, such as "a country without a coast". Type a country that fits. Your first correct country counts, with one point per kilometre from Leuven.'),
    unit: 'km',
  },
  lift: {
    name: t('Volle lift', 'Full lift'),
    tagline: t('Prop landen in een lift, maar niet te veel', 'Cram countries into a lift, but not too many'),
    howTo: t('In de lift mogen bijvoorbeeld 100 miljoen mensen. Typ landen; pas als ze binnen zijn, zie je hoeveel mensen er wonen. Zo vol mogelijk is goed, te zwaar is nul punten.', 'The lift holds, say, 100 million people. Type countries; only once they are inside do you see how many people live there. As full as possible is good, too heavy scores zero.'),
    unit: t('punten', 'points'),
  },
  lief: {
    name: t('Land zoekt lief', 'Country seeks love'),
    tagline: t('Het datingprofiel van een land', 'The dating profile of a country'),
    howTo: t('Een land stelt zichzelf voor. Typ welk land het is, of vraag nog een hint. De laatste hint is een foto: de vorm van het land.', 'A country introduces itself. Type which country it is, or ask for another hint. The last hint is a photo: the shape of the country.'),
    unit: t('punten', 'points'),
  },
  boor: {
    name: t('Diepboren', 'Deep drilling'),
    tagline: t('Zeg iets waar niemand anders op komt', 'Say something nobody else thinks of'),
    howTo: t('Je krijgt een vraag, zoals "iets dat je in een koelkast vindt". Wat iedereen zegt, blijft in het gras; iets zeldzaams raakt tot bij de diamant. Blijf typen: je diepste antwoord telt.', 'You get a question, such as "something you find in a fridge". What everyone says stays in the grass; something rare gets down to the diamond. Keep typing: your deepest answer counts.'),
    unit: t('punten', 'points'),
  },
  stadland: {
    name: t('Stad, land, pint', 'City, country, pint'),
    tagline: t('Eén letter, zes vakjes, 75 seconden', 'One letter, six boxes, 75 seconds'),
    howTo: t('Je krijgt een letter. Vul een stad, een land, een dier, een beroep, iets om te eten of te drinken en iets op kot in. Alles vol? Dan krijg je de tijd die over is als bonus.', 'You get a letter. Fill in a city, a country, an animal, a job, something to eat or drink and something in a student room. All six done? Then the time left is your bonus.'),
    unit: t('punten', 'points'),
  },
  top10: {
    name: t('De top 10', 'The top 10'),
    tagline: t('Vul de lijst aan', 'Complete the list'),
    howTo: t('Je krijgt een top 10, zoals "de grootste gemeenten van Vlaanderen". Typ wat er volgens jou in staat. Je hebt anderhalve minuut en drie fouten, twee lijsten lang.', 'You get a top 10, such as "the largest municipalities in Flanders". Type what you think is in it. You have a minute and a half and three mistakes, for two lists.'),
    unit: t('juist', 'correct'),
  },
  kliekjes: {
    name: t('Kliekjes', 'Leftovers'),
    tagline: t('Zestien woorden, vier groepjes', 'Sixteen words, four groups'),
    howTo: t('Duid vier woorden aan die bij elkaar horen. Let op: sommige woorden lijken bij twee groepjes te passen. Vier keer mis en het is gedaan.', 'Select four words that belong together. Watch out: some words seem to fit two groups. Four mistakes and it is over.'),
    unit: t('punten', 'points'),
  },
  kroegen: {
    name: t('Kroegentocht', 'Pub crawl'),
    tagline: t('Langs alle cafés van Leuven, zo kort mogelijk', 'Past every pub in Leuven, as short as possible'),
    howTo: t('Je begint in een café en moet langs alle andere. Tik ze aan in de volgorde die jij slim vindt. Je mag altijd stappen terug. Op het einde zie je de kortste tocht.', 'You start in one pub and have to visit all the others. Tap them in the order you think is smart. You can always undo. At the end you see the shortest route.'),
    unit: t('punten', 'points'),
  },
  delen: {
    name: t('Eerlijk delen', 'Fair share'),
    tagline: t('Snij de pizza in twee gelijke stukken', 'Cut the pizza into two equal pieces'),
    howTo: t('Trek een rechte lijn over de vorm, schuif ze nog wat bij en snij. Hoe eerlijker, hoe meer punten. De laatste twee keer moet één stuk precies een derde zijn.', 'Draw a straight line across the shape, adjust it and cut. The fairer, the more points. The last two times, one piece has to be exactly a third.'),
    unit: t('punten', 'points'),
  },
  wipper: {
    name: t('De buitenwipper', 'The bouncer'),
    tagline: t('Wie mag binnen? Hij zegt niet waarom', "Who gets in? He won't say why"),
    howTo: t('Drie mochten binnen, drie niet. Zoek de geheime regel in wat ze aanhebben, en zeg dan van elke gast of die binnen mag. Juist op rij is meer waard.', 'Three got in, three did not. Find the secret rule in what they are wearing, then say for each guest whether they get in. Several right in a row is worth more.'),
    unit: t('punten', 'points'),
  },
  vinger: {
    name: t('Natte vinger', 'Rough guess'),
    tagline: t('Niemand weet het. Gok een getal', 'Nobody knows. Guess a number'),
    howTo: t('Je krijgt een vraag met een getal als antwoord. Typ je gok. Hoe dichter, hoe meer punten; dubbel is even fout als de helft.', 'You get a question with a number as the answer. Type your guess. The closer, the more points; double is as wrong as half.'),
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

/** Vanaf vijf cijfers met een spatie ertussen (31 420 km); vier cijfers lezen vlot zonder. */
function thousands(value: number): string {
  return value < 10_000 ? String(value) : String(value).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
}

/** Een score zoals je ze leest: "12 juist", "0,245 s", "1:04". */
export function formatScore(info: GameInfo, score: number | null | undefined): string {
  if (score == null) return '-';
  if (info.kind === 'count') return info.unit ? `${thousands(score)} ${info.unit}` : thousands(score);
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
