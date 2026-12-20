import type { Top } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer truien, vesten en jassen (20 december 2026), zoals `TOPS` in `voxel.ts`, met
 * eventueel `teken` voor een kraag, een rits of zakken. Een naam moet ook in `NAMEN` en in
 * het contract (`STUDY_LOOK_ITEMS.top`) staan.
 */
export const TRUIEN: Record<string, Top> = {};
export const NAMEN: Record<string, Naam> = {};
