// Laat Node de TypeScript van de app lezen, zoals scripts/controleer-robotica.mjs:
// type stripping, `.ts` (of `/index.ts`) achter een import zonder extensie, en een stubje voor `i18n`
// (de echte leest de taal uit de opslag van Expo) en voor `react` (enkel de hooks van
// `render.ts`, die hier niet draaien). Importeer dit bestand eerst, en laad de app daarna
// met `await import(...)`.
//
// Met FIGUUR_TAAL=check kijkt het stubje ook na dat elke tekst in beide talen bestaat
// en geen em-dash bevat; wat misloopt, staat dan in `globalThis.__figuurTaal`.
import { register } from 'node:module';

const strict = process.env.FIGUUR_TAAL === 'check';
const I18N =
  'data:text/javascript,' +
  encodeURIComponent(
    strict
      ? `export const LANG = 'nl'; export const IS_EN = false;
         globalThis.__figuurTaal = globalThis.__figuurTaal ?? [];
         export const t = (nl, en) => {
           const bad = [nl, en].some((s) => typeof s !== 'string' || s.trim() === '' || s.includes('\\u2014'));
           if (bad) globalThis.__figuurTaal.push(JSON.stringify([nl, en]));
           return nl;
         };`
      : `export const LANG = 'nl'; export const IS_EN = false; export const t = (nl) => nl;`,
  );

const REACT =
  'data:text/javascript,' +
  encodeURIComponent(`export const useEffect = () => {}; export const useMemo = (make) => make(); export const useState = (value) => [value, () => {}];`);

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function resolve(specifier, context, next) {
        if (/\\/i18n$/.test(specifier)) return { url: ${JSON.stringify(I18N)}, shortCircuit: true };
        if (specifier === 'react') return { url: ${JSON.stringify(REACT)}, shortCircuit: true };
        try {
          return await next(specifier, context);
        } catch (error) {
          if (!specifier.startsWith('.') || /\\.[a-z]+$/.test(specifier)) throw error;
          try {
            return await next(specifier + '.ts', context);
          } catch {
            return next(specifier + '/index.ts', context);
          }
        }
      }
    `),
);

export const SRC = new URL('../../src/avatar/', import.meta.url);
