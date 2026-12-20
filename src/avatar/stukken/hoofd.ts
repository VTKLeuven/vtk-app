import type { HatDef } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer hoofddeksels (20 december 2026), getekend zoals die in `hoed` van `voxel.ts`. Een
 * naam die hier staat, gaat voor op `hoed`; hij moet ook in `NAMEN` en in het contract
 * (`STUDY_LOOK_ITEMS.head`) staan.
 */
export const HOEDEN: Record<string, HatDef> = {};
export const NAMEN: Record<string, Naam> = {};
