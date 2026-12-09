import { PIXEL } from '../theme/tokens';
import type { Sprite } from './PixelSprite';

/**
 * De tekeningen van Spelen, 16 op 16. Elk teken is een pixel; `.` is leeg.
 * `k` is altijd de omlijning in donker navy, zoals bij de avatars.
 */

const P = PIXEL;

export const CALCULATOR: Sprite = {
  rows: [
    '..kkkkkkkkkkkk..',
    '.kssssssssssssk.',
    '.ksggggggggggsk.',
    '.ksgkkgkgkkkgsk.',
    '.ksggggggggggsk.',
    '.kssssssssssssk.',
    '.kswwsswwsswwsk.',
    '.kswwsswwssoosk.',
    '.kssssssssssssk.',
    '.kswwsswwsswwsk.',
    '.kswwsswwssoosk.',
    '.kssssssssssssk.',
    '.kswwsswwsswwsk.',
    '.kswwsswwsswwsk.',
    '.kssssssssssssk.',
    '..kkkkkkkkkkkk..',
  ],
  colors: { k: P.ink, s: P.slate, g: P.grass, w: P.white2, o: P.orange },
};

export const RULER: Sprite = {
  rows: [
    '................',
    '................',
    '................',
    '..........kk....',
    '.........kyyk...',
    '........kyyyyk..',
    '.......kykyyyyk.',
    '......kyyykyyk..',
    '.....kykyyyyk...',
    '....kyyykyyk....',
    '...kykyyyyk.....',
    '..kyyykyyk......',
    '.kyyyyyyk.......',
    '..kyyyyk........',
    '...kyyk.........',
    '....kk..........',
  ],
  colors: { k: P.ink, y: P.yellow },
};

export const RESISTOR: Sprite = {
  rows: [
    '................',
    '................',
    '................',
    '................',
    '....kkkkkkkk....',
    '...kcrcbcocock..',
    '...kcrcbcocock..',
    'wwwkcrcbcocockww',
    'wwwkcrcbcocockww',
    '...kcrcbcocock..',
    '...kcrcbcocock..',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, c: P.stone, r: P.red, b: P.wood, o: P.orange, w: P.steel2 },
};

export const GATE: Sprite = {
  rows: [
    '................',
    '................',
    '...kkkkkkk......',
    '...kbbbbbbkk....',
    'ww.kbbbbbbbbk...',
    'wwwkbbbbbbbbbk..',
    '...kbbbbbbbbbk..',
    '...kbbbbbbbbbkww',
    '...kbbbbbbbbbkww',
    '...kbbbbbbbbbk..',
    'wwwkbbbbbbbbbk..',
    'ww.kbbbbbbbbk...',
    '...kbbbbbbkk....',
    '...kkkkkkk......',
    '................',
    '................',
  ],
  colors: { k: P.ink, b: P.blue, w: P.steel2 },
};

export const BITS: Sprite = {
  rows: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kssssssssssssk.',
    '.ksnnnnnnnnnnsk.',
    '.ksnnggnnngnnsk.',
    '.ksngnngnggnnsk.',
    '.ksngnngnngnnsk.',
    '.ksngnngnngnnsk.',
    '.ksnnggnnggnnsk.',
    '.ksnnnnnnnnnnsk.',
    '.kssssssssssssk.',
    '.kkkkkkkkkkkkkk.',
    '......kssk......',
    '.....kkkkkk.....',
    '....kssssssk....',
    '....kkkkkkkk....',
  ],
  colors: { k: P.ink, s: P.steel, n: P.navy, g: P.grass },
};

