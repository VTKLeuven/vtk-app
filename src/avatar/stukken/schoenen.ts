import type { Shoe } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer schoenen (20 december 2026), zoals `SHOES` in `voxel.ts`, met eventueel `teken` voor
 * wat er meer is dan een schoen in drie kleuren. Een naam moet ook in `NAMEN` en in het
 * contract (`STUDY_LOOK_ITEMS.shoes`) staan.
 */
export const SCHOENEN: Record<string, Shoe> = {};
export const NAMEN: Record<string, Naam> = {};
