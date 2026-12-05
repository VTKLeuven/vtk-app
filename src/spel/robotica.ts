import { IS_EN, t } from '../i18n';
import { makeRng } from './random';
import { SCENARIOS, simulate, type FixId, type Run, type ScenarioId } from './roboticaSim';
import { TUNINGS, type GoalId, type TuneResult, type TuningId } from './roboticaTuning';

/**
 * Robotdokter (december 2026): een robot doet iets mis, jij kiest uit vier
 * ingrepen welke het oplost, en de simulatie toont wat jouw keuze doet. De
 * natuurkunde staat in `roboticaSim.ts`; hier staan de woorden en de score.
 *
 * Acht rondes van drie soorten: drie opgaven uit vijftien (kies de ingreep), twee
 * keer zelf afstellen met schuifjes (`roboticaTuning.ts`), en drie doe-rondes waarin
 * je zelf de robot bent: hem terugvinden in een gang (`roboticaLocalize.ts`), met
 * een arm een blok verplaatsen (`roboticaReach.ts`) en een slinger rechthouden
 * (`roboticaBalance.ts`). De eerste ronde is altijd een opgave; daarna wisselen de
 * soorten, nooit twee keer dezelfde na elkaar. Het zaadje kiest welke en in welke
 * volgorde. Elke geslaagde ronde is 100 punten, plus tot 50 voor snelheid of kwaliteit.
 */

export const ROUNDS = 8;
const QUIZ_COUNT = 3;
const TUNE_COUNT = 2;
export const PLAY_KINDS = ['localize', 'reach', 'balance'] as const;
export type PlayKind = (typeof PLAY_KINDS)[number];
const POINTS = 100;
const BONUS = 50;
/** Tot zo lang na het begin van een opgave krijg je de volle bonus. */
const BONUS_FULL_MS = 6_000;
/** Vanaf hier is er geen bonus meer. */
const BONUS_ZERO_MS = 26_000;

export type QuizRound = {
  kind: 'quiz';
  scenario: ScenarioId;
  options: FixId[];
  /** De plaats van de oplossing in `options`. */
  answer: number;
};

export type TuneRound = { kind: 'tune'; tuning: TuningId };

/** Een doe-ronde; het getal kiest de gang, de opgave voor de arm of de duwtjes. */
export type PlayRound = { kind: PlayKind; seed: number };

export type RoboRound = QuizRound | TuneRound | PlayRound;

export function makeRounds(seed: number): RoboRound[] {
  const rng = makeRng(seed);
  const quiz = rng
    .shuffle(SCENARIOS)
    .slice(0, QUIZ_COUNT)
    .map((scenario): QuizRound => {
      const options = rng.shuffle([scenario.fix, ...scenario.wrong]);
      return { kind: 'quiz', scenario: scenario.id, options, answer: options.indexOf(scenario.fix) };
    });
  const tunes = rng
    .shuffle(TUNINGS)
    .slice(0, TUNE_COUNT)
    .map((tuning): TuneRound => ({ kind: 'tune', tuning: tuning.id }));
  const plays = PLAY_KINDS.map((kind): PlayRound => ({ kind, seed: rng.int(1, 999_999) }));
  // Een opgave vooraan, de rest door elkaar tot er geen twee van hetzelfde soort
  // naast elkaar staan. Afstellen telt als één soort, elke doe-ronde als een eigen.
  const [first, ...rest] = quiz;
  for (;;) {
    const order = [first, ...rng.shuffle([...rest, ...tunes, ...plays])];
    if (order.every((round, index) => index === 0 || round.kind !== order[index - 1].kind)) return order;
  }
}

/** Wat een afstelling opbrengt: niets als je opgaf, anders 100 en tot 50 voor de kwaliteit. */
export function tunePoints(result: TuneResult, gaveUp: boolean): number {
  if (gaveUp || !result.pass) return 0;
  return POINTS + Math.round(BONUS * result.quality);
}

/** Een stand van een schuifje: hoogstens drie cijfers na de komma, met een komma in het Nederlands. */
export function formatValue(value: number, digits: number): string {
  const text = String(Number(value.toFixed(digits)));
  return IS_EN ? text : text.replace('.', ',');
}

/** Wat een opgave opbrengt: niets als het fout is, anders 100 en de snelheidsbonus. */
export function pointsFor(correct: boolean, ms: number): number {
  if (!correct) return 0;
  const late = Math.min(1, Math.max(0, (ms - BONUS_FULL_MS) / (BONUS_ZERO_MS - BONUS_FULL_MS)));
  return POINTS + Math.round(BONUS * (1 - late));
}

