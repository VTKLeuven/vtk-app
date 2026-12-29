import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { IS_DARK } from '../theme/mode';
import { SCHEMER } from '../theme/tokens';
import { useNewYear as useMidnight } from './middernacht';
import { isNewYearsDay } from './nieuwjaar';

/**
 * Hoe donker het is in Leuven. Daarmee wordt je eiland donker na zonsondergang.
 *
 * De gewone benadering met de declinatie van de zon en de tijdsvereffening; ze zit
 * er hooguit een paar minuten naast, en daarvoor hoeft er geen locatie of API bij.
 *
 * Tot 19 december 2026 was het dag of nacht, in één klap bij zonsondergang. Nu loopt het
 * geleidelijk (`darkness`): vanaf vijf graden boven de horizon kleurt de stad warm, rond
 * zonsondergang gaan de ramen aan, en zeven graden eronder is het helemaal nacht. In de
 * winter duurt dat zo'n anderhalf uur, en 's morgens gaat het omgekeerd.
 */
const LATITUDE = (50.88 * Math.PI) / 180;
const LONGITUDE = 4.7;
/** De zon staat dan net onder de horizon, met de breking van de lucht erbij. */
const HORIZON = -0.833;
/** Boven deze hoogte (in graden) is het volle dag, eronder volle nacht. */
const DAY_FROM = 5;
const NIGHT_FROM = -7;
/** In zoveel stappen: elke stap tekent de stad opnieuw, in de winter om de vijf minuten. */
const STEPS = 16;

/** Hoe hoog de zon boven Leuven staat, in graden; negatief eronder. */
export function sunHeight(date: Date = new Date()): number {
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86_400_000;
  const angle = (2 * Math.PI * day) / 365;
  const declination =
    0.006918 -
    0.399912 * Math.cos(angle) +
    0.070257 * Math.sin(angle) -
    0.006758 * Math.cos(2 * angle) +
    0.000907 * Math.sin(2 * angle);
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(angle) -
      0.032077 * Math.sin(angle) -
      0.014615 * Math.cos(2 * angle) -
      0.040849 * Math.sin(2 * angle));
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes() + equation + 4 * LONGITUDE;
  const hourAngle = ((minutes / 4 - 180) * Math.PI) / 180;
  const height =
    Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(hourAngle);
  return (Math.asin(height) * 180) / Math.PI;
}

/** Is de zon onder? Voor wat enkel aan of uit kan (de lampen van een feest, de gloed rond de slee). */
export function isNight(date: Date = new Date()): boolean {
  return sunHeight(date) < HORIZON;
}

/** Hoe donker het is: 0 overdag, 1 's nachts, en ertussen in `STEPS` stappen. */
export function darkness(date: Date = new Date()): number {
  const share = (DAY_FROM - sunHeight(date)) / (DAY_FROM - NIGHT_FROM);
  return Math.round(Math.min(1, Math.max(0, share)) * STEPS) / STEPS;
}

/**
 * `darkness`, en die volgt de klok terwijl het scherm open staat: elke minuut, en meteen
 * wanneer je de app terug opent. Een nieuwe waarde komt er enkel bij een nieuwe stap.
 * Op 1 januari blijft het de hele dag nacht, voor het vuurwerk (`nieuwjaar.ts`).
 */
const darknessToday = () => (isNewYearsDay() ? 1 : darkness());

export function useDarkness(): number {
  const [value, setValue] = useState(darknessToday);
  useEffect(() => {
    const update = () => setValue(darknessToday());
    const timer = setInterval(update, 60_000);
    const listener = AppState.addEventListener('change', (state) => state === 'active' && update());
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  // Het vuurwerk staat in een donkere lucht, ook nagespeeld op de middag of met een klok die fout staat.
  return useMidnight().phase === 'off' ? value : 1;
}

const channels = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
function mixColor(from: string, to: string, share: number): string {
  const a = channels(from);
  const b = channels(to);
  return `#${a.map((value, part) => Math.round(value + (b[part] - value) * share).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * De lucht achter een eiland: `day` overdag, `night` 's nachts, en ertussen in het lichte
 * thema eerst een gloed en dan paars (`SCHEMER`). In het donkere thema is het vlak overdag al
 * donker, en daar schuift het enkel naar de nacht; `glow` zet de gloed toch aan, voor een lucht
 * die ook in het donkere thema licht is.
 */
export function skyColor(day: string, night: string, dusk: number, glow = !IS_DARK): string {
  if (dusk <= 0) return day;
  if (dusk >= 1) return night;
  if (!glow) return mixColor(day, night, dusk);
  const stops: [number, string][] = [
    [0, day],
    [0.4, SCHEMER.glow],
    [0.7, SCHEMER.dusk],
    [1, night],
  ];
  const next = stops.findIndex(([at]) => at >= dusk);
  const [fromAt, from] = stops[next - 1];
  const [toAt, to] = stops[next];
  return mixColor(from, to, (dusk - fromAt) / (toAt - fromAt));
}
