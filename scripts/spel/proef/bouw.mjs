// Eén spel in de browser, zonder Metro en zonder login: node scripts/spel/proef/bouw.mjs [map]
// Open daarna index.html?s=<spel>&z=<zaadje>&taal=en. De pakketten van de app moeten er staan;
// esbuild en react-dom komen uit vtk-website-new (VTK_WEBSITE_DIR).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url));
const root = resolve(hier, '../../..');
const site = process.env.VTK_WEBSITE_DIR ?? resolve(root, '../vtk-website-new');
const esbuild = createRequire(join(site, 'package.json'))('esbuild');
const uit = resolve(process.argv[2] ?? join(root, 'dist/spelproef'));
mkdirSync(uit, { recursive: true });
const shim = (naam) => join(hier, 'shims', naam);

const res = await esbuild.build({
  entryPoints: [join(hier, 'main.jsx')],
  bundle: true, write: false, minify: !process.env.DEV, format: 'iife', target: 'es2020', jsx: 'automatic', charset: 'utf8', logLevel: 'warning',
  resolveExtensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.js', '.mjs', '.json'],
  mainFields: ['browser', 'module', 'main'],
  loader: { '.js': 'jsx', '.webp': 'dataurl' },
  nodePaths: [join(root, 'node_modules'), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean)],
  define: { 'process.env.NODE_ENV': process.env.DEV ? '"development"' : '"production"', __DEV__: 'false', global: 'window', 'process.env.EXPO_OS': '"web"' },
  plugins: [{ name: 'shims', setup(b) {
    b.onResolve({ filter: /^react-native$/ }, () => ({ path: shim('rn.js') }));
    b.onResolve({ filter: /^expo-router$/ }, () => ({ path: shim('expo-router.ts') }));
    b.onResolve({ filter: /^(expo-status-bar|react-native-safe-area-context|expo-haptics)$/ }, () => ({ path: shim('leeg.ts') }));
    b.onResolve({ filter: /\/(layout|i18n|mode)$/ }, (a) => (a.importer.includes('node_modules') ? undefined : { path: shim(`${a.path.split('/').pop()}.ts`) }));
  } }],
});
const letters = [[400, 'Inter_400Regular'], [500, 'Inter_500Medium'], [600, 'Inter_600SemiBold'], [700, 'Inter_700Bold']]
  .map(([dikte, naam]) => `@font-face{font-family:'${naam}';src:url(https://cdn.jsdelivr.net/npm/@fontsource/inter@5.1.0/files/inter-latin-${dikte}-normal.woff2) format('woff2')}`).join('')
  + ['normal', 'italic'].map((vorm) => `@font-face{font-family:'InstrumentSerif_400Regular${vorm === 'italic' ? '_Italic' : ''}';src:url(https://cdn.jsdelivr.net/npm/@fontsource/instrument-serif@5.1.0/files/instrument-serif-latin-400-${vorm}.woff2) format('woff2')}`).join('');
writeFileSync(join(uit, 'index.html'), `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${letters}html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}</style></head><body><div id="root"></div><script>${res.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script></body></html>`);
console.log(join(uit, 'index.html'));

// De omslagen die geen beeld van een scherm zijn: node <map>/omslagen-extra.cjs <map>
await esbuild.build({
  entryPoints: [join(hier, 'omslagen-extra.ts')], outfile: join(uit, 'omslagen-extra.cjs'),
  bundle: true, platform: 'node', format: 'cjs', logLevel: 'warning', loader: { '.webp': 'dataurl' },
  plugins: [{ name: 'taal', setup: (b) => b.onResolve({ filter: /\/i18n$/ }, () => ({ path: shim('i18n.ts') })) }],
});
