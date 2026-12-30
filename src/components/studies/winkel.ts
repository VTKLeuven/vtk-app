import { useState } from 'react';
import { Alert } from 'react-native';

import type { AppStudyShop } from '../../api/contract';
import { fetchStudyShop, updateStudyShop } from '../../api/endpoints';
import { useResource, type Resource } from '../../api/useResource';
import { t } from '../../i18n';
import { shopErrorText } from './BlokDoelen';

type Step = Parameters<typeof updateStudyShop>[0];

/**
 * De winkel van Samen blokken, voor het scherm met de avatars en dat met alles voor je eiland
 * (31 december 2026). Wat je op het ene koopt, staat via `resource.set` meteen op het andere: ze
 * tonen allebei hoeveel bakstenen je nog hebt.
 */
export function useShop(): { shop: AppStudyShop | null; resource: Resource<AppStudyShop>; busy: boolean; run: (steps: Step[]) => Promise<void> } {
  const resource = useResource('studeren-winkel', fetchStudyShop);
  const [busy, setBusy] = useState(false);
  /** Kopen en meteen aandoen. */
  const run = async (steps: Step[]) => {
    setBusy(true);
    try {
      for (const step of steps) resource.set(await updateStudyShop(step));
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
    } finally {
      setBusy(false);
    }
  };
  return { shop: resource.data, resource, busy, run };
}

/** Van goedkoop naar duur; wat evenveel kost, blijft in de volgorde van het contract. */
export function byPrice<T extends { price: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.price - b.price);
}

export function buyLabel(coins: number, price: number, owned: boolean, active: boolean, use: string, inUse: string): string {
  if (active) return inUse;
  if (owned) return use;
  if (coins < price) return t(`Nog ${price - coins} bakstenen te gaan`, `${price - coins} bricks to go`);
  return t(`Kopen voor ${price} bakstenen`, `Buy for ${price} bricks`);
}
