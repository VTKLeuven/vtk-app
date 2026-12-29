import { IS_DARK, IS_NAVY } from './mode';

/**
 * De kleuren en maten van de site, als waarden.
 *
 * `LIGHT` is een letterlijke port van `:root` in `apps/web/app/design/vtk-base.css`
 * in vtk-website-new. **Wijzigt daar een kleur, dan wijzigt ze hier mee**; dit
 * bestand staat daarom in de "Gekopieerd uit"-tabel in AGENTS.md.
 *
 * De site is bewust light mode ("cool paper"), en de app volgt de site. Sinds eind
 * november 2026 is er ook een donker thema (richting D, "OLED zwart"), dat je
 * kiest onder Meer. Dat bestaat enkel in de app: `DARK` heeft dezelfde sleutels,
 * met echt zwart als grond. Welke van de twee geldt, ligt vast bij de start
 * (`IS_DARK` in `./mode`); wisselen herstart de app, omdat elke stijl met
 * `StyleSheet.create` bij het laden zijn kleuren al gekozen heeft.
 *
 * De sleutels onder "Rollen" bestaan enkel in de app. In het licht zijn ze een
 * kleur van de site (zodat er daar niets verandert), in het donker iets anders:
 * - `strong`: navy als tekst, rand of indicator op papier; in het donker bijna-wit.
 * - `onYellow`: tekst en iconen op een geel vlak; altijd navy, want geel blijft geel.
 * - `selected`, `onSelected`, `onSelectedAccent`: wat gekozen of primair is. In
 *   het licht navy met papier of geel erop, in het donker geel met zwart erop.
 * - `band`: een donker vlak dat donker blijft (een navy band, een ronde navy knop
 *   met een geel icoon); in het donker een tint boven zwart.
 * - `wash`: het navy waas achter een pil of een leeg vakje.
 * - `head`, `headTitle`: het gele vlak bovenaan elk scherm en de titel erop. In
 *   het donker valt het vlak weg en draagt de gele titel de kop.
 * - `raised`: wat boven een kaart of een waas uitsteekt (een witte ronde knop in
 *   de kop, het gekozen segment); in het licht wit, in het donker een tint lichter.
 * - `plate`: wit dat wit blijft, achter een QR-code en de logo's van de diensten.
 * - `tabActive`, `onTabActive`: de pil achter de actieve tab in de tabbalk en het
 *   icoon erop. Geel met navy, behalve in het navy thema.
 *
 * Wat **op** de kop staat, kleurt niet met deze rollen maar met `HEAD` hieronder:
 * in het navy thema is de kop donker terwijl het papier eronder licht blijft.
 */
const LIGHT = {
  /** Tekst en donkere vlakken. */
  ink: '#0A0F1F',
  /** De donkere banden, de header en de voettekst. */
  navy: '#0E1A36',
  /** De grond van elke pagina. */
  paper: '#EFF2F8',
  /** Een tint dieper, voor banden en insets. */
  paper2: '#E6ECF5',
  /** Kaarten en panelen. */
  surface: '#FFFFFF',
  line: 'rgba(14, 26, 54, 0.10)',
  line2: 'rgba(14, 26, 54, 0.18)',
  /** Rand rond invoervelden en knoppen met voldoende contrast (WCAG 2.2 AA). */
  controlBorder: 'rgba(14, 26, 54, 0.5)',
  /** Rand rond bedieningselementen op een donkere band. */
  onDarkControlBorder: 'rgba(239, 242, 248, 0.48)',
  /** Het enige accent. Spaarzaam gebruiken. */
  yellow: '#FFD23F',
  yellowDeep: '#EDBD22',
  /** Rand van een drankbon-muntje, donker genoeg om op het gele vlak leesbaar te blijven. */
  coinRim: '#805B00',
  muted: '#5C667F',
  body: '#34405E',
  /** Gedempte tekst op een donkere band. */
  onDarkMuted: '#B7C0DC',
  /** Wit op een donkere band; `paper` en niet puur wit, zoals op de site. */
  onDark: '#EFF2F8',
  /** Fout- en waarschuwingsvlakken, zoals uitschrijven of een ongeldig veld. */
  dangerBg: '#FDECEA',
  dangerInk: '#B42318',
  dangerLine: '#D92D20',
  /**
   * Beschikbaarheid, zoals bij de shiften op de site (`--ok-*`, `--low-*`,
   * `--full-*`): ruim of in orde, bijna op of wachten, en vol. Vol is bewust
   * grijs en niet rood: het is geen fout maar een keuze die wegvalt.
   */
  okBg: '#E2F1E8',
  okInk: '#16663F',
  lowBg: '#FFF2C7',
  lowInk: '#7A4E05',

  // Rollen (enkel in de app; zie hierboven).
  strong: '#0E1A36',
  onYellow: '#0E1A36',
  selected: '#0E1A36',
  onSelected: '#EFF2F8',
  onSelectedAccent: '#FFD23F',
  band: '#0E1A36',
  wash: 'rgba(14, 26, 54, 0.08)',
  head: '#FFD23F',
  headTitle: '#0E1A36',
  raised: '#FFFFFF',
  plate: '#FFFFFF',
  tabActive: '#FFD23F',
  onTabActive: '#0E1A36',
};

/**
 * Het navy thema (eind november 2026): het lichte thema, met de kop in navy en de
 * titel erop in papierwit. Op papier verandert er niets; wat op de kop staat,
 * kleurt met `HEAD`. De actieve tab staat op een navy pil met een geel icoon, in
 * de taal van de kop.
 */
const NAVY: typeof LIGHT = {
  ...LIGHT,
  head: '#0E1A36',
  headTitle: '#EFF2F8',
  tabActive: '#0E1A36',
  onTabActive: '#FFD23F',
};

/** Het donkere thema: richting D ("OLED zwart") uit de ontwerpronde van november 2026. */
const DARK: typeof LIGHT = {
  ink: '#F5F5F7',
  // Wat nog navy heet, is een vlak; tekst in navy heet `strong`.
  navy: '#1C1C1F',
  paper: '#000000',
  paper2: '#1C1C1F',
  surface: '#121214',
  line: 'rgba(255, 255, 255, 0.10)',
  line2: 'rgba(255, 255, 255, 0.16)',
  controlBorder: 'rgba(255, 255, 255, 0.45)',
  onDarkControlBorder: 'rgba(239, 242, 248, 0.48)',
  yellow: '#FFD23F',
  yellowDeep: '#EDBD22',
  coinRim: '#805B00',
  muted: '#9A9AA2',
  body: '#D1D1D6',
  onDarkMuted: '#B7C0DC',
  onDark: '#EFF2F8',
  dangerBg: '#3A1411',
  dangerInk: '#FF9B8F',
  dangerLine: '#F04438',
  okBg: '#0E2A1B',
  okInk: '#6FD39A',
  lowBg: '#33280A',
  lowInk: '#FFD36B',

  strong: '#F5F5F7',
  onYellow: '#0E1A36',
  selected: '#FFD23F',
  onSelected: '#000000',
  onSelectedAccent: '#000000',
  band: '#1C1C1F',
  wash: 'rgba(255, 255, 255, 0.10)',
  head: '#000000',
  headTitle: '#FFD23F',
  raised: '#2C2C31',
  plate: '#FFFFFF',
  tabActive: '#FFD23F',
  onTabActive: '#0E1A36',
};