const runs = new Map<string, Run>();

/** De simulatie, één keer berekend: de fout loopt in een lus, en terugkijken mag. */
export function runFor(scenario: ScenarioId, fix: FixId | null): Run {
  const key = `${scenario}:${fix ?? ''}`;
  let run = runs.get(key);
  if (!run) {
    run = simulate(scenario, fix);
    runs.set(key, run);
  }
  return run;
}

export const FIX_NAMES: Record<FixId, string> = {
  pid: t('PID-regelaar', 'PID controller'),
  d: t('D-actie', 'Derivative action'),
  i: t('I-actie', 'Integral action'),
  antiwindup: 'Anti-windup',
  kalman: t('Kalmanfilter', 'Kalman filter'),
  imu: 'IMU',
  vo: t('Visuele odometrie', 'Visual odometry'),
  encoder: 'Encoder',
  current: t('Stroommeting', 'Current sensing'),
  poles: t('Poolplaatsing', 'Pole placement'),
  kp: t('Hogere Kp', 'Higher Kp'),
  ki: t('Hogere Ki', 'Higher Ki'),
  resolution: t('Fijnere encoder', 'Finer encoder'),
  faster: t('Snellere motoren', 'Faster motors'),
  profile: t('Bewegingsprofiel', 'Motion profile'),
  filter: t('Laagdoorlaatfilter', 'Low-pass filter'),
  rate: t('Snellere regellus', 'Faster control loop'),
  feedforward: 'Feedforward',
  kd: t('Hogere Kd', 'Higher Kd'),
};

type ScenarioText = {
  robot: string;
  symptom: string;
  /** Wat de oscilloscoop toont. */
  scope: { actual: string; estimate?: string; target?: string; limit?: string };
  /** Per keuze: waarom het werkt, of waarom niet. */
  why: Partial<Record<FixId, string>>;
};

