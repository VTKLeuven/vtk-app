const { execSync } = require('child_process');
const { getDefaultConfig } = require('expo/metro-config');

/**
 * Metro met de standaardinstelling van Expo.
 *
 * Tot november 2026 stond de app in `mobile/` binnen de monorepo van de website,
 * en blokkeerde dit bestand de `node_modules` van de verdieping erboven: anders
 * kon Metro bij een ontbrekend pakket doorschuiven naar de `react` van Next, met
 * twee kopieën van React als gevolg. Sinds de app een eigen repo heeft, is er
 * geen verdieping erboven meer om voor op te passen.
 *
 * **De commit in de bundel** (december 2026): Meer › Profiel toont onderaan van welke
 * commit de app komt (`src/components/AppVersion.tsx`). Die gaat mee als
 * `EXPO_PUBLIC_COMMIT`, die Expo bij het bundelen in de code zet, voor een build
 * en voor elke `eas update`. Bewust niet in `extra` van `app.config.ts`: dat telt
 * mee in de fingerprint, en dan kwam geen enkele update nog bij een store-build aan.
 * Een `+` erachter: er waren wijzigingen die nog niet gecommit waren.
 */
function commit() {
  try {
    const run = (command) => execSync(command, { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const hash = run('git rev-parse --short=8 HEAD');
    let dirty = false;
    try {
      run('git diff --quiet HEAD');
    } catch {
      dirty = true;
    }
    return dirty ? `${hash}+` : hash;
  } catch {
    return '';
  }
}

if (!process.env.EXPO_PUBLIC_COMMIT) process.env.EXPO_PUBLIC_COMMIT = commit();

const config = getDefaultConfig(__dirname);

/**
 * **De webversie** (app.vtk.be, december 2026, zie `docs/web.md`). Voor het web
 * komen een paar pakketten uit `src/web/` in de plaats van hun eigen webkant:
 * `expo-web-browser` opent daar anders een popupvenster in plaats van een tabblad,
 * en `expo-notifications` meldt dat er in een browser geen meldingen zijn.
 * Voor iOS en Android verandert er niets.
 */
const WEB_SHIMS = {
  'expo-web-browser': 'src/web/webBrowser.ts',
  'expo-notifications': 'src/web/notifications.ts',
};
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_SHIMS[moduleName]) {
    return { type: 'sourceFile', filePath: require('path').join(__dirname, WEB_SHIMS[moduleName]) };
  }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
