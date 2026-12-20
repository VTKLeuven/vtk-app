import type { FaceKit } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer brillen (20 december 2026), getekend zoals die in `bril` van `voxel.ts`. Een naam die
 * hier staat, gaat voor op `bril`; hij moet ook in `NAMEN` en in het contract
 * (`STUDY_LOOK_ITEMS.glasses`) staan.
 */
export const BRILLEN: Record<string, (k: FaceKit) => void> = {};
export const NAMEN: Record<string, Naam> = {};
