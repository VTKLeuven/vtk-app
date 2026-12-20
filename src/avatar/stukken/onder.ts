import type { Bottom } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer broeken en rokken (20 december 2026), zoals `BOTTOMS` in `voxel.ts`, met eventueel
 * `teken` voor wat de benen zelf niet tonen. Een naam moet ook in `NAMEN` en in het contract
 * (`STUDY_LOOK_ITEMS.bottom`) staan.
 */
export const ONDER: Record<string, Bottom> = {};
export const NAMEN: Record<string, Naam> = {};
