import type { BodyKit } from '../voxel';
import type { Naam } from './namen';

/**
 * Wat in je gezicht zit, als extra (20 december 2026): ogen (plaats `ogen`), oren en
 * oorbellen (`oren`), neus (`neus`) en mond en lippen (`mond`). Elk tekent zichzelf met de
 * `BodyKit` over het gezicht van `gezicht` in `voxel.ts`. Een naam moet ook in `NAMEN` (met
 * `plaats`) en in het contract (`STUDY_LOOK_ITEMS.extras`) staan.
 */
export const GEZICHT: Record<string, { teken: (k: BodyKit) => void }> = {};
export const NAMEN: Record<string, Naam> = {};