export const SCENARIO_TEXT: Record<ScenarioId, ScenarioText> = {
  zwaai: {
    robot: t('Robotarm', 'Robot arm'),
    symptom: t('De arm schiet voorbij zijn doel en blijft heen en weer zwaaien.', 'The arm overshoots its target and keeps swinging back and forth.'),
    scope: { actual: t('hoek', 'angle'), target: t('doel', 'target'), estimate: t('volgens het filter', 'per filter') },
    why: {
      d: t('De D-actie remt af naargelang de snelheid: dat is de demping die ontbrak.', 'Derivative action brakes according to speed: that is the damping that was missing.'),
      kp: t('Een hogere Kp maakt hem sneller, maar zonder demping zwaait hij nog harder.', 'A higher Kp makes it faster, but without damping it swings even harder.'),
      i: t('Een I-actie duwt nog extra na: nog meer doorschieten, tot tegen de aanslag.', 'Integral action pushes even more: more overshoot, right into the end stop.'),
      kalman: t(
        'De meting was al zuiver. Het filter loopt er nu achteraan, en een regelaar die te laat kijkt, zwaait nog harder. Hij mist demping.',
        'The measurement was already clean. The filter now lags behind it, and a controller that looks too late swings even harder. It lacks damping.',
      ),
    },
  },
  doorzakken: {
    robot: t('Robotarm met last', 'Robot arm with a load'),
    symptom: t('Met een gewicht in de grijper blijft de arm onder zijn doel hangen.', 'With a weight in the gripper, the arm stays below its target.'),
    scope: { actual: t('hoek', 'angle'), target: t('doel', 'target') },
    why: {
      i: t('De I-actie telt de resterende fout op en duwt tot ze weg is: geen blijvende fout meer.', 'Integral action adds up the remaining error and pushes until it is gone: no steady-state error.'),
      kp: t('Een hogere Kp verkleint de fout, maar ze verdwijnt nooit: een P-regelaar heeft een fout nodig om te duwen.', 'A higher Kp shrinks the error, but it never disappears: a P controller needs an error to push.'),
      d: t('De D-actie reageert enkel op beweging. Hangt de arm stil, dan doet ze niets.', 'Derivative action only reacts to motion. When the arm hangs still, it does nothing.'),
      antiwindup: t('Anti-windup beschermt een integrator, maar deze regelaar heeft er nog geen.', 'Anti-windup protects an integrator, but this controller does not have one yet.'),
    },
  },
  windup: {
    robot: t('Robotarm, grote sprong', 'Robot arm, big move'),
    symptom: t('Na een grote beweging schiet de arm ver voorbij zijn doel. De motor stond al die tijd vol open.', 'After a big move the arm shoots far past its target. The motor was at full power the whole time.'),
    scope: { actual: t('hoek', 'angle'), target: t('doel', 'target'), estimate: t('volgens het filter', 'per filter') },
    why: {
      antiwindup: t('Zolang de motor vol staat, stopt de integrator met optellen. Er bouwt zich geen fout op die achteraf moet afbouwen.', 'While the motor is saturated, the integrator stops adding up. No error builds up that has to unwind later.'),
      ki: t('Een hogere Ki telt nog sneller op terwijl de motor niets extra kan: nog verder voorbij.', 'A higher Ki adds up even faster while the motor cannot do more: it overshoots even further.'),
      kalman: t(
        'De meting klopte al; het filter maakt haar enkel trager, dus hij schiet nog verder door. Het probleem is de integrator die blijft optellen.',
        'The measurement was already right; the filter only makes it slower, so it overshoots even further. The problem is the integrator that keeps adding up.',
      ),
      resolution: t('Een fijnere encoder meet nauwkeuriger, maar de integrator loopt nog altijd vol.', 'A finer encoder measures more precisely, but the integrator still winds up.'),
    },
  },
  drone: {
    robot: t('Drone', 'Drone'),
    symptom: t('De drone denkt dat hij recht hangt, maar kantelt langzaam en drijft weg.', 'The drone thinks it is level, but slowly tilts and drifts away.'),
    scope: { actual: t('echte hoek', 'real angle'), estimate: t('geschat', 'estimated') },
    why: {
      kalman: t('Het Kalmanfilter combineert de gyroscoop met de versnellingsmeter, die de zwaartekracht ziet, en schat zo ook de afwijking van de gyroscoop.', 'The Kalman filter combines the gyroscope with the accelerometer, which sees gravity, and so also estimates the gyro bias.'),
      kp: t('De regelaar houdt de geschatte hoek al op nul. Het is die schatting zelf die wegloopt.', 'The controller already holds the estimated angle at zero. It is the estimate itself that drifts.'),
      antiwindup: t('Er loopt geen integrator vol. De hoek die de drone meet, klopt niet.', 'No integrator is winding up. The angle the drone measures is wrong.'),
      encoder: t('Een encoder meet hoe ver een motor draait, niet hoe scheef de drone hangt.', 'An encoder measures how far a motor turns, not how tilted the drone is.'),
    },
  },
  rechtdoor: {
    robot: t('Rover in een gang', 'Rover in a corridor'),
    symptom: t('De rover moet rechtdoor, maar draait langzaam af tot tegen de muur. Volgens zijn encoders rijdt hij recht.', 'The rover should drive straight, but slowly veers into the wall. According to its encoders it drives straight.'),
    scope: { actual: t('zijwaarts', 'sideways'), estimate: t('volgens de encoders', 'per encoders') },
    why: {
      imu: t('Het linkerwiel is net iets groter. De gyroscoop in een IMU meet het draaien zelf, dus de regelaar ziet het en stuurt bij.', 'The left wheel is slightly bigger. The gyroscope in an IMU measures the turning itself, so the controller sees it and corrects.'),
      resolution: t('Een fijnere encoder telt nauwkeuriger, maar rekent nog altijd met de verkeerde straal.', 'A finer encoder counts more precisely, but still uses the wrong radius.'),
      kalman: t('Een filter kan niet meten wat geen sensor ziet: beide encoders zeggen "rechtdoor".', 'A filter cannot measure what no sensor sees: both encoders say "straight".'),
      current: t('Stroommeting zegt hoe hard de motoren werken, niet waar de rover naartoe rijdt.', 'Current sensing tells how hard the motors work, not where the rover is heading.'),
    },
  },
  slip: {
    robot: t('Rover naar de laadpaal', 'Rover to its charger'),
    symptom: t('In de plas slaan de wielen door. De rover stopt te vroeg en denkt dat hij aan de laadpaal staat.', 'In the puddle the wheels spin. The rover stops too early and thinks it has reached its charger.'),
    scope: { actual: t('afstand', 'distance'), estimate: t('volgens de robot', 'per robot'), target: t('laadpaal', 'charger') },
    why: {
      vo: t('Visuele odometrie volgt de vloer met een camera en ziet dus hoe ver de rover echt rijdt, ook als de wielen doorslaan.', 'Visual odometry follows the floor with a camera, so it sees how far the rover really goes, even when the wheels spin.'),
      imu: t(
        'Een IMU meet draaien goed, maar afstand enkel door de versnelling twee keer te integreren. Een kleine fout groeit kwadratisch: nu rijdt hij voorbij de laadpaal.',
        'An IMU measures rotation well, but distance only by integrating acceleration twice. A small error grows quadratically: now it drives past the charger.',
      ),
      resolution: t('Hoe fijn je ook telt: een doorslaand wiel draait wel, maar de rover rijdt niet.', 'However finely you count: a spinning wheel turns, but the rover does not move.'),
      faster: t('Snellere motoren laten de wielen nog harder doorslaan. Hij stopt nog verder van de laadpaal.', 'Faster motors make the wheels spin even more. It stops even further from the charger.'),
    },
  },
  stappen: {
    robot: t('Portaalrobot', 'Gantry robot'),
    symptom: t('Bij elk vertrek mist de stappenmotor een paar stappen. De blokken vallen telkens verder naast hun vak.', 'At every start the stepper motor misses a few steps. The blocks land further and further from their slots.'),
    scope: { actual: t('positie', 'position'), target: t('bevolen', 'commanded') },
    why: {
      encoder: t('Met een encoder weet de robot waar hij echt staat. Zo sluit de lus: hij ziet het verschil en haalt het in voor hij lost.', 'With an encoder the robot knows where it really is. That closes the loop: it sees the difference and catches up before dropping.'),
      kalman: t('Geen enkele sensor meet de echte positie. Een filter op niets blijft niets.', 'No sensor measures the real position. A filter on nothing stays nothing.'),
      d: t('Een stappenmotor zonder sensor heeft geen terugkoppeling: er is geen fout om een D-actie op te zetten.', 'A stepper without a sensor has no feedback: there is no error to put derivative action on.'),
      antiwindup: t('Er is geen integrator. De motor weet gewoon niet dat hij stappen mist.', 'There is no integrator. The motor simply does not know it misses steps.'),
    },
  },
  ei: {
    robot: t('Grijper', 'Gripper'),
    symptom: t('De grijper moet een ei oppakken, maar knijpt tot zijn vingers dicht zijn.', 'The gripper has to pick up an egg, but squeezes until its fingers are closed.'),
    scope: { actual: t('kracht', 'force'), limit: t('breekt', 'breaks') },
    why: {
      current: t('De motorstroom is evenredig met de kracht. Stoppen bij een stroomgrens houdt het ei heel.', 'Motor current is proportional to force. Stopping at a current limit keeps the egg whole.'),
      encoder: t('De encoder weet waar de vingers staan, maar niet hoe hard ze duwen. Elk ei is anders.', 'The encoder knows where the fingers are, but not how hard they push. Every egg is different.'),
      kp: t('Een hogere Kp knijpt nog harder naar dezelfde positie.', 'A higher Kp squeezes even harder toward the same position.'),
      d: t('De D-actie sluit trager, maar het doel blijft dicht. Het ei breekt toch.', 'Derivative action closes more slowly, but the target is still closed. The egg breaks anyway.'),
    },
  },
  balans: {
    robot: t('Balansrobot', 'Balancing robot'),
    symptom: t('De robot op twee wielen valt telkens om. Eén pool van de regelkring ligt rechts in het s-vlak.', 'The two-wheeled robot keeps falling over. One pole of the loop lies in the right half of the s-plane.'),
    scope: { actual: t('hoek', 'angle'), target: t('recht', 'upright'), estimate: t('volgens het filter', 'per filter') },
    why: {
      poles: t('Met poolplaatsing kies je de terugkoppeling op hoek en hoeksnelheid zo dat beide polen links liggen, met genoeg demping.', 'With pole placement you choose the feedback on angle and angular rate so both poles lie on the left, with enough damping.'),
      kp: t('Een hogere Kp zet de polen op de imaginaire as: hij valt niet meer om, maar blijft wiebelen.', 'A higher Kp puts the poles on the imaginary axis: it no longer falls, but keeps wobbling.'),
      kalman: t(
        'Een filter verschuift geen polen; het voegt enkel wat vertraging toe, en hij valt nog iets sneller. Instabiel blijft instabiel.',
        'A filter does not move any poles; it only adds some delay, and it falls slightly sooner. Unstable stays unstable.',
      ),
      antiwindup: t('Er loopt niets vol. De regelkring zelf is instabiel.', 'Nothing is winding up. The loop itself is unstable.'),
    },
  },
  lijn: {
    robot: t('Lijnvolger', 'Line follower'),
    symptom: t('De lijnvolger stuurt telkens volledig links of rechts en zigzagt over de lijn.', 'The line follower always steers fully left or right and zigzags across the line.'),
    scope: { actual: t('afwijking', 'error'), target: t('lijn', 'line') },
    why: {
      pid: t('Een PID-regelaar stuurt in verhouding tot de fout en remt af als die snel verandert: een vloeiende bocht.', 'A PID controller steers in proportion to the error and brakes when it changes fast: a smooth curve.'),
      faster: t('Sneller rijden met aan-uitsturing geeft grotere zigzags; in de bochten verliest hij de lijn.', 'Driving faster with on-off steering gives bigger zigzags; in the curves it loses the line.'),
      imu: t('De sensor ziet de lijn prima. Het probleem is hoe de robot erop reageert.', 'The sensor sees the line fine. The problem is how the robot reacts to it.'),
      encoder: t('Weten hoe ver de wielen draaien, verandert niets aan het alles-of-niets sturen.', 'Knowing how far the wheels turn does not change the all-or-nothing steering.'),
    },
  },
  glas: {
    robot: t('Ober-robot', 'Waiter robot'),
    symptom: t(
      'De ober rijdt met een glas water naar de tafel, maar trekt zo hard op dat het water over de rand klotst.',
      'The waiter drives a glass of water to the table, but accelerates so hard that the water sloshes over the rim.',
    ),
    scope: { actual: t('klotsen', 'slosh'), target: t('vlak', 'level'), limit: t('morst', 'spills') },
    why: {
      profile: t(
        'Een bewegingsprofiel geeft de regelaar een doel dat zacht optrekt en zacht afremt. Geen schok, dus het water blijft in het glas.',
        'A motion profile gives the controller a target that speeds up and slows down gently. No jolt, so the water stays in the glass.',
      ),
      kd: t(
        'Een hogere Kd remt beter af aan het einde, maar bij het vertrek springt het doel nog altijd twee meter: de motor staat meteen vol.',
        'A higher Kd brakes better at the end, but at the start the target still jumps two metres: the motor goes to full power at once.',
      ),
      kalman: t(
        'De robot wist al perfect waar hij was. Met het filter ziet hij dat te laat en rijdt hij de tafel voorbij. Het probleem is hoe hard hij optrekt, niet wat hij meet.',
        'The robot already knew exactly where it was. With the filter it sees that too late and drives past the table. The problem is how hard it accelerates, not what it measures.',
      ),
      antiwindup: t('Er is geen integrator om te beschermen. De schok komt van het doel dat in één keer verspringt.', 'There is no integrator to protect. The jolt comes from the target jumping all at once.'),
    },
  },
  ruis: {
    robot: t('Robotarm met potentiometer', 'Robot arm with a potentiometer'),
    symptom: t(
      'De arm staat op zijn plaats, maar de motor zoemt en wordt warm. De hoek komt van een potentiometer die ruist.',
      'The arm holds its position, but the motor buzzes and gets hot. The angle comes from a noisy potentiometer.',
    ),
    scope: { actual: t('motorsignaal', 'motor signal') },
    why: {
      filter: t(
        'De D-actie leidt de meting af en vergroot zo elke ruis. Een laagdoorlaatfilter op die afgeleide houdt de demping en laat de ruis weg.',
        'The D term differentiates the measurement and so amplifies every bit of noise. A low-pass filter on that derivative keeps the damping and drops the noise.',
      ),
      kd: t('Een hogere Kd vergroot net de ruis die de motor laat zoemen: nog warmer.', 'A higher Kd amplifies exactly the noise that makes the motor buzz: even hotter.'),
      i: t(
        'Een I-actie middelt de fout over de tijd, maar de D-actie stuurt de ruis nog altijd rechtstreeks naar de motor. En nu schiet hij ook voorbij.',
        'Integral action averages the error over time, but the D term still sends the noise straight to the motor. And now it overshoots too.',
      ),
      antiwindup: t('Er loopt niets vol. De ruis komt via de D-actie in het motorsignaal.', 'Nothing winds up. The noise reaches the motor signal through the D term.'),
    },
  },
  balk: {
    robot: t('Bal op een balk', 'Ball on a beam'),
    symptom: t(
      'De balk moet de bal in het midden houden, maar de regelaar rekent maar drie keer per seconde. De bal rolt steeds verder heen en weer.',
      'The beam should keep the ball in the middle, but the controller only computes three times a second. The ball rolls further and further back and forth.',
    ),
    scope: { actual: t('positie', 'position'), target: t('midden', 'middle'), limit: t('einde', 'end') },
    why: {
      rate: t(
        'Op 50 Hz ziet de regelaar de bal bijna meteen bewegen en stuurt hij op tijd bij. Op 3 Hz reageert hij telkens op een bal die al ergens anders is.',
        'At 50 Hz the controller sees the ball move almost at once and corrects in time. At 3 Hz it keeps reacting to a ball that is already somewhere else.',
      ),
      kp: t('Een hogere Kp stuurt harder op een meting die te laat komt: hij gooit de bal van de balk.', 'A higher Kp pushes harder on a measurement that comes too late: it throws the ball off the beam.'),
      i: t('Een I-actie voegt nog meer vertraging toe aan een lus die al te traag is.', 'Integral action adds even more lag to a loop that is already too slow.'),
      encoder: t(
        'De positie van de bal wordt goed gemeten, maar te zelden. Een andere sensor op dezelfde trage klok verandert niets.',
        'The ball position is measured well, but too rarely. Another sensor on the same slow clock changes nothing.',
      ),
    },
  },
  band: {
    robot: t('Grijper boven een band', 'Gripper over a conveyor'),
    symptom: t(
      'De grijper volgt de doos op de band, maar hangt er telkens een stukje achter. Hij grijpt naast de doos.',
      'The gripper follows the box on the conveyor, but always lags a little behind. It grabs next to the box.',
    ),
    scope: { actual: t('grijper', 'gripper'), target: t('doos', 'box'), estimate: t('volgens het filter', 'per filter') },
    why: {
      feedforward: t(
        'Met feedforward rijdt de grijper al even snel als de band; de regelaar moet enkel nog het kleine verschil wegwerken. Geen achterstand meer.',
        'With feedforward the gripper already moves as fast as the belt; the controller only has to remove the small difference. No more lag.',
      ),
      kp: t(
        'Een hogere Kp maakt de achterstand kleiner maar nooit nul: een P-regelaar heeft een fout nodig om te bewegen. Hij komt nog net te kort.',
        'A higher Kp shrinks the lag but never to zero: a P controller needs an error to move. It still falls just short.',
      ),
      d: t('Een D-actie dempt, maar remt ook af: de achterstand blijft even groot.', 'Derivative action damps, but it also slows down: the lag stays just as big.'),
      kalman: t(
        'De positie van de doos was al goed bekend. Een filter dat denkt dat de doos stilstaat, loopt er nog verder achter. Het probleem is dat de regelaar de snelheid van de band niet gebruikt.',
        'The box position was already well known. A filter that thinks the box stands still lags even further behind. The problem is that the controller does not use the belt speed.',
      ),
    },
  },
  slider: {
    robot: t('Camera op een rail', 'Camera slider'),
    symptom: t(
      "Voor een timelapse moet de camera heel traag en gelijkmatig schuiven, maar hij schokt: de foto's springen.",
      'For a timelapse the camera has to slide very slowly and evenly, but it jerks: the photos jump.',
    ),
    scope: { actual: t('snelheid', 'speed'), target: t('gevraagd', 'requested') },
    why: {
      resolution: t(
        'Met een tik per centimeter ziet de regelaar meestal nul snelheid en dan plots een sprong. Met een fijnere encoder ziet hij de echte snelheid en schuift de camera vloeiend.',
        'With one tick per centimetre the controller mostly sees zero speed and then a sudden jump. With a finer encoder it sees the real speed and the camera slides smoothly.',
      ),
      kp: t('Een hogere Kp reageert nog harder op die sprongen in de meting: het schokken wordt erger.', 'A higher Kp reacts even harder to those jumps in the measurement: the jerking gets worse.'),
      d: t('Een D-actie op een meting die in sprongen komt, geeft pieken: de camera schiet alle kanten op.', 'Derivative action on a measurement that comes in jumps gives spikes: the camera jerks all over the place.'),
      antiwindup: t('De motor staat nooit vol, dus anti-windup doet niets. De meting is te grof.', 'The motor never saturates, so anti-windup does nothing. The measurement is too coarse.'),
    },
  },
};

