/* global __dirname */
const path = require('node:path');

const { controleer } = require('./glas-regels.cjs');

const root = path.join(__dirname, '..');

/**
 * De regels van Glas als ESLint-regel `glas/regels` (zie `glas-regels.cjs`), zodat
 * ze falen in `npm run lint`, en dus in `npm run check`, in de CI en in je editor.
 *
 * Een regel van ESLint en geen apart script in package.json: `@expo/fingerprint`
 * hasht de scripts van package.json mee, en een nieuw script zou de runtimeversie
 * van de productiebuilds wijzigen. Dan bereikt een `eas update` naar productie
 * de builds in de stores niet meer.
 */
module.exports = {
  meta: { name: 'glas' },
  rules: {
    regels: {
      meta: {
        type: 'problem',
        docs: { description: 'De regels van Glas (regel 8 in AGENTS.md)' },
        schema: [],
      },
      create(context) {
        return {
          Program() {
            const rel = path.relative(root, context.filename).split(path.sep).join('/');
            for (const fout of controleer(rel, context.sourceCode.text)) {
              context.report({ loc: { line: fout.regel, column: 0 }, message: fout.bericht });
            }
          },
        };
      },
    },
  },
};
