import type { BodyKit } from '../voxel';
import type { Naam } from './namen';

/**
 * Meer extra's rond de hals (plaats `hals`) en gezichtsverf (plaats `gezicht`), 20 december
 * 2026. Elk tekent zichzelf met de `BodyKit`, na het hoofd, het haar en de kleren, en voor
 * een bril en een hoofddeksel. Een naam moet ook in `NAMEN` (met `plaats`) en in het contract
 * (`STUDY_LOOK_ITEMS.extras`) staan.
 */
export const HALS: Record<string, { teken: (k: BodyKit) => void }> = {};
export const NAMEN: Record<string, Naam> = {};
