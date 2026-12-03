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
