import { API_BASE, apiRequest, getAccessToken } from './play-api.mjs';

/**
 * Het volgende versionCode voor Android: het hoogste dat Google Play kent, plus één.
 *
 * Tot december 2026 was het `ANDROID_BASE_VERSION_CODE` plus het runnummer van de
 * workflow, en EAS telde apart. Die twee liepen uiteen, en Google weigerde een upload
 * met "Version code 26 has already been used". Google Play zelf weet welke al gebruikt
 * zijn: elke bundle die ooit opgeladen werd, en wat er op een track staat.
 *
 * Gebruik: `node scripts/play-version-code.mjs [minimum]`, met
 * `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` in de omgeving. Schrijft enkel het getal.
 */

const PACKAGE_NAME = process.env.PACKAGE_NAME || 'be.vtk.app';

async function main() {
  const raw = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON ontbreekt.');
  const minimum = Number(process.argv[2] ?? 0);
  const token = await getAccessToken(JSON.parse(raw));
  const app = `${API_BASE}/applications/${PACKAGE_NAME}`;

  // Lezen gaat via een edit; die gooien we daarna weg, er verandert niets.
  const edit = await apiRequest(token, `${app}/edits`, { method: 'POST', body: {} });
  const codes = [];
  try {
    const bundles = await apiRequest(token, `${app}/edits/${edit.id}/bundles`);
    for (const bundle of bundles?.bundles ?? []) codes.push(Number(bundle.versionCode));
    const tracks = await apiRequest(token, `${app}/edits/${edit.id}/tracks`);
    for (const track of tracks?.tracks ?? []) {
      for (const release of track.releases ?? []) {
        for (const code of release.versionCodes ?? []) codes.push(Number(code));
      }
    }
  } finally {
    await apiRequest(token, `${app}/edits/${edit.id}`, { method: 'DELETE' }).catch(() => {});
  }

  const highest = Math.max(minimum, ...codes.filter(Number.isInteger));
  console.error(`Hoogste versionCode in Google Play: ${highest} (${codes.length} gevonden).`);
  console.log(highest + 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
