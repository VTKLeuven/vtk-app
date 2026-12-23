import * as Linking from 'expo-linking';

import { clearPref, getPref, setPref } from '../src/storage';

const LAST_LINK_PREF = 'last_initial_link';

/**
 * Voorkomt dat een eerder geopende deeplink (zoals een vriendenlink) bij elke
 * volgende start opnieuw opent.
 *
 * Zowel op iOS (`ExpoLinkingRegistry.shared.initialURL`) als op Android (de
 * `Intent` op `MainActivity`) blijft de laatst geopende URL bewaard. Bij een
 * herstart uit Recents (Android) of een herlaadbeurt van `expo-updates`
 * (`Updates.reloadAsync`) krijgt `expo-router` daardoor telkens opnieuw diezelfde
 * begin-URL.
 *
 * We onthouden de laatst behandelde URL en wissen `initialURL` op native niveau.
 * Komt dezelfde URL daarna opnieuw als `initial: true` binnen, dan sturen we naar
 * Home (`/`). Een gewone start zonder deeplink wist het geheugen weer, en een
 * link terwijl de app al open staat (`initial: false`) gaat altijd door.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (isRootPath(path)) {
    if (initial) clearPref(LAST_LINK_PREF);
    return path;
  }

  Linking.clearInitialURL();

  if (initial && getPref(LAST_LINK_PREF) === path) {
    return '/';
  }

  setPref(LAST_LINK_PREF, path);
  return path;
}

function isRootPath(url: string): boolean {
  if (!url || url === '/') return true;
  const expoMarker = url.indexOf('/--/');
  if (expoMarker !== -1) {
    const rest = url.slice(expoMarker + 4);
    return rest === '' || rest === '/';
  }
  try {
    const parsed = new URL(url);
    const hasHost = parsed.hostname.length > 0;
    const hasPath = parsed.pathname.replace(/^\/+/, '').length > 0;
    const hasQuery = parsed.search.length > 0;
    return !hasHost && !hasPath && !hasQuery;
  } catch {
    return url.replace(/^\/+/, '') === '';
  }
}
