import { useEffect, useMemo, useState } from 'react';

import type { AppStudyLook } from '../api/contract';
import { nowInLeuven } from '../planning/now';

/**
 * Wie er over een eiland wandelt (26 december 2026): niet iedereen tegelijk, telkens een
 * paar. Om de zoveel seconden gaat er één naar binnen en komt er iemand anders buiten.
 *
 * Iedereen staat in een kring, en een venster van `count` plaatsen schuift daar per stap één
 * plaats over op. Wie blijft wandelen, houdt zijn plaats (en dus zijn straat). De kring heeft
 * elke dag een andere volgorde, zodat niet altijd dezelfde vooraan staan.
 */
export type Stroller = { key: string; look: AppStudyLook };

const TURN_MS = 40_000;

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) value = Math.imul(value ^ text.charCodeAt(index), 16777619);
  return value >>> 0;
}

/**
 * De kring van vandaag. Met `sometimes` staan er lege plaatsen tussen, zodat er ook
 * momenten zijn waarop er niemand rondloopt.
 */
export function strollRing(people: Stroller[], date: string, sometimes: boolean): (Stroller | null)[] {
  const shuffled = [...people].sort((a, b) => hash(date + a.key) - hash(date + b.key) || (a.key < b.key ? -1 : 1));
  if (!sometimes) return shuffled;
  return shuffled.flatMap((person, index) =>
    index % 2 === 1 || index === shuffled.length - 1 ? [person, null, null, null] : [person],
  );
}

/** Wie er bij stap `turn` buiten is, elk op zijn vaste plaats van 0 tot `count`; `null` is een lege plaats. */
export function strollersAt(ring: (Stroller | null)[], count: number, turn: number): (Stroller | null)[] {
  if (ring.length <= count) return ring;
  const places: (Stroller | null)[] = Array.from({ length: count }, () => null);
  for (let step = turn; step < turn + count; step += 1) places[step % count] = ring[step % ring.length];
  return places;
}

/** `strollersAt`, die vanzelf verder schuift zolang `active` aan staat. */
export function useStrollers(people: Stroller[], count: number, { active, sometimes = false }: { active: boolean; sometimes?: boolean }) {
  const [turn, setTurn] = useState(() => Math.floor(Date.now() / TURN_MS));
  const { date } = nowInLeuven();
  const ring = useMemo(() => strollRing(people, date, sometimes), [people, date, sometimes]);
  const moving = active && ring.length > count;
  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setTurn(Math.floor(Date.now() / TURN_MS)), TURN_MS / 4);
    return () => clearInterval(timer);
  }, [moving]);
  return useMemo(() => strollersAt(ring, count, turn), [ring, count, turn]);
}