export const COLORS = IS_DARK ? DARK : IS_NAVY ? NAVY : LIGHT;

/**
 * Alles wat op de kop staat: de gele kop in het licht, de navy kop in het navy
 * thema, de zwarte kop in het donker. Een scherm dat iets in `right` of
 * `children` van een kop zet, of zelf een kop tekent, kleurt het hiermee en niet
 * met `COLORS`: `COLORS.strong` is in het navy thema navy, en navy op navy leest
 * niet.
 *
 * - `bg`, `title`: het vlak en de titel (`COLORS.head`, `COLORS.headTitle`).
 * - `ink`: tekst en iconen op de kop. Geen grijs: navy, wit of geel.
 * - `wash`: het waas achter een pil, een dag of een knop die niet gekozen is.
 * - `line`: een rand op de kop, zoals de stippellijn van een lege dag.
 * - `selected`, `onSelected`, `onSelectedAccent`: wat gekozen is (de pil die open
 *   staat, de dag in de strook) en de tekst erop.
 * - `button`, `onButton`: de ronde knop (`YellowHeadButton`, de terugknop) en het
 *   icoon erop. Navy met geel op de gele kop, geel met navy op de navy kop.
 * - `raised`: de witte ronde knop (`HeadButton`) en een wit vlak op de kop.
 * - `statusBar`: de stijl van de statusbalk boven de kop.
 */
const HEAD_LIGHT = {
  bg: LIGHT.head,
  title: LIGHT.headTitle,
  ink: '#0E1A36',
  wash: 'rgba(14, 26, 54, 0.08)',
  line: 'rgba(14, 26, 54, 0.18)',
  selected: '#0E1A36',
  onSelected: '#EFF2F8',
  onSelectedAccent: '#FFD23F',
  button: '#0E1A36',
  onButton: '#FFD23F',
  raised: '#FFFFFF',
  statusBar: 'dark' as 'light' | 'dark',
};

const HEAD_NAVY: typeof HEAD_LIGHT = {
  bg: NAVY.head,
  title: NAVY.headTitle,
  ink: '#EFF2F8',
  wash: 'rgba(239, 242, 248, 0.12)',
  line: 'rgba(239, 242, 248, 0.28)',
  selected: '#FFD23F',
  onSelected: '#0E1A36',
  onSelectedAccent: '#0E1A36',
  button: '#FFD23F',
  onButton: '#0E1A36',
  raised: '#FFFFFF',
  statusBar: 'light',
};

const HEAD_DARK: typeof HEAD_LIGHT = {
  bg: DARK.head,
  title: DARK.headTitle,
  ink: DARK.strong,
  wash: DARK.wash,
  line: DARK.line2,
  selected: DARK.selected,
  onSelected: DARK.onSelected,
  onSelectedAccent: DARK.onSelectedAccent,
  button: DARK.band,
  onButton: '#FFD23F',
  raised: DARK.raised,
  statusBar: 'light',
};

export const HEAD = IS_DARK ? HEAD_DARK : IS_NAVY ? HEAD_NAVY : HEAD_LIGHT;

/**
 * De kleuren van elk thema naast elkaar, enkel voor de eerste start: daar kleurt
 * het scherm mee met wat je aantikt, nog voor de app herstart. Elk ander scherm
 * gebruikt `COLORS` en `HEAD`.
 */
export const THEME_COLORS = {
  light: { colors: LIGHT, head: HEAD_LIGHT },
  navy: { colors: NAVY, head: HEAD_NAVY },
  dark: { colors: DARK, head: HEAD_DARK },
} as const;

/**
 * De zwevende tabbalk van glas (optie A, eind november 2026; zie
 * `src/components/TabBar.tsx`). Op iOS 26 is het glas echt (`GlassView`); daar
 * gelden enkel `rim` en de pil. Elders is het een bijna dekkend vlak met dezelfde
 * randen, want zonder native blur leest een doorschijnende balk niet over foto's.
 *
 * - `fill`: het vlak zonder native glas.
 * - `rim`: de lichte rand rond de balk.
 * - `shadow`: de schaduw eronder plus het licht op de bovenrand (`boxShadow`).
 * - `lensShadow`: het reliëf en de gloed van de pil achter de actieve tab.
 * - `inactive`: iconen en labels van de tabs die niet open staan.
 */
const TAB_GLASS_LIGHT = {
  fill: 'rgba(255, 255, 255, 0.92)',
  rim: 'rgba(255, 255, 255, 0.75)',
  shadow:
    '0px 14px 34px rgba(14, 26, 54, 0.20), 0px 2px 6px rgba(14, 26, 54, 0.08), inset 0px 1px 0px rgba(255, 255, 255, 0.95), inset 0px -1px 0px rgba(14, 26, 54, 0.06)',
  lensShadow:
    'inset 0px 1px 0px rgba(255, 255, 255, 0.75), inset 0px -2px 4px rgba(128, 91, 0, 0.22), 0px 3px 10px rgba(237, 189, 34, 0.45)',
  inactive: LIGHT.body,
};

const TAB_GLASS_NAVY: typeof TAB_GLASS_LIGHT = {
  ...TAB_GLASS_LIGHT,
  lensShadow:
    'inset 0px 1px 0px rgba(255, 255, 255, 0.18), inset 0px -2px 4px rgba(0, 0, 0, 0.35), 0px 3px 10px rgba(14, 26, 54, 0.35)',
};

const TAB_GLASS_DARK: typeof TAB_GLASS_LIGHT = {
  fill: 'rgba(28, 28, 31, 0.94)',
  rim: 'rgba(255, 255, 255, 0.14)',
  shadow: '0px 14px 34px rgba(0, 0, 0, 0.60), inset 0px 1px 0px rgba(255, 255, 255, 0.18)',
  lensShadow:
    'inset 0px 1px 0px rgba(255, 255, 255, 0.6), inset 0px -2px 4px rgba(128, 91, 0, 0.3), 0px 0px 18px rgba(255, 210, 63, 0.28)',
  inactive: DARK.body,
};

export const TAB_GLASS = IS_DARK ? TAB_GLASS_DARK : IS_NAVY ? TAB_GLASS_NAVY : TAB_GLASS_LIGHT;