type TuneText = {
  title: string;
  task: string;
  /** Per schuifje een naam, en een eenheid als die er is. */
  sliders: Record<string, { label: string; unit?: string }>;
  goals: Partial<Record<GoalId, string>>;
  scope: { actual: string; target?: string; limit?: string };
  /** Wat je eruit leert, na afloop. */
  note: string;
};

const UPRIGHT = t('Blijft rechtop', 'Stays upright');
const RAIL = t('Blijft op de rail', 'Stays on the rail');
const CENTER = t('Staat stil in het midden', 'Comes to rest in the middle');

export const TUNE_TEXT: Record<TuningId, TuneText> = {
  pid: {
    title: t('Stel de PID van de arm af', 'Tune the arm PID'),
    task: t(
      'De arm met 5 kg moet naar het doel: snel, zonder ver door te schieten en zonder blijvende fout.',
      'The arm with 5 kg has to reach the target: fast, without overshooting far and without steady-state error.',
    ),
    sliders: { Kp: { label: 'Kp' }, Ki: { label: 'Ki' }, Kd: { label: 'Kd' } },
    goals: {
      steady: t('Geen blijvende fout', 'No steady-state error'),
      overshoot: t('Doorschot onder 10%', 'Overshoot under 10%'),
      fast: t('Op het doel binnen 1,5 s', 'On target within 1.5 s'),
    },
    scope: { actual: t('hoek', 'angle'), target: t('doel', 'target'), limit: t('max', 'max') },
    note: t(
      'Kp duwt naar het doel, Ki haalt de laatste fout weg die het gewicht veroorzaakt, en Kd dempt het doorschieten.',
      'Kp pushes toward the target, Ki removes the last error caused by the weight, and Kd damps the overshoot.',
    ),
  },
  lijn: {
    title: t('Stel de lijnvolger af', 'Tune the line follower'),
    task: t(
      'Hij vertrekt naast de lijn. Vind ze snel, schiet er niet door en haal de finish. Sneller is meer punten.',
      'It starts next to the line. Find it fast, do not shoot through it and reach the finish. Faster means more points.',
    ),
    sliders: { Kp: { label: 'Kp' }, Kd: { label: 'Kd' }, v: { label: t('Snelheid', 'Speed'), unit: 'm/s' } },
    goals: {
      catch: t('Na 80 cm op de lijn', 'On the line after 80 cm'),
      cross: t('Schiet niet door', 'No overshoot'),
      finish: t('Haalt de finish', 'Reaches the finish'),
    },
    scope: { actual: t('afwijking', 'error'), target: t('lijn', 'line'), limit: t('marge', 'margin') },
    note: t(
      'Kp stuurt naar de lijn, Kd remt het draaien af voor hij erdoor schiet. Hoe sneller hij rijdt, hoe meer hij van allebei nodig heeft.',
      'Kp steers toward the line, Kd slows the turning before it shoots through. The faster it drives, the more of both it needs.',
    ),
  },
  slinger: {
    title: t('Houd de slinger rechtop', 'Keep the pendulum upright'),
    task: t(
      'Na een tik moet de slinger rechtop blijven en de kar terug naar het midden, zonder tegen een buffer te rijden.',
      'After a tap the pendulum has to stay upright and the cart has to return to the middle, without hitting a bumper.',
    ),
    sliders: {
      angleP: { label: t('Hoek P', 'Angle P') },
      angleD: { label: t('Hoek D', 'Angle D') },
      posP: { label: t('Positie P', 'Position P') },
      posD: { label: t('Positie D', 'Position D') },
    },
    goals: { upright: UPRIGHT, rail: RAIL, center: CENTER },
    scope: { actual: t('kar', 'cart'), target: t('midden', 'middle'), limit: t('buffer', 'bumper') },
    note: t(
      'Met enkel de hoek blijft hij recht, maar rijdt de kar weg. De positie-termen trekken hem terug, vreemd genoeg door eerst even de andere kant op te rijden.',
      'With only the angle it stays upright, but the cart drives away. The position terms pull it back, oddly enough by first driving the other way for a moment.',
    ),
  },
  dubbel: {
    title: t('Dubbele slinger met LQR', 'Double pendulum with LQR'),
    task: t(
      'Twee leden op een kar. Je stelt geen gains in maar zegt wat je belangrijk vindt; LQR rekent er de beste regelaar bij.',
      'Two links on a cart. You do not set gains but say what matters to you; LQR computes the best controller for it.',
    ),
    sliders: {
      qAngle: { label: t('Rechtop (Q)', 'Upright (Q)') },
      qPos: { label: t('Midden (Q)', 'Centre (Q)') },
      r: { label: t('Motor (R)', 'Motor (R)') },
    },
    goals: { upright: UPRIGHT, rail: RAIL, center: CENTER, motor: t('Motor niet te vaak vol', 'Motor not maxed out too often') },
    scope: { actual: t('kar', 'cart'), target: t('midden', 'middle'), limit: t('buffer', 'bumper') },
    note: t(
      'Q zegt wat een afwijking kost, R wat motorkracht kost. Vraag je te veel tegelijk, dan staat de motor vol en valt alles om: een goedkopere motor (kleine R) is niet altijd beter.',
      'Q says what a deviation costs, R what motor force costs. Ask for too much at once and the motor saturates and everything falls: a cheaper motor (small R) is not always better.',
    ),
  },
};

