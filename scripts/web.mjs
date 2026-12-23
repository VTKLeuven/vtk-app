// De webversie (app.vtk.be). Zie docs/web.md.
//
//   node scripts/web.mjs          Metro voor het web plus een proxy op http://localhost:8090
//   node scripts/web.mjs build    een statische build in dist/web/
//
// Bewust geen npm-scripts: `scripts` uit package.json zit in de fingerprint van de
// native builds, en een nieuw script gaf de app een andere runtime dan de builds in
// de stores (zie `app.config.ts`, VTK_WEB).
//
// Lokaal staan de pagina en /api op één origin, zoals op app.vtk.be: alles onder
// /api gaat naar de site (standaard https://vtk.be, of VTK_API_URL), de rest naar
// Metro. Met een echt account inloggen kan zo niet (het cookie hoort bij .vtk.be);
// gebruik het demo-account (demo@vtk.be / demo), of zet VTK_API_URL op een lokale
// site.
import { spawn } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';

// EXPO_NO_WEB_SETUP: de CLI kijkt anders rechtstreeks in app.json, en daar staat web
// met opzet niet (zie hierboven).
const env = { ...process.env, VTK_WEB: '1', EXPO_NO_WEB_SETUP: '1' };
const mode = process.argv[2] ?? 'start';

function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('npx', args, { stdio: 'inherit', env });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`npx ${args.join(' ')}: ${code}`))));
  });
}

if (mode === 'build') {
  await run(['expo', 'export', '--platform', 'web', '--output-dir', 'dist/web', '--clear']);
  console.log('\nKlaar: dist/web/ (index.html voor elk pad, /api naar de site; zie docs/web.md)');
} else {
  const API = new URL(process.env.VTK_API_URL || 'https://vtk.be');
  const METRO_PORT = Number(process.env.METRO_PORT || 8081);
  const PORT = Number(process.env.PORT || 8090);
  const EXTERNAL = { '/ext/almadle': 'https://almadle.be', '/ext/career': 'https://www.career.vtk.be' };
  spawn('npx', ['expo', 'start', '--web', '--port', String(METRO_PORT)], { stdio: ['ignore', 'inherit', 'inherit'], env });

  http
    .createServer((req, res) => {
      // Zoals Caddy op app.vtk.be: /api naar de site, /ext/<naam> naar een bron zonder CORS.
      const ext = Object.entries(EXTERNAL).find(([prefix]) => req.url.startsWith(prefix));
      if (ext) req.url = req.url.slice(ext[0].length) || '/';
      const toApi = !ext && req.url.startsWith('/api/');
      const target = ext ? new URL(ext[1]) : toApi ? API : new URL(`http://localhost:${METRO_PORT}`);
      const client = target.protocol === 'https:' ? https : http;
      const headers = { ...req.headers, host: target.host };
      if (toApi || ext) {
        delete headers.cookie;
        delete headers.origin;
        delete headers.referer;
      }
      const upstream = client.request(
        { protocol: target.protocol, hostname: target.hostname, port: target.port, method: req.method, path: req.url, headers },
        (up) => {
          res.writeHead(up.statusCode ?? 502, up.headers);
          up.pipe(res);
        },
      );
      upstream.on('error', (error) => {
        res.writeHead(502, { 'content-type': 'text/plain' });
        res.end(String(error));
      });
      req.pipe(upstream);
    })
    .listen(PORT, () => console.log(`\nDe webversie: http://localhost:${PORT} (api: ${API.origin})\n`));
}