/**
 * De kerstversie van Home (24 december 2026, `src/components/Kerst.tsx`). Sneeuw, dennen en
 * lampjes zijn in elk thema dezelfde; wat op de kop staat, volgt de kop.
 *
 * - `paper`, `paperTree`: de lichte figuurtjes en de boompjes van het inpakpapier.
 * - `duneBack`, `dune`: de twee sneeuwduinen onderaan de kop.
 * - `flake`, `flakePaper`: een vlok op de kop en op het papier eronder.
 * - `snow`, `snowShade`: het laagje op een knop of een kaart, en de schaduw eronder.
 * - `ball`, `ballShade`, `string`: een gewone kerstbal en haar draadje. Navy verdwijnt op een
 *   navy of zwarte kop, dus daar zijn ze van goud.
 */
const KERST_BASE = {
  needles: ['#1C6B47', '#2F8A5E', '#58AE7F'],
  bulbs: ['#FFFFFF', '#E8483C', '#4C9BE0'],
  bulbCap: '#0B2E22',
  red: '#D8323F',
  redShade: '#A81E2D',
  thread: '#C8283A',
  gloss: '#FFFFFF',
  flake: '#FFFFFF',
  /** Het lint rond een tegel van de openingsuren: vlak, schaduw en licht. */
  ribbons: [
    ['#C8283A', '#9F1C2C', '#E4505F'],
    ['#1F7A52', '#155A3C', '#4DA87F'],
    ['#24407F', '#172C5C', '#5574BC'],
  ],
  /**
   * De winter van Blokken: de lucht, de dennen, de heuvel (en dus de pagina eronder), en hoe
   * zichtbaar de sneeuw is.
   */
  winter: { sky: '#D3DFF0', trees: '#BCCCE4', ground: '#F7FAFD', flakes: 1 },
};

const KERST_LIGHT = {
  ...KERST_BASE,
  paper: '#FFF6D6',
  paperTree: '#EDB91B',
  duneBack: '#FFE58F',
  dune: '#FFFFFF',
  flakePaper: '#CBD8EB',
  snow: '#FFFFFF',
  snowShade: '#C6D6EC',
  ball: '#1D2C57',
  ballShade: '#0E1A36',
  string: '#0E1A36',
  tag: '#FFFFFF',
};

const KERST_NAVY: typeof KERST_LIGHT = {
  ...KERST_LIGHT,
  paper: '#22315C',
  paperTree: '#1C2A50',
  duneBack: '#2A3C6C',
  ball: '#FFD23F',
  ballShade: '#DDA91C',
  string: '#DDA91C',
};

const KERST_DARK: typeof KERST_LIGHT = {
  ...KERST_NAVY,
  thread: '#E4505F',
  // Het donkerblauwe lint verdwijnt op zwart, dus daar is het lichter.
  ribbons: [KERST_BASE.ribbons[0], KERST_BASE.ribbons[1], ['#3F66B8', '#2A4788', '#7F9FE0']],
  // Op zwart is de heuvel de pagina zelf, tegen een iets lichtere lucht.
  winter: { sky: '#1C1C1F', trees: '#2C2C31', ground: DARK.paper, flakes: 0.6 },
  paper: '#2A2A2F',
  paperTree: '#1F1F23',
  duneBack: '#1C1C1F',
  dune: '#2C2C31',
  flakePaper: '#5A5A63',
  snow: '#E6E8EE',
  snowShade: '#8E95A5',
  tag: '#1C1C1F',
};

export const KERST = IS_DARK ? KERST_DARK : IS_NAVY ? KERST_NAVY : KERST_LIGHT;

/**
 * Een voorbeeld van elk thema in het klein (de kop, een pil erop, het papier),
 * voor de keuze bij de eerste start en onder Meer. Vast per thema en niet uit
 * `COLORS`, want je ziet ze naast elkaar, ook de thema's die nu niet gelden.
 */
export const THEME_PREVIEW = {
  light: { head: LIGHT.head, pill: LIGHT.navy, paper: LIGHT.paper, card: LIGHT.surface },
  navy: { head: NAVY.head, pill: LIGHT.yellow, paper: LIGHT.paper, card: LIGHT.surface },
  dark: { head: '#1C1C1F', pill: DARK.yellow, paper: DARK.paper, card: DARK.surface },
} as const;

/**
 * Een QR-code is in elk thema donker op wit: een scanner aan een deur leest een
 * omgekeerde code niet altijd.
 */
export const QR = { background: '#FFFFFF', modules: '#0A0F1F' } as const;

/**
 * De transportplanning (Meer › Transport), zoals logistiek.vtk.be ze tekent
 * (`apps/logistiek/app/design/theme.css`, lichte modus). De vulkleur van een rit
 * is de chauffeur en komt van de server (`AppTransportTrip.fill`); hier staat de
 * rest: de arcering per voertuig, de rand zonder chauffeur, de streep van een
 * aanvraag en de nu-lijn.
 */
const TRANSPORT_LIGHT = {
  pattern: 'rgba(14, 26, 54, 0.13)',
  patternStrong: 'rgba(14, 26, 54, 0.2)',
  patternFaint: 'rgba(14, 26, 54, 0.11)',
  /** De streepjesrand van een rit zonder chauffeur. */
  edge: 'rgba(14, 26, 54, 0.45)',
  /** Een gewone rand rond een blok (`border-vtk-navy/15`). */
  border: 'rgba(14, 26, 54, 0.15)',
  /** De streep bovenaan een rit die nog beslist moet worden, en de rail van je eigen post. */
  emphasis: '#0E1A36',
  /** De kolom van vandaag. */
  today: '#FFFBF0',
  /** De lijn van nu, `--now-line`. */
  now: '#D64545',
} as const;

/** In het donker: dezelfde lagen, als wit waas op een donkere kaart. */
const TRANSPORT_DARK: { [K in keyof typeof TRANSPORT_LIGHT]: string } = {
  pattern: 'rgba(255, 255, 255, 0.12)',
  patternStrong: 'rgba(255, 255, 255, 0.2)',
  patternFaint: 'rgba(255, 255, 255, 0.08)',
  edge: 'rgba(255, 255, 255, 0.45)',
  border: 'rgba(255, 255, 255, 0.15)',
  emphasis: '#F5F5F7',
  today: '#17140A',
  now: '#F26B6B',
};

export const TRANSPORT = IS_DARK ? TRANSPORT_DARK : TRANSPORT_LIGHT;

/**
 * Op een donkere band zijn panelen "dark glass": een lichte vulling met een
 * lichte rand, geen tweede blok navy. Zie de Styling Guidelines in CLAUDE.md.
 */
export const DARK_GLASS = {
  background: 'rgba(255, 255, 255, 0.06)',
  border: 'rgba(255, 255, 255, 0.14)',
} as const;