type PlayText = {
  /** Kort, in het etiket op het beeld. */
  chip: string;
  title: string;
  task: string;
  /** Na afloop: geslaagd of niet. */
  good: string;
  bad: string;
  /** Wat je eruit leert. */
  note: string;
};

export const PLAY_TEXT: Record<PlayKind, PlayText> = {
  localize: {
    chip: t('Waar is de robot?', 'Where is the robot?'),
    title: t('Waar staat de robot?', 'Where is the robot?'),
    task: t(
      'Hij weet het zelf niet: hij ziet enkel of er naast hem een deur is. Laat hem opschuiven tot hij zeker is, en tik dan aan waar hij staat.',
      'It does not know either: it only sees whether there is a door next to it. Move it until it is sure, then tap where it is.',
    ),
    good: t('Gevonden!', 'Found!'),
    bad: t('Hij stond ergens anders', 'It was somewhere else'),
    note: t(
      'Een Bayesfilter: elke stap schuift het geloof mee, elke meting weegt het. Zo vinden echte robots zichzelf terug, met een laser in plaats van deuren.',
      'A Bayes filter: every step shifts the belief, every measurement weighs it. Real robots find themselves this way, with a laser instead of doors.',
    ),
  },
  reach: {
    chip: t('Breng het blok', 'Bring the block'),
    title: t('Breng het blok naar de bak', 'Bring the block to the bin'),
    task: t(
      'Sleep de grijper: de arm rekent zelf zijn hoeken uit. Elke plaats kan op twee manieren, met de elleboog aan de ene of de andere kant. Past het niet, klap dan om.',
      'Drag the gripper: the arm works out its own angles. Every spot can be reached two ways, with the elbow on one side or the other. If it does not fit, flip.',
    ),
    good: t('In de bak!', 'In the bin!'),
    bad: t('Zo kan het', 'This works'),
    note: t(
      'Inverse kinematica: een arm met twee scharnieren heeft voor elke plaats twee oplossingen. Omklappen gaat enkel door de arm even te strekken, en dat vraagt ruimte.',
      'Inverse kinematics: a two-joint arm has two solutions for every spot. Flipping only works by stretching the arm for a moment, and that needs room.',
    ),
  },
  balance: {
    chip: t('Wees de regelaar', 'Be the controller'),
    title: t('Houd de slinger rechtop', 'Keep the pole upright'),
    task: t(
      'Sleep de kar heen en weer. Er komen windstoten: houd hem twaalf seconden recht, zonder tegen de buffers te rijden. Je krijgt twee pogingen.',
      'Drag the cart back and forth. Gusts are coming: keep it up for twelve seconds without hitting the buffers. You get two tries.',
    ),
    good: t('Rechtop!', 'Upright!'),
    bad: t('Omgevallen', 'It fell'),
    note: t(
      'Je deed wat een PD-regelaar doet: kantelt hij, dan rijd je eronder. De schim is een LQR-regelaar met dezelfde windstoten: hij reageert meteen en rijdt nooit te ver.',
      'You did what a PD controller does: when it tips, you drive under it. The ghost is an LQR controller with the same gusts: it reacts at once and never drives too far.',
    ),
  },
};
