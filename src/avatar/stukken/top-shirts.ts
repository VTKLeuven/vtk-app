import type { Top } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer T-shirts, hemden en topjes (20 december 2026), zoals `TOPS` in `voxel.ts`, met
 * eventueel `teken` voor een print of een patroon. Een naam moet ook in `NAMEN` en in het
 * contract (`STUDY_LOOK_ITEMS.top`) staan.
 */
export const SHIRTS: Record<string, Top> = {};
export const NAMEN: Record<string, Naam> = {};