/**
 * De planning (Kalender, tabblad Planning): de lessen uit het KU Leuven-rooster
 * per soort. Tot eind november 2026 waren dat de kleuren van de planner van
 * Burgieclan (`--color-plan-*`); naast het verzadigde geel van de app lazen die
 * pastels flets. Nu is het "pastel, bijgestemd" (ronde 2 van de kleuren): drie
 * stevigere tinten (korenbloem, jade, violet), elk als vlak van 20 procent op wit,
 * zonder rand, met de titel in een donkere versie van de kleur zelf. Burgieclan
 * heeft dus niet meer exact dezelfde kleur, wel dezelfde soorten.
 *
 * Per soort: `Bg` het vlak, `Title` de titel, `Text` het uur en het lokaal,
 * `Border` een middentoon voor een rail of een randje elders (de lessen op Home,
 * het semesteroverzicht), `Fill` de volle kleur (afgevinkt, de voortgangsbalk).
 *
 * Een VTK-evenement krijgt geen eigen tint maar lichtgeel met een gele rand; een
 * verplichte les de rode rail van Burgieclan.
 */
const PLANNING_LIGHT = {
  // Hoorcolleges korenbloem (#3B7BE8), practica en oefenzittingen jade (#12A086),
  // de rest violet (#8A63E6).
  lectureBg: '#D8E5FA',
  lectureBorder: '#A7C4F5',
  lectureText: '#254C90',
  lectureTitle: '#1D386B',
  practiceBg: '#D0ECE7',
  practiceBorder: '#94D4C9',
  practiceText: '#0B6353',
  practiceTitle: '#0D4646',
  otherBg: '#E8E0FA',
  otherBorder: '#CAB9F4',
  otherText: '#563D8F',
  otherTitle: '#3B2F6B',
  /** De rail van een verplichte les en de nu-lijn, `--color-danger` bij Burgieclan. */
  danger: '#dc2626',
  dangerText: '#b91c1c',
  // Afgevinkt: de volle kleur van de soort, in het semesteroverzicht en de
  // voortgangsbalk per vak.
  lectureFill: '#3B7BE8',
  practiceFill: '#12A086',
  otherFill: '#8A63E6',
  // "In te halen": voorbij en niet afgevinkt (`--color-plan-catchup-*`).
  catchupBg: '#fdf0f6',
  catchupBorder: '#f5bdd5',
  catchupText: '#a3245a',
  catchupFill: '#d6407a',
} as const;

/**
 * In het donker: dezelfde drie tinten, als vlak van 22 procent op zwart, met het
 * uur in een lichte versie van de kleur en de titel nog lichter. Afgevinkt blijft
 * de volle kleur, die leest op zwart even goed.
 */
const PLANNING_DARK: { [K in keyof typeof PLANNING_LIGHT]: string } = {
  lectureBg: '#0D1B33',
  lectureBorder: '#204480',
  lectureText: '#A7C4F5',
  lectureTitle: '#D4E2FA',
  practiceBg: '#04231D',
  practiceBorder: '#0A584A',
  practiceText: '#94D4C9',
  practiceTitle: '#CBEAE5',
  otherBg: '#1E1633',
  otherBorder: '#4C367F',
  otherText: '#CAB9F4',
  otherTitle: '#E5DDFA',
  danger: '#F05252',
  dangerText: '#FF9B8F',
  lectureFill: '#3B7BE8',
  practiceFill: '#12A086',
  otherFill: '#8A63E6',
  catchupBg: '#33121F',
  catchupBorder: '#7A2A4B',
  catchupText: '#F7A6C7',
  catchupFill: '#E0538A',
};

export const PLANNING = IS_DARK ? PLANNING_DARK : PLANNING_LIGHT;

/**
 * De kleur van een vak in de blokkalender, in de volgorde waarin de vakken er
 * staan (`--color-course-1` tot `12` bij Burgieclan). Een vak heeft daar en hier
 * dezelfde kleur. Twaalf tinten ver uit elkaar (december 2026: de vorige leken te
 * hard op elkaar, en een blok kan meer dan acht examens hebben), in een volgorde
 * waarin buren nooit gelijken; geen roze, want dat is "in te halen", en geen bruin. Donker genoeg voor witte tekst, in het donker lichter met
 * donkere tekst (`ON_COURSE`).
 */
const COURSE_COLORS_LIGHT = ['#1d5fd1', '#c2510c', '#1a8a3c', '#7c3aed', '#a3229a', '#0f7c8c', '#a3372a', '#3f4fb8', '#4d7c0f', '#0369a1', '#9333ea', '#047857'] as const;
const COURSE_COLORS_DARK = ['#5b9bf0', '#f08a3c', '#4cbf6a', '#a685f5', '#dd72d2', '#3cb8c8', '#e0705e', '#8190ea', '#9acd4c', '#45b0ea', '#c084fc', '#34c08f'] as const;
export const COURSE_COLORS: readonly string[] = IS_DARK ? COURSE_COLORS_DARK : COURSE_COLORS_LIGHT;
/** De tekst op een vlak in de kleur van een vak. */
export const ON_COURSE = IS_DARK ? '#16161a' : '#FFFFFF';

/**
 * Een les in de kleur die je zelf voor haar vak koos (intake #50, 21 december 2026, zoals
 * in Quivr), in plaats van de kleur van haar soort. Het palet Pastel (nummer 2 uit
 * https://claude.ai/artifact/4tCsFTEyPGUEHM8p5rWqPJ): zestien tinten rond het kleurenwiel, van
 * framboos tot roze, als zacht vlak met donkere tekst in de eigen kleur, zoals de lessen al
 * waren. In het licht een vlak van 22 procent op wit, in het donker 30 procent op zwart; het uur
 * haalt 4,5:1 en de titel 7:1 op dat vlak. `fill` is de volle kleur, voor het rondje in de kiezer.
 * De volgorde is die van de kiezer; zet een nieuwe kleur achteraan, want het toestel bewaart het nummer.
 */
