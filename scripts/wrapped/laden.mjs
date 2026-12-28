// Zoals `scripts/figuur/laden.mjs`, en daarbovenop wat Blok Wrapped nodig heeft: een `.json` zonder
// meer importeren (zoals Metro), en een stubje voor het thema (de echte leest de opslag van Expo).
// Importeer dit bestand eerst, en laad de app daarna met `await import(...)`.
import '../figuur/laden.mjs';
import { register } from 'node:module';

const MODE = 'data:text/javascript,' + encodeURIComponent(`export const MODE = 'light'; export const IS_DARK = false; export const IS_NAVY = false;`);

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      import { readFile } from 'node:fs/promises';
      export async function resolve(specifier, context, next) {
        if (/\\/mode$/.test(specifier)) return { url: ${JSON.stringify(MODE)}, shortCircuit: true };
        if (/\\.json$/.test(specifier) && specifier.startsWith('.')) return { url: new URL(specifier, context.parentURL).href, format: 'module', shortCircuit: true };
        return next(specifier, context);
      }
      export async function load(url, context, next) {
        if (!url.endsWith('.json')) return next(url, context);
        return { format: 'module', source: 'export default ' + (await readFile(new URL(url), 'utf8')), shortCircuit: true };
      }
    `),
);
