import type { BeardKit } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer baarden (20 december 2026), getekend zoals die in `baard` van `voxel.ts`. Een naam die
 * hier staat, gaat voor op `baard`; hij moet ook in `NAMEN` en in het contract
 * (`STUDY_LOOK_ITEMS.beard`) staan.
 */
export const BAARDEN: Record<string, (k: BeardKit) => void> = {};
export const NAMEN: Record<string, Naam> = {};