export type LessonLook = { bg: string; border: string; text: string; title: string; fill: string };
const LESSON_COLORS_LIGHT: readonly LessonLook[] = [
  { bg: '#f8cdd7', border: '#f08ea4', text: '#b8183b', title: '#82112a', fill: '#e11d48' },
  { bg: '#fadaca', border: '#f5ac86', text: '#ad4109', title: '#7a2e06', fill: '#ea580c' },
  { bg: '#f7e1c8', border: '#ecbb83', text: '#985304', title: '#6c3b03', fill: '#d97706' },
  { bg: '#f3e5c8', border: '#e5c582', text: '#895e03', title: '#654502', fill: '#ca8a04' },
  { bg: '#ddebca', border: '#b2d186', text: '#477209', title: '#325106', fill: '#65a30d' },
  { bg: '#ccebd7', border: '#8bd1a5', text: '#107535', title: '#0b5526', fill: '#16a34a' },
  { bg: '#c8e8de', border: '#82cbb4', text: '#047250', title: '#035139', fill: '#059669' },
  { bg: '#cae7e5', border: '#86cac4', text: '#0a7067', title: '#075049', fill: '#0d9488' },
  { bg: '#c9e7ee', border: '#84c8d9', text: '#066e87', title: '#044e60', fill: '#0891b2' },
  { bg: '#c7e4f3', border: '#81c2e3', text: '#02679b', title: '#014a6f', fill: '#0284c7' },
  { bg: '#cfddfb', border: '#92b1f5', text: '#2157cf', title: '#183f96', fill: '#2563eb' },
  { bg: '#d8d6f9', border: '#a7a3f2', text: '#4d45e0', title: '#3731a0', fill: '#4f46e5' },
  { bg: '#e2d4fb', border: '#be9df6', text: '#7235da', title: '#52269c', fill: '#7c3aed' },
  { bg: '#e7d2fa', border: '#c999f5', text: '#842ed3', title: '#5e2196', fill: '#9333ea' },
  { bg: '#f1cff5', border: '#e093e9', text: '#9d1fad', title: '#6f167a', fill: '#c026d3' },
  { bg: '#f7cfe1', border: '#ed93bb', text: '#b42062', title: '#7f1745', fill: '#db2777' },
];
const LESSON_COLORS_DARK: readonly LessonLook[] = [
  { bg: '#440916', border: '#8c122d', text: '#e85374', title: '#f08ea4', fill: '#e74a6d' },
  { bg: '#461a04', border: '#913707', text: '#ec651f', title: '#f39e72', fill: '#ee793d' },
  { bg: '#412402', border: '#874a04', text: '#da7a0b', title: '#e7ab65', fill: '#e19238' },
  { bg: '#3d2901', border: '#7d5602', text: '#ca8a04', title: '#ddb45e', fill: '#d5a136' },
  { bg: '#1e3104', border: '#3f6508', text: '#65a30d', title: '#9cc464', fill: '#84b53d' },
  { bg: '#073116', border: '#0e652e', text: '#1fa751', title: '#73c892', fill: '#45b56e' },
  { bg: '#022d20', border: '#035d41', text: '#1ea178', title: '#6ec2a8', fill: '#37ab87' },
  { bg: '#042c29', border: '#085c54', text: '#209d92', title: '#6ebfb8', fill: '#3da9a0' },
  { bg: '#022c35', border: '#055a6e', text: '#219cba', title: '#70bfd2', fill: '#39a7c1' },
  { bg: '#01283c', border: '#01527b', text: '#2595cf', title: '#71bae0', fill: '#359dd2' },
  { bg: '#0b1e47', border: '#173d92', text: '#5585ef', title: '#89abf4', fill: '#5182ef' },
  { bg: '#181545', border: '#312b8e', text: '#7d76ec', title: '#a39ff1', fill: '#726bea' },
  { bg: '#251147', border: '#4d2493', text: '#9b69f1', title: '#bb99f6', fill: '#9661f1' },
  { bg: '#2c0f46', border: '#5b2091', text: '#ad64ef', title: '#c795f4', fill: '#a95cee' },
  { bg: '#3a0b3f', border: '#771883', text: '#ce56dd', title: '#de8ee8', fill: '#cd51dc' },
  { bg: '#420c24', border: '#88184a', text: '#e35795', title: '#ec8fb8', fill: '#e25292' },
];
export const LESSON_COLORS = IS_DARK ? LESSON_COLORS_DARK : LESSON_COLORS_LIGHT;

/**
 * Het lijntje naast het uur van een trein bij Naar huis en Treinen (december 2026),
 * zoals de kleur van een les: lichtblauw een L-trein, donkerblauw een IC (en een
 * P-trein), geel een S-trein. In het donker iets lichter, zodat het blauw op zwart leest.
 */
const TRAIN_KIND_LIGHT = { local: '#7DB4EA', intercity: '#1F3F8F', suburban: '#F2B705' } as const;
const TRAIN_KIND_DARK: { [K in keyof typeof TRAIN_KIND_LIGHT]: string } = {
  local: '#8EC3F2',
  intercity: '#4A78DB',
  suburban: '#FFD02E',
};
export const TRAIN_KIND = IS_DARK ? TRAIN_KIND_DARK : TRAIN_KIND_LIGHT;

/**
 * Wat een Alma-gerecht is (`almaKind` in `src/alma.ts`, 18 december 2026, voorstel B uit
 * https://claude.ai/artifact/2ZUUW59keUrPWXfpYMgdha): elke soort dezelfde vorm, een icoon
 * en een woord in haar eigen kleur. Tot dan was vegetarisch een groene pil en varken grijze
 * tekst. `ink` op `bg` haalt 4,5:1.
 */
const ALMA_KIND_LIGHT = {
  vegan: { ink: '#16663F', bg: '#E2F1E8' },
  vegetarian: { ink: '#16663F', bg: '#E2F1E8' },
  fish: { ink: '#1D5FA6', bg: '#E3EDF9' },
  poultry: { ink: '#8F4D00', bg: '#FBEBD5' },
  beef: { ink: '#9B2C2C', bg: '#F8E3E1' },
  pork: { ink: '#9E3660', bg: '#F8E2EB' },
  meat: { ink: '#9B2C2C', bg: '#F8E3E1' },
} as const;
const ALMA_KIND_DARK: { [K in keyof typeof ALMA_KIND_LIGHT]: { ink: string; bg: string } } = {
  vegan: { ink: '#6FD39A', bg: '#0E2A1B' },
  vegetarian: { ink: '#6FD39A', bg: '#0E2A1B' },
  fish: { ink: '#8FBCF0', bg: '#0F2238' },
  poultry: { ink: '#F0B470', bg: '#2E1F0C' },
  beef: { ink: '#F29A92', bg: '#331514' },
  pork: { ink: '#F09CC0', bg: '#331624' },
  meat: { ink: '#F29A92', bg: '#331514' },
};
export const ALMA_KIND = IS_DARK ? ALMA_KIND_DARK : ALMA_KIND_LIGHT;

/**
 * Het klavertje bij succes wensen (`Clover`, 15 december 2026, optie 20 uit
 * https://claude.ai/artifact/REcDC5Z21sSDXDxCVatpzQ): twee groenen om en om en een
 * donkerder steel. Gelijk in elk thema; het staat op navy en op geel.
 */
export const CLOVER = {
  leaf: '#2FA84F',
  leafLight: '#62D37F',
  stem: '#2A9446',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Kaarten en panelen zijn zacht afgerond, 16 tot 22; kleine knoppen pill. */
export const RADIUS = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const;

/**
 * De lettertypes zoals ze bij `useFonts` geladen worden. Inter draagt alles;
 * Instrument Serif bestaat enkel als cursief accent in de kop van het
 * beginscherm, en voor formules in de spelletjes (`MathText`). Gebruik het niet
 * voor gewone interfacetekst.
 */
export const FONTS = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
} as const;

