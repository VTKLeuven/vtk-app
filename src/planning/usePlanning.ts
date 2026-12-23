import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import type { AppLocale, AppPlanning, AppPlanningOperation } from '../api/contract';
import {
  fetchPlanning,
  planningOperation,
  rotatePlanningFeed,
  subscribePlanning,
  syncPlanning,
  unsubscribePlanning,
} from '../api/endpoints';
import { NetworkError } from '../api/client';
import { messageFor, useResource, type Resource } from '../api/useResource';
import { syncBlokReminders } from '../blokReminders';
import { t } from '../i18n';
import { syncLessonReminders } from '../lessonReminders';

export type PlanningHandle = {
  resource: Resource<AppPlanning>;
  data: AppPlanning | null;
  busy: boolean;
  /** Eén wijziging; `true` wanneer Burgieclan ze bewaarde. */
  run: (operation: AppPlanningOperation) => Promise<boolean>;
  subscribe: (icsUrl: string) => Promise<boolean>;
  unsubscribe: () => Promise<boolean>;
  sync: () => Promise<boolean>;
  rotateFeed: () => Promise<boolean>;
};

/**
 * De planning van Burgieclan, gelezen en gewijzigd via de site.
 *
 * Elke wijziging antwoordt met de hele planning (zoals op Burgieclan zelf), dus
 * er volgt nooit een tweede aanvraag: het antwoord vervangt wat er staat en gaat
 * meteen in de cache, zodat het evenementscherm en de kalender hetzelfde zien.
 *
 * Afvinken zet het vinkje meteen en draait het terug wanneer het niet lukte. De
 * rest wacht op het antwoord: verbergen of een regel maken verandert wat er op
 * het scherm staat, en dat hoort te kloppen met wat Burgieclan bewaarde.
 */
export function usePlanning(locale: AppLocale, shared?: Resource<AppPlanning>): PlanningHandle {
  // Home haalde de planning al op voor je lessen; de kaart eronder vraagt ze niet nog eens.
  const own = useResource('planning', () => fetchPlanning(locale), locale, !shared);
  const resource = shared ?? own;
  const { data, replace, reload } = resource;
  const [busy, setBusy] = useState(false);

  // Een verplaatst examen of een nieuwe taak: de meldingen van je blokkalender verhuizen mee.
  const block = data?.block;
  useEffect(() => {
    if (block) syncBlokReminders(block);
  }, [block]);
  // Een verborgen les of een nieuwe deadline: die van je lessen ook.
  useEffect(() => {
    if (data) syncLessonReminders(data);
  }, [data]);

  const apply = useCallback(
    async (call: () => Promise<AppPlanning>, optimistic?: AppPlanning): Promise<boolean> => {
      if (optimistic) replace(optimistic, false);
      setBusy(true);
      try {
        replace(await call(), true);
        return true;
      } catch (error) {
        if (optimistic) {
          // Terug naar wat er stond, en vraag meteen wat Burgieclan echt bewaarde.
          if (data) replace(data, false);
          void reload();
        } else if (error instanceof NetworkError) {
          // Misschien viel enkel het antwoord weg en staat het er wel al: zonder dit zette je het nog eens toe.
          void reload();
        }
        Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [data, replace, reload],
  );

  const run = useCallback(
    (operation: AppPlanningOperation) => {
      let optimistic: AppPlanning | undefined;
      if (data && operation.op === 'done') {
        optimistic = {
          ...data,
          sessions: data.sessions.map((s) => (s.uid === operation.uid ? { ...s, done: operation.value } : s)),
        };
      } else if (data && operation.op === 'itemDone') {
        optimistic = {
          ...data,
          items: data.items.map((i) => (i.id === operation.id ? { ...i, done: operation.value } : i)),
        };
      } else if (data?.block && operation.op === 'taskDone') {
        optimistic = {
          ...data,
          block: {
            ...data.block,
            tasks: data.block.tasks.map((t) => (t.id === operation.id ? { ...t, done: operation.value } : t)),
          },
        };
      } else if (data?.personal && operation.op === 'updatePersonal') {
        const { item } = operation;
        const minutes = (time: string | null, fallback: number) => {
          if (!time) return fallback;
          const [h, m] = time.split(':').map(Number);
          return h * 60 + m;
        };
        optimistic = {
          ...data,
          personal: data.personal.map((p) =>
            p.id === operation.id
              ? {
                  ...p,
                  ...item,
                  startMin: item.allDay ? 0 : minutes(item.start, 0),
                  endMin: item.allDay ? 1440 : minutes(item.end, 60),
                }
              : p,
          ),
        };
      } else if (data?.personal && operation.op === 'deletePersonal') {
        optimistic = { ...data, personal: data.personal.filter((p) => p.id !== operation.id) };
      } else if (data?.block && operation.op === 'freeDay') {
        const { date, value } = operation;
        optimistic = {
          ...data,
          block: {
            ...data.block,
            freeDays: value ? [...new Set([...data.block.freeDays, date])] : data.block.freeDays.filter((d) => d !== date),
          },
        };
      }
      return apply(() => planningOperation(locale, operation), optimistic);
    },
    [apply, data, locale],
  );

  return {
    resource,
    data,
    busy,
    run,
    subscribe: useCallback((icsUrl: string) => apply(() => subscribePlanning(locale, icsUrl)), [apply, locale]),
    unsubscribe: useCallback(() => apply(() => unsubscribePlanning(locale)), [apply, locale]),
    sync: useCallback(() => apply(() => syncPlanning(locale)), [apply, locale]),
    rotateFeed: useCallback(() => apply(() => rotatePlanningFeed(locale)), [apply, locale]),
  };
}
