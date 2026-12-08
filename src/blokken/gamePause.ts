import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { fetchStudyOverview, updateStudySession } from '../api/endpoints';
import { lockApps, lockReport, ownsLock, syncFocus } from '../focus';
import { clearPref, getPref, setPref } from '../storage';
import { focusWindows } from './clock';

/**
 * De teller van Blokken staat op pauze zolang je een spelletje of de quiz speelt
 * (december 2026). Spelen is geen studeren, en het hoort ook niet mee te tellen in de
 * ranglijst van je groep.
 *
 * Weggaan van het spel hervat de teller, maar enkel als het spel hem pauzeerde: wie
 * zelf al op pauze stond of intussen stopte, laten we zoals hij was. Het slot op de
 * andere apps gaat eraf met de pauze (`syncFocus`) en terug aan bij het hervatten, net
 * als met de knop in Blokken.
 *
 * Welke sessie het spel pauzeerde, staat ook op het toestel: valt de app om tijdens een
 * spel, dan hervat het volgende spel dat je verlaat ze alsnog.
 */
const PAUSED_PREF = 'blokken.spel.gepauzeerd';

/** Openen en sluiten na elkaar, ook als het netwerk traag is: anders kan hervatten voor pauzeren komen. */
let queue: Promise<void> = Promise.resolve();
const enqueue = (step: () => Promise<void>) => {
  queue = queue.then(step).catch(() => {});
};

async function pauseForGame(): Promise<void> {
  const overview = await fetchStudyOverview();
  const session = overview.session;
  if (!session || session.paused) return;
  const next = await updateStudySession({ action: 'pause', ...lockReport(session) });
  setPref(PAUSED_PREF, session.id);
  syncFocus(next);
}

async function resumeAfterGame(): Promise<void> {
  const id = getPref(PAUSED_PREF);
  if (!id) return;
  clearPref(PAUSED_PREF);
  const overview = await fetchStudyOverview();
  const session = overview.session;
  // Intussen gestopt, hervat of een andere sessie begonnen: niets aan doen.
  if (!session || session.id !== id || !session.paused) return;
  if (!session.locked || !ownsLock(session)) {
    syncFocus(await updateStudySession({ action: 'resume' }));
    return;
  }
  const now = Date.now();
  const locked = await lockApps(null, (until) => focusWindows({ ...session, paused: false }, now, until));
  syncFocus(await updateStudySession({ action: 'resume', locked }), locked);
}

/** Zet de teller op pauze zolang dit scherm open staat. Wie niet ingelogd is (`enabled` uit), merkt er niets van. */
export function usePauseWhilePlaying(enabled: boolean): void {
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      enqueue(pauseForGame);
      return () => enqueue(resumeAfterGame);
    }, [enabled]),
  );
}