export const TYPE = {
  /** De titel in een donkere paginakop. */
  pageTitle: { fontFamily: FONTS.semibold, fontSize: 32, lineHeight: 34, letterSpacing: -0.9 },
  /** Een kop met de gele lijn eronder (`SectionHeading`), zoals een h2 op de site. */
  heading: { fontFamily: FONTS.semibold, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 },
  sectionTitle: { fontFamily: FONTS.semibold, fontSize: 20, lineHeight: 26 },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  /** Bovenschriftje in kapitalen, zoals `.vtk-page-kicker`. */
  kicker: { fontFamily: FONTS.semibold, fontSize: 11, letterSpacing: 1.2 },
} as const;

/**
 * De scanner aan de deur. Tot november 2026 had die een eigen donker palet (dat
 * van de webscanner); nu spreekt hij de taal van de rest van de app: de navy kop
 * met het patroon, papier eronder, witte panelen met haarlijnen, en navy voor wat
 * je aantikt. Enkel twee dingen zijn bewust anders: het camerabeeld (`videoWell`)
 * is donker, en de volle feedback na een scan (`accepted`, ...) blijft een vlak
 * in de kleur van het oordeel met witte tekst (`onStatus`), want dat moet je van
 * drie meter zien.
 */
export const SCANNER = {
  shell: COLORS.paper,
  header: COLORS.surface,
  field: COLORS.paper2,
  videoWell: '#090a0d',
  line: COLORS.line2,
  scrim: 'rgba(10, 15, 31, 0.45)',

  text: COLORS.ink,
  textMuted: COLORS.muted,
  /** Wat je aantikt: navy, met papier erop, zoals een primaire knop in de app. */
  accent: COLORS.selected,
  accentInk: COLORS.onSelected,
  /** Het geel van het richtkader in het camerabeeld. */
  reticle: COLORS.yellow,
  /** Tekst en iconen op het camerabeeld en op een feedbackvlak. */
  onStatus: '#FFFFFF',
  onStatusMuted: 'rgba(255, 255, 255, 0.8)',

  accepted: '#0d784c',
  duplicate: '#a66800',
  reversed: '#304c8c',
  rejected: '#ab1f39',

  onlineBg: COLORS.okBg,
  onlineInk: COLORS.okInk,
  offlineBg: COLORS.dangerBg,
  offlineInk: COLORS.dangerInk,
  // Bewust niet alarmrood: offline scannen is een werkende toestand, geen fout.
  offlineBanner: COLORS.lowBg,
  offlineBannerInk: COLORS.lowInk,
  conflictBanner: COLORS.dangerBg,
  conflictBannerInk: COLORS.dangerInk,

  countAccepted: COLORS.okInk,
  countDuplicate: COLORS.lowInk,
  countRejected: COLORS.dangerInk,
  countReversed: '#304c8c',
} as const;

/**
 * Het palet van `TicketType.color`, uit `apps/web/app/design/vtk-ticket-colors.css`
 * met de keys uit `apps/web/lib/ticketing/ticketColors.ts`. Bij een aanvaard ticket vult deze
 * kleur het hele camerabeeld, zodat een tapper van drie meter ziet welk ticket
 * het is.
 */
export const TICKET_COLORS = {
  navy: '#0e1a36',
  blue: '#17558f',
  amber: '#96590a',
  violet: '#5b3699',
  green: '#16663f',
  rose: '#a32259',
  slate: '#4a5468',
} as const;

/** Minimale aanraakoppervlakte aan de deur; dit wordt met handschoenen aan bediend. */
export const HIT_TARGET = 48;

/**
 * De kleuren van de statuspil van een bestelling op cudi.vtk.be (*Mijn
 * bestellingen*, `ORDER_STATUS_PILLS` in `app/[association]/(main)/account/orders/page.tsx`
 * van de cursusdienst): de Tailwind-tinten `*-100` als vlak en `*-800` als tekst.
 * Zo heeft elke stand bij een bestelling in de app dezelfde kleur als op cudi.
 */
const CUDI_STATUS_LIGHT = {
  /** Afgehaald, of ligt klaar: green-100 / green-800. */
  green: { bg: '#DCFCE7', ink: '#166534' },
  /** Online betaald: blue-100 / blue-800. */
  blue: { bg: '#DBEAFE', ink: '#1E40AF' },
  /** Wacht op levering, op de wachtlijst: yellow-100 / yellow-800. */
  yellow: { bg: '#FEF9C3', ink: '#854D0E' },
  /** Niet op tijd afgehaald: amber-100 / amber-900. */
  amber: { bg: '#FEF3C7', ink: '#78350F' },
  /** Geannuleerd: red-100 / red-800. */
  red: { bg: '#FEE2E2', ink: '#991B1B' },
} as const;

/** In het donker: dezelfde vijf kleuren, als donkere tint met lichte tekst. */
const CUDI_STATUS_DARK: { [K in keyof typeof CUDI_STATUS_LIGHT]: { bg: string; ink: string } } = {
  green: { bg: '#0E2A1B', ink: '#86EFAC' },
  blue: { bg: '#10203F', ink: '#93C5FD' },
  yellow: { bg: '#2E2A0A', ink: '#FDE68A' },
  amber: { bg: '#33220A', ink: '#FCD34D' },
  red: { bg: '#3A1411', ink: '#FCA5A5' },
};

export const CUDI_STATUS = IS_DARK ? CUDI_STATUS_DARK : CUDI_STATUS_LIGHT;

/**
 * Het grondplan van de jobfair (Meer › Wegwijzer), overgenomen uit
 * vtk-floorplan-app maar in de kleuren van de app: navy standen, geel wat je
 * koos, grijs wat vrij is. `categories` kleurt de standen per masterrichting
 * wanneer je erop filtert, zoals de floorplan-app dat deed.
 */
export const FLOORPLAN = {
  canvas: IS_DARK ? '#121214' : '#E6ECF5',
  boothFill: IS_DARK ? '#2A3556' : '#0E1A36',
  boothStroke: IS_DARK ? '#45507A' : '#0A0F1F',
  boothEmptyFill: IS_DARK ? '#26262A' : '#CBD3E1',
  boothEmptyStroke: IS_DARK ? '#3A3A40' : '#AEB8CA',
  categories: {
    1: '#2563EB',
    2: '#0EA5E9',
    3: '#4F46E5',
    4: '#DC2626',
    5: '#EA580C',
    6: '#D97706',
    7: '#7C3AED',
    8: '#DB2777',
    9: '#E11D48',
    10: '#10B981',
    11: '#0D9488',
    12: '#475569',
    13: '#65A30D',
    14: '#92400E',
  } as Record<number, string>,
} as const;

/**
 * Pixelart (Spelen, december 2026). Het palet van de gebouwen van samen blokken
 * (`scripts/blokken/vox.py`), zodat een tandwiel in een spelletje uit dezelfde
 * doos komt als de bib op je eiland. Pixelart heeft in elk thema dezelfde
 * kleuren, net als een QR-code: in het donker staat ze op haar eigen tegel.
 *
 * `tiles` zijn de pastelvlakken achter een icoon, zoals bij de avatars.
 */
