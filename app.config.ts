import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Bovenop `app.json`: de `runtimeVersion` en het kanaal hangen af van waarvoor er
 * gebouwd wordt. Al de rest staat in `app.json`.
 *
 * - **Preview en Expo Go** houden `exposdk:58.0.0`. Expo Go laadt enkel een update
 *   met een `exposdk`-runtime, en zonder die waarde kan niemand de preview nog op
 *   een iPhone openen. Zie `docs/architecture.md`.
 * - **De stores** (`APP_VARIANT=production`) krijgen de `fingerprint`-policy: een
 *   hash over de native kant. Een geïnstalleerde app uit de App Store of Play
 *   Store kunnen we niet vragen om te herinstalleren, dus mag een update daar
 *   enkel aankomen bij een build die ze aankan. Met `exposdk` zou elke update
 *   naar elke SDK 58-build gaan, ook een die de nodige native module niet heeft.
 *
 * `APP_VARIANT` staat in het profiel `production` van `eas.json` (voor `eas
 * build`) en als EAS-omgevingsvariabele in de omgeving `production` (voor `eas
 * update --environment production`). Beide moeten kloppen, anders krijgt een
 * update een andere runtime dan de build en komt ze nergens aan.
 *
 * **Het kanaal `production` staat hier en niet in de workflow** (17 december 2026). Een
 * build uit GitHub Actions (`release.yml`) heeft geen EAS om het kanaal in te zetten.
 * Tot dan schreef de workflow het vlak voor het bouwen in `app.json`; dat telt mee in de
 * fingerprint, en `eas update` zag het niet, dus geen enkele update kwam bij 1.7.3 aan.
 * Hier zien build en update dezelfde config. Om dezelfde reden zetten beide workflows
 * `VTK_FAMILY_CONTROLS=1`, net als de EAS-omgeving `production`: de vlag verandert de
 * config, ook voor Android.
 *
 * **`VTK_FAMILY_CONTROLS=1`** zet op iOS het slot op de andere apps in de build
 * (samen blokken). Dat vraagt een entitlement dat Apple eerst goedkeurt; zonder
 * goedkeuring faalt het ondertekenen. De widget staat er los van en zit er altijd
 * in. Zet je de vlag, zet ze dan op dezelfde plekken als `APP_VARIANT`. Zie
 * `docs/blokken-slot.md`.
 */
const familyControls = process.env.VTK_FAMILY_CONTROLS === '1';

/**
 * **`GOOGLE_MAPS_API_KEY`**: de kaart in de app (`StopMap.tsx`, december 2026) is op
 * Android Google Maps, en dat vraagt in een eigen build een sleutel (op iOS is het Apple
 * Maps, zonder sleutel). Zonder deze variabele opent het speldje op Android de kaart-app,
 * zoals vroeger. Zet ze als EAS-omgevingsvariabele in preview en production, zodat build
 * en update dezelfde `extra.androidMaps` zien.
 */
const mapsKey = process.env.GOOGLE_MAPS_API_KEY;

/**
 * **`VTK_WEB=1`**: de webversie op app.vtk.be (december 2026, `node scripts/web.mjs` en
 * `node scripts/web.mjs build`). Enkel dan staat `web` bij de platformen. Bewust niet in
 * `app.json`: de config hoort bij de fingerprint, en een `web`-sleutel daar gaf
 * iOS en Android een andere runtime dan de builds in de stores, zodat geen enkele
 * productie-update nog aankwam. Zie `docs/web.md`.
 */
const web = process.env.VTK_WEB === '1';

const production = process.env.APP_VARIANT === 'production';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: {
    ...config.ios,
    // De teller van samen blokken op het vergrendelscherm.
    infoPlist: { ...config.ios?.infoPlist, NSSupportsLiveActivities: true },
    entitlements: {
      ...config.ios?.entitlements,
      'com.apple.security.application-groups': ['group.be.vtk.app'],
      ...(familyControls ? { 'com.apple.developer.family-controls': true } : {}),
    },
  },
  plugins: [
    ...(config.plugins ?? []),
    ['@bacons/apple-targets', { match: familyControls ? '*' : 'StudyWidget' }],
    ['react-native-maps', mapsKey ? { androidGoogleMapsApiKey: mapsKey } : {}],
  ],
  extra: { ...config.extra, androidMaps: Boolean(mapsKey) },
  ...(web
    ? {
        platforms: [...(config.platforms ?? []), 'web'],
        web: { bundler: 'metro', output: 'single', favicon: './assets/favicon.png', name: 'VTK' },
      }
    : {}),
  runtimeVersion: production ? { policy: 'fingerprint' } : 'exposdk:58.0.0',
  ...(production
    ? {
        updates: {
          ...config.updates,
          requestHeaders: { ...config.updates?.requestHeaders, 'expo-channel-name': 'production' },
        },
      }
    : {}),
});
