import { STUDY_DRAWING_SLOTS } from '../api/contract';

/**
 * Tekeningen waar je nog aan bezig was, per plaats, zolang de app open staat (december 2026). Een tik
 * naar Blokken of op een melding ruimt het tekenscherm op, en daar hoort je tekening niet mee te
 * verdwijnen. Enkel in het geheugen; wat je bewaart, staat op de server.
 */
type Drafts = readonly (string | null)[];

let kept: { owner: string; drafts: Drafts } | null = null;

export function keptDrafts(owner: string): (string | null)[] {
  if (kept?.owner === owner) return [...kept.drafts];
  return Array.from({ length: STUDY_DRAWING_SLOTS }, () => null);
}

export function keepDrafts(owner: string, drafts: Drafts): void {
  kept = { owner, drafts };
}