export const PIXEL = {
  ink: '#1D2742',
  navy: '#0E1A36',
  slate: '#46506A',
  slate2: '#394259',
  win: '#2B3B62',
  yellow: '#FFD23F',
  gold: '#EDBD22',
  white: '#F4F5F7',
  white2: '#D9DDE6',
  steel: '#AEB7C6',
  steel2: '#919BAE',
  brick: '#B5533A',
  brick2: '#A0452F',
  orange: '#C9653C',
  red: '#C8372D',
  cream: '#F0E6CC',
  stone: '#E3D3AE',
  wood: '#7A5236',
  grass: '#7DB35A',
  leaf: '#4E8F4A',
  green: '#2F9E6B',
  water: '#7FB7DA',
  blue: '#4F7FD0',
  violet: '#7A5BC7',
  pink: '#E79AA8',
  copper: '#C77B3B',
  tiles: {
    yellow: '#FBE6A2',
    mint: '#D4EBD9',
    lilac: '#E6DDF5',
    sky: '#CFE3F3',
    peach: '#F8D8C4',
    sand: '#EADFD1',
    sage: '#DCE7CF',
    fog: '#DCE0E9',
    rose: '#F1D2CF',
    periwinkle: '#C9D4F0',
  },
} as const;

/**
 * Het licht bij een zaal op een VTK-dag op het eiland (`BlokFeest.tsx`): als `r,g,b`, want het
 * wordt met een eigen doorzichtigheid getekend. Zoals `PIXEL` hoort het bij de tekening, niet bij
 * het thema: een laser is in het donkere thema even blauw.
 */
export const FEEST = {
  lamp: '255,214,120',
  slinger: '255,230,150',
  spot: '255,150,70',
  ring: '255,220,150',
  lasers: ['61,139,255', '168,85,247', '255,45,85'],
  confetti: ['#F2C94C', '#FFF1C2'],
} as const;

/**
 * Zonsondergang en zonsopgang op het eiland (19 december 2026, `darkness` in
 * `src/blokken/daylight.ts`). Zoals `PIXEL` hoort het bij de tekening, niet bij het thema.
 */
export const SCHEMER = {
  /**
   * Waarmee de stad bij zonsondergang vermenigvuldigd wordt: warm, en iets donkerder. Tot 21
   * december 2026 `#F2B98E`, maar dan zag het hele eiland een uur lang oranje.
   */
  tint: '#F9DCC7',
  /** De lucht achter het eiland: eerst die gloed, dan paars, en dan de nacht. */
  glow: '#F5D6C0',
  dusk: '#6B5B8F',
} as const;

/**
 * Blok Wrapped (28 december 2026): je blok als een dag, van de ochtend tot je stad 's nachts. De
 * luchten zijn die van de tegels en van `SCHEMER`, vol en zonder verloop. Zoals `PIXEL` in elk
 * thema gelijk: het is een verhaal over het hele scherm, en het beeld dat je deelt, volgt je thema niet.
 */
export const WRAPPED = {
  dawn: PIXEL.tiles.peach,
  day: PIXEL.tiles.sky,
  noon: PIXEL.tiles.yellow,
  dusk: SCHEMER.dusk,
  night: PIXEL.navy,
  ink: PIXEL.ink,
  inkSoft: PIXEL.slate,
  light: PIXEL.white,
  lightSoft: '#B9C3DA',
  accent: PIXEL.yellow,
  star: '#8FA0C8',
  hillDay: '#8FC06B',
  hillNight: '#24443F',
} as const;

export type PixelTile = keyof typeof PIXEL.tiles;

/**
 * De werelden van Spelen (december 2026, het canvas op
 * https://claude.ai/artifact/77kazfM3GYs8jGoqCzYDG1): elk spelletje is een scherm vol met een
 * eigen voorwerp en een eigen kleur, in elk thema gelijk, net als `PIXEL`. Hier staat wat het
 * hele scherm kleurt: de achtergrond, het vlak onder de vraag, en de toetsen. De kleuren van
 * een tekening zelf staan bij die tekening (`src/components/spel/wereld/`), zoals bij de stad.
 *
 * `ink` is de kleur van de vraag en moet lezen op `floor`; `bar` is de statusbalk erboven.
 */
export type GameWorld = {
  bg: string;
  floor: string;
  /** De bovenrand van `floor`, waar het voorwerp op staat; leeg waar er geen rand is. */
  ledge?: string;
  ink: string;
  key: string;
  keyInk: string;
  keyEdge: string;
  bar: 'light' | 'dark';
};

const world = (bg: string, floor: string, ink: string, key: string, keyInk: string, keyEdge: string, bar: 'light' | 'dark' = 'light', ledge?: string): GameWorld => ({
  bg,
  floor,
  ink,
  key,
  keyInk,
  keyEdge,
  bar,
  ledge,
});