export const FLASK: Sprite = {
  rows: [
    '.....kkkkkk.....',
    '.....kwwwwk.....',
    '......kbbk......',
    '......kbbk......',
    '......kbbk......',
    '.....kbbbbk.....',
    '.....kbbbbk.....',
    '....kbbbbbbk....',
    '....kggggggk....',
    '...kggggggggk...',
    '...kggkggkggk...',
    '..kggggggggggk..',
    '..kgggkggggggk..',
    '.kggggggggkgggk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ],
  colors: { k: P.ink, w: P.white, b: P.water, g: P.green },
};

export const GRAPH: Sprite = {
  rows: [
    '.k..............',
    'kkk.............',
    '.k...........rr.',
    '.k..........r...',
    '.k.........r....',
    '.k........r.....',
    '.k.......r......',
    '.k......r.......',
    '.k....rr........',
    '.k..rr..........',
    '.krr............',
    '.k..............',
    '.k..............',
    '.kkkkkkkkkkkkkk.',
    '.k.............k',
    '................',
  ],
  colors: { k: P.ink, r: P.red },
};

export const GEAR: Sprite = {
  rows: [
    '................',
    '......kkkk......',
    '..kk..kssk..kk..',
    '..kskksssskksk..',
    '...kssssssssk...',
    '..kssssssssssk..',
    'kkksssskksssskkk',
    'kssssskwwksssssk',
    'kssssskwwksssssk',
    'kkksssskksssskkk',
    '..kssssssssssk..',
    '...kssssssssk...',
    '..kskksssskksk..',
    '..kk..kssk..kk..',
    '......kkkk......',
    '................',
  ],
  colors: { k: P.ink, s: P.steel, w: P.white },
};

export const LEVER: Sprite = {
  rows: [
    '................',
    '................',
    '................',
    '.kkk............',
    '.kbk.......kkkk.',
    '.kkk.......krrk.',
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwwk',
    'kkkkkkkkkkkkkkkk',
    '.......kk.......',
    '......kyyk......',
    '.....kyyyyk.....',
    '....kyyyyyyk....',
    '...kkkkkkkkkk...',
    '................',
    '................',
  ],
  colors: { k: P.ink, b: P.blue, r: P.red, y: P.yellow, w: P.white2 },
};

export const CRANE: Sprite = {
  rows: [
    '....kkkkkkkkkkkk',
    '...kyyyyyyyyyyyk',
    'kkkkkykykykykyyk',
    'kssk.kykkkkkkkkk',
    'kssk.kyk.....k..',
    'kkkk.kyk.....k..',
    '.....kyk...kkkkk',
    '.....kyk...krrrk',
    '.....kyk...krrrk',
    '.....kyk...kkkkk',
    '.....kyk........',
    '.....kyk........',
    '.....kyk........',
    '....kkykk.......',
    '...kyyyyyk......',
    '...kkkkkkk......',
  ],
  colors: { k: P.ink, y: P.yellow, s: P.slate, r: P.brick },
};

export const CONVEYOR: Sprite = {
  rows: [
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '.....kbbbbk.....',
    '.....kbkkbk.....',
    '.....kbbbbk.....',
    '.....kkkkkk.....',
    '.kkkkkkkkkkkkkk.',
    'ksssssssssssssss',
    'kskksskksskksskk',
    'kssssssssssssssk',
    '.kkkkkkkkkkkkkk.',
    '..k..........k..',
    '..k..........k..',
    '.kkk........kkk.',
  ],
  colors: { k: P.ink, b: P.wood, s: P.steel },
};

export const BOLT: Sprite = {
  rows: [
    '.........kkkk...',
    '........kyyyk...',
    '.......kyyyk....',
    '......kyyyk.....',
    '.....kyyyk......',
    '....kyyyk.......',
    '...kyyyykkkkk...',
    '..kyyyyyyyyyk...',
    '..kkkkkyyyyk....',
    '......kyyyk.....',
    '.....kyyyk......',
    '....kyyyk.......',
    '...kyyk.........',
    '...kyk..........',
    '...kk...........',
    '................',
  ],
  colors: { k: P.ink, y: P.yellow },
};

export const PIPE: Sprite = {
  rows: [
    '................',
    '.kkkkkk.........',
    '.kssssk.........',
    '..kssk..........',
    '..kssk..........',
    '..kssk..........',
    '..ksskkkkkkkk.k.',
    '..ksssssssssskk.',
    '..ksssssssssssk.',
    '..kkkkkkkkksskk.',
    '...........ksk..',
    '...........kk...',
    '............b...',
    '...........bbb..',
    '...........bbb..',
    '............b...',
  ],
  colors: { k: P.ink, s: P.steel, b: P.water },
};

export const SWITCH: Sprite = {
  rows: [
    '................',
    '..kkkkkkkkkkkk..',
    '..kwwwwwwwwwwk..',
    '..kwkkkkkkkkwk..',
    '..kwkggggggkwk..',
    '..kwkggggggkwk..',
    '..kwkgkkkkgkwk..',
    '..kwkgkwwkgkwk..',
    '..kwkkkwwkkkwk..',
    '..kwkrrwwrrkwk..',
    '..kwkrrrrrrkwk..',
    '..kwkrrrrrrkwk..',
    '..kwkkkkkkkkwk..',
    '..kwwwwwwwwwwk..',
    '..kkkkkkkkkkkk..',
    '................',
  ],
  colors: { k: P.ink, w: P.white2, g: P.grass, r: P.red },
};

export const CRATE: Sprite = {
  rows: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.kbbbbbbbbbbbbk.',
    '.kbccccccccccbk.',
    '.kbcbbbbbbbbcbk.',
    '.kbcbbkkkkbbcbk.',
    '.kbcbkbbbbkbcbk.',
    '.kbcbbbbbbkbcbk.',
    '.kbcbbbbbkbbcbk.',
    '.kbcbbbbkbbbcbk.',
    '.kbcbbbbbbbbcbk.',
    '.kbcbbbbkbbbcbk.',
    '.kbccccccccccbk.',
    '.kbbbbbbbbbbbbk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ],
  colors: { k: P.ink, b: P.stone, c: P.wood },
};

export const MAGNIFIER: Sprite = {
  rows: [
    '................',
    '....kkkkk.......',
    '...kwwwwwk......',
    '..kwbbbbbwk.....',
    '.kwbwbbbbbwk....',
    '.kwbbwbbbbwk....',
    '.kwbbbbbbbwk....',
    '.kwbbbbbbbwk....',
    '..kwbbbbbwk.....',
    '...kwwwwwkk.....',
    '....kkkkkkok....',
    '.........kook...',
    '..........kook..',
    '...........kook.',
    '............kkk.',
    '................',
  ],
  colors: { k: P.ink, w: P.steel, b: P.water, o: P.wood },
};

export const BULB: Sprite = {
  rows: [
    '.....kkkkkk.....',
    '....kyyyyyyk....',
    '...kyywyyyyyk...',
    '..kyywyyyyyyyk..',
    '..kyywyyyyyyyk..',
    '..kyyyyyyyyyyk..',
    '..kyyyykkyyyyk..',
    '...kyyk..kyyk...',
    '....kyk..kyk....',
    '.....kkyykk.....',
    '.....kssssk.....',
    '.....kttttk.....',
    '.....kssssk.....',
    '.....kttttk.....',
    '......kkkk......',
    '................',
  ],
  colors: { k: P.ink, y: P.yellow, w: P.white, s: P.steel, t: P.steel2 },
};

export const BOARD: Sprite = {
  rows: [
    '................',
    'kkkkkkkkkkkkkkkk',
    'kbbbbbbbbbbbbbbk',
    'kgggggggggggggbk',
    'kggggwwwwgggggbk',
    'kgggwggggwggggbk',
    'kgggggggwgggggbk',
    'kggggggwggggggbk',
    'kgggggwgggggggbk',
    'kgggggwgggggggbk',
    'kgggggggggggggbk',
    'kgggggwggggwwgbk',
    'kbbbbbbbbbbbbbbk',
    'kkkkkkkkkkkkkkkk',
    '..kk........kk..',
    '..kk........kk..',
  ],
  colors: { k: P.ink, b: P.wood, g: P.leaf, w: P.white },
};

export const TROPHY: Sprite = {
  rows: [
    '................',
    '..kkkkkkkkkkkk..',
    'kkkyyyyyyyyyykkk',
    'kyky.yyyyyyyykyk',
    'kyky.yyyyyyyykyk',
    'kykyyyyyyyyyykyk',
    '.kkyyyyyyyyyykk.',
    '...kyyyyyyyyk...',
    '....kyyyyyyk....',
    '.....kkyykk.....',
    '......kyyk......',
    '......kyyk......',
    '....kkkkkkkk....',
    '....kggggggk....',
    '...kkkkkkkkkk...',
    '................',
  ],
  colors: { k: P.ink, y: P.yellow, g: P.wood },
};

export const WRENCHES: Sprite = {
  rows: [
    '.kk..........kk.',
    'kssk........kssk',
    'ks.sk......ks.sk',
    '.kssk......kssk.',
    '..kssk....kssk..',
    '...kssk..kssk...',
    '....ksskkssk....',
    '.....kssssk.....',
    '.....kssssk.....',
    '....ksskkssk....',
    '...kssk..kssk...',
    '..kssk....kssk..',
    '.kssk......kssk.',
    'ks.sk......ks.sk',
    'kssk........kssk',
    '.kk..........kk.',
  ],
  colors: { k: P.ink, s: P.steel },
};

/** Kleine onderdelen voor op de lopende band en in het magazijn. */
export const NUT: Sprite = {
  rows: [
    '...kkkkk...',
    '..ksssssk..',
    '.ksssssssk.',
    'kssskkksssk',
    'ksskwwwkssk',
    'ksskwwwkssk',
    'ksskwwwkssk',
    'kssskkksssk',
    '.ksssssssk.',
    '..ksssssk..',
    '...kkkkk...',
  ],
  colors: { k: P.ink, s: P.steel, w: P.white },
};

export const SCREW: Sprite = {
  rows: [
    '.kkkkkkkkk.',
    'kssssssssk.',
    'kkkkkskkkk.',
    '...kssk....',
    '...kssk....',
    '..kkssk....',
    '...kssk....',
    '..kkssk....',
    '...kssk....',
    '...kssk....',
    '....kk.....',
  ],
  colors: { k: P.ink, s: P.gold },
};

export const CHIP: Sprite = {
  rows: [
    '.s.s.s.s.s.',
    'kkkkkkkkkkk',
    'knnnnnnnnnk',
    'knnnnnnnnnk',
    'knnkkkkknnk',
    'knnkgggknnk',
    'knnkkkkknnk',
    'knnnnnnnnnk',
    'kknnnnnnnnk',
    'kkkkkkkkkkk',
    '.s.s.s.s.s.',
  ],
  colors: { k: P.ink, n: P.navy, g: P.grass, s: P.gold },
};

export const COG: Sprite = {
  rows: [
    '....kkk....',
    '.kk.kck.kk.',
    '.kckcccckck',
    '..kcccccck.',
    'kkcckkkcckk',
    'kccckwkccck',
    'kkcckkkcckk',
    '..kcccccck.',
    '.kckcccckck',
    '.kk.kck.kk.',
    '....kkk....',
  ],
  colors: { k: P.ink, c: P.copper, w: P.white },
};

/** Een baksteen voor de torenkraan: breed en laag. */
export const BRICK: Sprite = {
  rows: [
    'kkkkkkkkkkkkkkkk',
    'krrrrrrkrrrrrrrk',
    'kkkkkkkkkkkkkkkk',
    'krrrkrrrrrrrkrrk',
    'kkkkkkkkkkkkkkkk',
  ],
  colors: { k: P.brick2, r: P.brick },
};


// ── De vijftien van december 2026 ─────────────────────────────────────────────

/** Twee weerstanden parallel, tussen twee klemmen. */
export const NETWORK: Sprite = {
  rows: [
    '................',
    '................',
    '....kkkkkkkk....',
    '..wwkrrrrrrkww..',
    '..w.kkkkkkkk.w..',
    '..w..........w..',
    '..w..........w..',
    'kkw..........wkk',
    'kwwwwwwwwwwwwwwk',
    'kkw..........wkk',
    '..w..........w..',
    '..w.kkkkkkkk.w..',
    '..wwkyyyyyykww..',
    '....kkkkkkkk....',
    '................',
    '................',
  ],
  colors: { k: P.ink, r: P.brick, y: P.yellow, w: P.steel2 },
};

/** Een kromme met haar raaklijn. */
export const TANGENT: Sprite = {
  rows: [
    '................',
    '.r............r.',
    '.r............r.',
    '.r............r.',
    '..r..........r..',
    '..r..........r..',
    '...r........r...',
    '...r........r...',
    '....r......r....',
    '.....r....r.....',
    '......rrrr......',
    'bbbbbbbkkbbbbbbb',
    '................',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, r: P.red, b: P.blue },
};

/** Een matrix tussen haakjes. */
export const MATRIX: Sprite = {
  rows: [
    '................',
    '.kkk........kkk.',
    '.k............k.',
    '.k.bb..yy..bb.k.',
    '.k.bb..yy..bb.k.',
    '.k............k.',
    '.k.yy..bb..yy.k.',
    '.k.yy..bb..yy.k.',
    '.k............k.',
    '.k.bb..yy..bb.k.',
    '.k.bb..yy..bb.k.',
    '.k............k.',
    '.kkk........kkk.',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, b: P.blue, y: P.gold },
};

/** Het complexe vlak: assen, de eenheidscirkel en een pijl. */
export const ARGAND: Sprite = {
  rows: [
    '.......k........',
    '......kkk.......',
    '.......k.....r..',
    '.....sskss..rr..',
    '....s..k..srr...',
    '...s...k..rr....',
    '...s...k.rr.s...',
    'kkkkkkkkrkkkkkk.',
    '...s...k....s.kk',
    '...s...k....s...',
    '....s..k...s....',
    '.....sskkss.....',
    '.......k........',
    '.......k........',
    '.......k........',
    '................',
  ],
  colors: { k: P.ink, r: P.red, s: P.steel2 },
};

/** Staven die groeien, en een vraagteken voor de volgende. */
export const SEQUENCE: Sprite = {
  rows: [
    '............kkk.',
    '...........k...k',
    '...............k',
    '..............k.',
    '.............k..',
    '.............k..',
    '.........kk.....',
    '........kggk.k..',
    '........kggk....',
    '.....kk.kggk....',
    '....kggkkggk....',
    '.kk.kggkkggk....',
    'kggkkggkkggk....',
    'kggkkggkkggk....',
    'kkkkkkkkkkkk....',
    '................',
  ],
  colors: { k: P.ink, g: P.green },
};

/** Twee proefbuisjes in een rekje. */
export const TUBES: Sprite = {
  rows: [
    '..kkkk....kkkk..',
    '..kwwk....kwwk..',
    '..kwwk....kwwk..',
    '..kwwk....kwwk..',
    '..kwwk....kwwk..',
    '..kbbk....kppk..',
    'kkkbbkkkkkkppkkk',
    'kssbbsssssspppsk',
    'kkkbbkkkkkkppkkk',
    '..kbbk....kppk..',
    '..kbbk....kppk..',
    '..kbbk....kppk..',
    '...kk......kk...',
    '.k............k.',
    '.k............k.',
    '.k............k.',
  ],
  colors: { k: P.ink, w: P.white, b: P.water, p: P.pink, s: P.wood },
};

/** Een takel: een katrol met een last. */
export const PULLEY: Sprite = {
  rows: [
    'kkkkkkkkkkkkkkkk',
    'kssssssssssssssk',
    'kkkkkkkkkkkkkkkk',
    '......kk........',
    '....kkkkkk......',
    '...kswwwwsk.....',
    '...kwwkkwwk.....',
    '...kwwkkwwk.....',
    '...kswwwwsk.....',
    '...ykkkkkkk.....',
    '...y......k.....',
    '...y......k.....',
    '..kky...kkkkk...',
    '..kok...krrrk...',
    '..kkk...krrrk...',
    '........kkkkk...',
  ],
  colors: { k: P.ink, s: P.slate, w: P.steel, y: P.wood, o: P.orange, r: P.brick },
};

/** Een L-vorm met een pijl die draait. */
export const ROTATE: Sprite = {
  rows: [
    '......kkkk......',
    '....kk....kk....',
    '...k........r...',
    '..k........rrr..',
    '..k.....kkk.r...',
    '.k......kvk.....',
    '.k......kvk.....',
    '.k......kvk.....',
    '.k......kvkkk...',
    '.k......kvvvk...',
    '.k......kkkkk...',
    '..k.............',
    '..k.............',
    '...k........k...',
    '....kk....kk....',
    '......kkkk......',
  ],
  colors: { k: P.ink, v: P.violet, r: P.red },
};

/** Een geheugenlat: een printplaatje met zwarte chips. */
export const RAM: Sprite = {
  rows: [
    '................',
    '................',
    '................',
    'kkkkkkkkkkkkkkkk',
    'kggggggggggggggk',
    'kgkkkgkkkgkkkggk',
    'kgknkgknkgknkggk',
    'kgknkgknkgknkggk',
    'kgkkkgkkkgkkkggk',
    'kggggggggggggggk',
    'kyyyyyykkyyyyyyk',
    'kkkkkkkk.kkkkkkk',
    '................',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, g: P.leaf, n: P.navy, y: P.gold },
};

/** Een blijde: een houten arm op een bok, met een steen in de slinger. */
export const TREBUCHET: Sprite = {
  rows: [
    '................',
    '.kkk............',
    '.krk............',
    '.kkkk...........',
    '....kk..........',
    '.....kk.........',
    '......kk........',
    '.......kkk......',
    '......kkwkk.....',
    '.....kwk.kkkkk..',
    '....kwk..ksssk..',
    '...kwk...ksssk..',
    '..kwk....kkkkk..',
    '.kwk.......kwk..',
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwwk',
  ],
  colors: { k: P.ink, r: P.steel2, w: P.wood, s: P.slate },
};

/** Nullen en enen in een rooster. */
export const BINAIRO: Sprite = {
  rows: [
    'kkkkkkkkkkkkkkkk',
    'kyyyyyykbbbbbbbk',
    'kyykkyykbbbkbbbk',
    'kykyykykbbkkbbbk',
    'kykyykykbbbkbbbk',
    'kyykkyykbbkkkbbk',
    'kyyyyyykbbbbbbbk',
    'kkkkkkkkkkkkkkkk',
    'kbbbbbbkyyyyyyyk',
    'kbbbkbbkyyykkyyk',
    'kbbkkbbkyykyykyk',
    'kbbbkbbkyykyykyk',
    'kbbkkkbkyyykkyyk',
    'kbbbbbbkyyyyyyyk',
    'kkkkkkkkkkkkkkkk',
    '................',
  ],
  colors: { k: P.ink, y: P.yellow, b: P.white },
};

/** Een laser die op een spiegel weerkaatst. */
export const LASER: Sprite = {
  rows: [
    '................',
    '..........r.....',
    '..........r.....',
    '..........r.....',
    '..........r.....',
    '..........r..w..',
    '..........r.w...',
    'kkkkk.....rw....',
    'kssskrrrrrw.....',
    'ksssk....w......',
    'kkkkk...w.......',
    '..k.............',
    '.kkk............',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, s: P.slate, r: P.red, w: P.water },
};

/** Een robotje met een antenne. */
export const ROBOT: Sprite = {
  rows: [
    '.......kk.......',
    '.......rr.......',
    '.......kk.......',
    '...kkkkkkkkkk...',
    '...kssssssssk...',
    '..kksyysssyyskk.',
    '..kksyysssyyskk.',
    '...kssssssssk...',
    '...kssskkkssk...',
    '...kkkkkkkkkk...',
    '....kbbbbbbk....',
    '...kkbbyybbkk...',
    '...kkbbbbbbkk...',
    '....kkkkkkkk....',
    '....kk....kk....',
    '...kkk....kkk...',
  ],
  colors: { k: P.ink, s: P.steel, y: P.yellow, r: P.red, b: P.blue },
};

/** Twee kaartjes, één omgedraaid. */
export const CARDS: Sprite = {
  rows: [
    '................',
    '.kkkkkkk........',
    '.kbbbbbk........',
    '.kbybybk........',
    '.kbbbbbkkkkkkk..',
    '.kbybybkwwwwwk..',
    '.kbbbbbkwkkkwk..',
    '.kbybybkwkwwwk..',
    '.kbbbbbkwkkkwk..',
    '.kkkkkkkwwwkwk..',
    '.......kwkkkwk..',
    '.......kwwwwwk..',
    '.......kkkkkkk..',
    '................',
    '................',
    '................',
  ],
  colors: { k: P.ink, b: P.navy, y: P.yellow, w: P.white },
};

/** Een stopwatch. */
export const STOPWATCH: Sprite = {
  rows: [
    '......kkkk......',
    '......kssk......',
    '.......kk...k...',
    '....kkkkkkkkkk..',
    '...kwwwwwwwwk...',
    '..kwwwwkwwwwwk..',
    '.kwwwwwkwwwwwwk.',
    '.kwwwwwkwwwwwwk.',
    '.kwwwwwkwwwwwwk.',
    '.kwwwwwwrwwwwwk.',
    '.kwwwwwwwrwwwwk.',
    '.kwwwwwwwwrwwwk.',
    '..kwwwwwwwwwwk..',
    '...kwwwwwwwwk...',
    '....kkkkkkkk....',
    '................',
  ],
  colors: { k: P.ink, w: P.white, s: P.steel, r: P.red },
};

/** Een robotarm met een blokje in zijn grijper, en een vonk: hij doet het weer. */
export const ROBOTARM: Sprite = {
  rows: [
    '..............y.',
    '.............yyy',
    '.kkkkk.....kkky.',
    '.ksssk.....kss..',
    '.ksyskkkkkkkskkk',
    '.ksssooooooksbbk',
    '.kkkkooooooksbbk',
    '..kookkkkkkkskkk',
    '..kook.....kss..',
    '..kook.....kkk..',
    '..kook..........',
    '.kkkkkk.........',
    '.kssssk.........',
    'kkkkkkkk........',
    'kddgdddk........',
    'kkkkkkkk........',
  ],
  colors: { k: P.ink, s: P.steel, y: P.yellow, o: P.orange, b: P.blue, d: P.slate, g: P.green },
};

/** Almadle: een bord uit de Alma, met frietjes, vlees, groenten en tomaat. */
export const PLATE: Sprite = {
  rows: [
    '.....kkkkkk.....',
    '...kkwwwwwwkk...',
    '..kwwwwwwwwwwk..',
    '.kwwwssssssswwk.',
    '.kwwsyyyybbbswk.',
    'kwwsyyyybbbbbswk',
    'kwwsyyyybbbbbswk',
    'kwwsgggyyyyyyswk',
    'kwwsggggyyyyyswk',
    'kwwsggggrrrrrswk',
    '.kwwsggrrrrrswk.',
    '.kwwwssssssswwk.',
    '..kwwwwwwwwwwk..',
    '...kkwwwwwwkk...',
    '.....kkkkkk.....',
    '................',
  ],
  colors: { k: P.ink, w: P.white, s: P.white2, y: P.yellow, b: P.brick, g: P.leaf, r: P.red },
};
