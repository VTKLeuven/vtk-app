import type { Visual } from '../../../../spel/rounds';

/** Een voorwerp met de opgave erop, getekend in een vlak van `w` op `h` punten. */
export type SceneProps<Kind extends Visual['type'] = Visual['type']> = {
  visual: Extract<Visual, { type: Kind }>;
  w: number;
  h: number;
};