export const WORLDS = {
  rekenen: world('#333D5A', '#333D5A', '#FFFFFF', '#F3EFE4', '#1D2742', '#BDB6A2'),
  eenheden: world('#1D7F86', '#166A70', '#FFFFFF', '#FFFFFF', '#14343A', '#B9D6D6'),
  poorten: world('#0E5C46', '#0E5C46', '#FFFFFF', '#12202B', '#FFFFFF', '#050B11'),
  binair: world('#D9512C', '#1E2434', '#FFFFFF', '#0B0D14', '#FF6A55', '#000000', 'light', '#2E3750'),
  elementen: world('#5B3FA6', '#5B3FA6', '#FFFFFF', '#FFFFFF', '#2E1D63', '#CDBFEF'),
  grafiek: world('#C9CCC2', '#A9AEA2', '#1D2742', '#F6F7F2', '#1D2742', '#C2C7BA', 'dark'),
  tandwielen: world('#133E48', '#133E48', '#FFFFFF', '#F5D588', '#3A2806', '#C4953A'),
  hefboom: world('#F2694B', '#B93F27', '#FFFFFF', '#FFF4E6', '#5E1508', '#EBC3A8', 'dark', '#D9553A'),
  netwerk: world('#2558B0', '#2558B0', '#FFFFFF', '#FFFFFF', '#163B7C', '#AFC6EE'),
  afgeleiden: world('#254A3E', '#1F3F35', '#FFFFFF', '#36614F', '#FFFFFF', '#17332A', 'light', '#A8713C'),
  matrix: world('#FBFAF4', '#FBFAF4', '#1D2742', '#FFFFFF', '#1B3FA8', '#B7C8EE', 'dark'),
  complex: world('#28276B', '#28276B', '#FFFFFF', '#C9C8FF', '#17164A', '#8583D6'),
  reeksen: world('#F3B61F', '#F3B61F', '#14171F', '#14171F', '#FFFFFF', '#000000', 'dark'),
  reacties: world('#E9F3F2', '#22414A', '#FFFFFF', '#FFFFFF', '#22414A', '#A9C6CC', 'dark', '#35606C'),
  katrol: world('#8E3B2E', '#3A2A2A', '#FFFFFF', '#FFD23F', '#3A2806', '#C9981A', 'light', '#5C4444'),
  draaien: world('#FFD23F', '#FFD23F', '#1D2742', '#FFF7DC', '#1D2742', '#D9A814', 'dark'),
  kraan: world('#4FA3E0', '#4FA3E0', '#FFFFFF', '#FFD23F', '#1D2742', '#C9981A', 'dark'),
  sorteerband: world('#3F7CC4', '#24324F', '#FFFFFF', '#FFFFFF', '#1D2742', '#AEBBD0', 'light', '#33456B'),
  schatten: world('#0E1A36', '#0E1A36', '#FFFFFF', '#FFD23F', '#1D2742', '#C9981A'),
  relais: world('#0B1120', '#0B1120', '#FFFFFF', '#FFC91F', '#1D2742', '#C9981A'),
  leidingen: world('#DCE9E6', '#DCE9E6', '#1D2742', '#FFFFFF', '#1D2742', '#B7CBC7', 'dark'),
  zekeringen: world('#5A4438', '#5A4438', '#FFFFFF', '#FFFFFF', '#1D2742', '#CFC3B8'),
  magazijn: world('#8D97A6', '#8D97A6', '#1D2742', '#FFFFFF', '#1D2742', '#5F6979', 'dark'),
  geheugen: world('#12478A', '#12478A', '#FFFFFF', '#FFFFFF', '#1D2742', '#AFC6EE'),
  blijde: world('#F4A65E', '#4A3228', '#FFFFFF', '#FFD23F', '#1D2742', '#C9981A', 'dark', '#6B4A3A'),
  binairo: world('#F7C531', '#F7C531', '#1D2742', '#FFFFFF', '#1D2742', '#D9A814', 'dark'),
  laser: world('#0A0F1F', '#0A0F1F', '#FFFFFF', '#FFFFFF', '#1D2742', '#AEBBD0'),
  robot: world('#3E6E8E', '#3E6E8E', '#FFFFFF', '#1D2742', '#FFD23F', '#0E1526'),
  si: world('#7A2036', '#7A2036', '#FFFFFF', '#FFF6E5', '#1D2742', '#D8C4A6'),
  stopwatch: world('#F4583E', '#F4583E', '#1D2742', '#FFD23F', '#1D2742', '#C9981A', 'dark'),
  robotica: world('#D9E2EE', '#16224A', '#FFFFFF', '#FFFFFF', '#1D2742', '#AEBBD0', 'dark', '#2A3A6E'),
  douane: world('#1C4763', '#10293D', '#FFFFFF', '#FFFFFF', '#17324A', '#B7C9D6', 'light', '#D9772B'),
  puzzelstuk: world('#8E5A2A', '#1C4F6E', '#FFFFFF', '#FFFFFF', '#123B46', '#B4D2DA', 'light', '#B97B43'),
  vlaggenverf: world('#E9EEE6', '#7A4E2A', '#2B1D12', '#FFFFFF', '#2B1D12', '#E0D2BE', 'dark', '#A5713F'),
  rij: world('#A82A2E', '#5F1320', '#FFFFFF', '#FFFFFF', '#3A120A', '#F3C3B6', 'light', '#8E2430'),
  zever: world('#5A34A3', '#2E1862', '#FFFFFF', '#FFFFFF', '#2B1555', '#CDBDEB', 'light', '#8E6FD0'),
  pintje: world('#173B31', '#5E2D12', '#FFFFFF', '#FFF3D9', '#3C1C0B', '#D9BE8E', 'light', '#8F4A1E'),
  pixelvlag: world('#1D2F63', '#0E1838', '#FFFFFF', '#FFFFFF', '#1D2742', '#AEBBD0', 'light', '#3A4F92'),
  duim: world('#7DBB79', '#2F4A3A', '#12331A', '#FFFFFF', '#17351C', '#BFDDB9', 'dark'),
  ver: world('#0D4A5C', '#0A3040', '#FFFFFF', '#FFFFFF', '#0B3A46', '#B2D3DA', 'light', '#1F8A8C'),
  lift: world('#E9D3A8', '#3A2412', '#2B1D12', '#FFD23F', '#1D2742', '#C9981A', 'dark', '#B98A3C'),
  lief: world('#FF4F7E', '#8E1150', '#FFFFFF', '#FFFFFF', '#7A1A36', '#F7C1CE', 'light', '#C4246B'),
  boor: world('#8FD0EE', '#24406B', '#17324A', '#FFD23F', '#1D2742', '#C9981A', 'dark', '#3D65A3'),
  stadland: world('#FFFEF8', '#7A4A20', '#22315E', '#22315E', '#FFFFFF', '#0E1A3B', 'dark', '#A46A36'),
  top10: world('#1D1660', '#110C38', '#FFFFFF', '#FFD23F', '#1D2742', '#C9981A', 'light', '#C98F1E'),
  kliekjes: world('#D8EBF5', '#2F6E8C', '#16303F', '#2A2118', '#FFFFFF', '#0F0B07', 'dark', '#8FB4C8'),
  kroegen: world('#141B45', '#0A0F28', '#FFFFFF', '#FFFFFF', '#22304F', '#B9C2DC', 'light', '#2C3670'),
  delen: world('#5FB3AC', '#1F5F5B', '#0E3330', '#FFFFFF', '#0E3330', '#BFD9D6', 'dark', '#3A8A84'),
  wipper: world('#2A1F4F', '#17102F', '#FFFFFF', '#FFFFFF', '#1D1540', '#B9AEDF', 'light', '#4B3A86'),
  vinger: world('#8AD0F0', '#2F6B3A', '#0B2C40', '#FFFFFF', '#0B2C40', '#BFE3F3', 'dark', '#5E9E4C'),
  quiz: world('#2B3FA8', '#2B3FA8', '#FFFFFF', '#FFFFFF', '#1D2742', '#B9C2EC'),
  almadle: world('#E8743B', '#E8743B', '#1D2742', '#FFFFFF', '#1D2742', '#F0C9AE', 'dark'),
} as const satisfies Record<string, GameWorld>;

/** De speelbalk bovenaan elk spel, en juist en fout: in elke wereld dezelfde. */
export const PLAY = {
  hud: '#0E1A36',
  hudLine: 'rgba(255, 255, 255, 0.14)',
  hudTrack: 'rgba(255, 255, 255, 0.18)',
  hudInk: '#FFFFFF',
  hudSoft: 'rgba(255, 255, 255, 0.82)',
  accent: '#FFD23F',
  onAccent: '#0E1A36',
  good: '#35C27E',
  goodInk: '#0B4A2C',
  bad: '#FF5A4F',
  badInk: '#7E1410',
} as const;
