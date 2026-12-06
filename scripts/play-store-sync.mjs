import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Synchroniseert API-ondersteunde Play Console instellingen vanuit `play-store/`
 * rechtstreeks via Google Play Android Publisher API v3 (zonder Fastlane of EAS):
 *
 * - `play-store/app-details.json` -> `edits.details.patch`
 * - `play-store/metadata/android/<locale>/*.txt` -> `edits.listings.update`
 * - `play-store/metadata/android/<locale>/images/...` -> `edits.images`
 *   (slaat lege afbeeldingenmappen over zodat live screenshots nooit gewist worden)
 * - `play-store/data-safety.csv` -> `POST /applications/{packageName}/dataSafety`
 *
 * Vereiste omgevingsvariabele: `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`.
 * Rechten in Play Console voor de serviceaccount:
 * - "Manage store presence" voor details, listings en images.
 * - "Manage policy related pages" (of Account admin) voor `dataSafety`.
 */

const PACKAGE_NAME = process.env.PACKAGE_NAME || 'be.vtk.app';
const PLAY_DIR = path.join(process.cwd(), 'play-store');
const META_DIR = path.join(PLAY_DIR, 'metadata', 'android');
const API_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3';
const UPLOAD_BASE = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3';

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const SYNC_LISTINGS = !args.has('--skip-listings');
const SYNC_DATA_SAFETY = !args.has('--skip-data-safety');

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: serviceAccount.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer
    .sign(serviceAccount.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const assertion = `${header}.${claim}.${signature}`;
  const res = await fetch(serviceAccount.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const payload = await res.json();
  if (!res.ok || !payload.access_token) {
    throw new Error(`OAuth token exchange failed (${res.status}): ${JSON.stringify(payload)}`);
  }
  return payload.access_token;
}

async function apiRequest(token, url, { method = 'GET', body, contentType } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  let requestBody = body;
  if (body !== undefined && !Buffer.isBuffer(body) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json; charset=utf-8';
    requestBody = JSON.stringify(body);
  } else if (contentType) {
    headers['Content-Type'] = contentType;
  }

  const res = await fetch(url, { method, headers, body: requestBody });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (!res.ok) {
    const err = new Error(`Play API ${method} ${url} failed (${res.status}): ${text}`);
    err.status = res.status;
    err.responseText = text;
    throw err;
  }
  return json;
}

function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort()
    .map((name) => path.join(dir, name));
}

function mimeFor(filePath) {
  return /\.png$/i.test(filePath) ? 'image/png' : 'image/jpeg';
}

async function syncStoreListingAndDetails(token) {
  const details = JSON.parse(fs.readFileSync(path.join(PLAY_DIR, 'app-details.json'), 'utf8'));
  const locales = fs
    .readdirSync(META_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (DRY_RUN) {
    console.log(`[dry-run] Would update edits.details for ${PACKAGE_NAME}:`, details);
    for (const locale of locales) {
      const imgDir = path.join(META_DIR, locale, 'images');
      const icon = fs.existsSync(path.join(imgDir, 'icon.png'));
      const fg = fs.existsSync(path.join(imgDir, 'featureGraphic.png'));
      const phoneCount = listImages(path.join(imgDir, 'phoneScreenshots')).length;
      const t7Count = listImages(path.join(imgDir, 'sevenInchScreenshots')).length;
      const t10Count = listImages(path.join(imgDir, 'tenInchScreenshots')).length;
      console.log(
        `[dry-run] Would update listing ${locale} (icon=${icon}, featureGraphic=${fg}, phone=${phoneCount}, tab7=${t7Count}, tab10=${t10Count})`,
      );
    }
    return;
  }

  const edit = await apiRequest(token, `${API_BASE}/applications/${PACKAGE_NAME}/edits`, {
    method: 'POST',
    body: {},
  });
  const editId = edit.id;
  console.log(`Created Play Console edit ${editId} for ${PACKAGE_NAME}`);

  await apiRequest(token, `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/details`, {
    method: 'PATCH',
    body: {
      defaultLanguage: details.defaultLanguage,
      contactEmail: details.contactEmail,
      contactWebsite: details.contactWebsite,
    },
  });
  console.log('Updated app details (edits.details).');

  for (const locale of locales) {
    const dir = path.join(META_DIR, locale);
    const title = fs.readFileSync(path.join(dir, 'title.txt'), 'utf8').trim();
    const shortDescription = fs.readFileSync(path.join(dir, 'short_description.txt'), 'utf8').trim();
    const fullDescription = fs.readFileSync(path.join(dir, 'full_description.txt'), 'utf8').trim();

    await apiRequest(
      token,
      `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/listings/${encodeURIComponent(locale)}`,
      {
        method: 'PUT',
        body: { language: locale, title, shortDescription, fullDescription },
      },
    );
    console.log(`Updated store listing text for ${locale}.`);

    const imgDir = path.join(dir, 'images');
    const singleImages = [
      { type: 'icon', file: path.join(imgDir, 'icon.png') },
      { type: 'featureGraphic', file: path.join(imgDir, 'featureGraphic.png') },
    ];
    for (const { type, file } of singleImages) {
      if (!fs.existsSync(file)) continue;
      await apiRequest(
        token,
        `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/listings/${encodeURIComponent(locale)}/${type}`,
        { method: 'DELETE' },
      );
      await apiRequest(
        token,
        `${UPLOAD_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/listings/${encodeURIComponent(locale)}/${type}?uploadType=media`,
        { method: 'POST', body: fs.readFileSync(file), contentType: mimeFor(file) },
      );
      console.log(`Uploaded ${locale}/${type}.`);
    }

    // Sla lege mappen altijd over zodat live screenshots in Play Console nooit gewist worden.
    for (const type of ['phoneScreenshots', 'sevenInchScreenshots', 'tenInchScreenshots']) {
      const files = listImages(path.join(imgDir, type));
      if (files.length === 0) {
        console.log(`Skipping ${locale}/${type} (empty directory, preserving live assets).`);
        continue;
      }
      await apiRequest(
        token,
        `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/listings/${encodeURIComponent(locale)}/${type}`,
        { method: 'DELETE' },
      );
      for (const shot of files) {
        await apiRequest(
          token,
          `${UPLOAD_BASE}/applications/${PACKAGE_NAME}/edits/${editId}/listings/${encodeURIComponent(locale)}/${type}?uploadType=media`,
          { method: 'POST', body: fs.readFileSync(shot), contentType: mimeFor(shot) },
        );
      }
      console.log(`Uploaded ${files.length} image(s) to ${locale}/${type}.`);
    }
  }

  try {
    await apiRequest(token, `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}:commit`, {
      method: 'POST',
    });
    console.log(`Committed Play Console edit ${editId}.`);
  } catch (err) {
    if (err.status === 400 && /changesNotSentForReview/i.test(err.responseText || '')) {
      console.log('Retrying commit with changesNotSentForReview=true (app currently in draft/review)...');
      await apiRequest(
        token,
        `${API_BASE}/applications/${PACKAGE_NAME}/edits/${editId}:commit?changesNotSentForReview=true`,
        { method: 'POST' },
      );
      console.log(`Committed Play Console edit ${editId} with changesNotSentForReview=true.`);
    } else {
      throw err;
    }
  }
}

async function syncDataSafety(token) {
  const csv = fs.readFileSync(path.join(PLAY_DIR, 'data-safety.csv'), 'utf8');
  if (DRY_RUN) {
    console.log(`[dry-run] Would POST ${csv.length} bytes of safetyLabels to /applications/${PACKAGE_NAME}/dataSafety`);
    return;
  }
  try {
    await apiRequest(token, `${API_BASE}/applications/${PACKAGE_NAME}/dataSafety`, {
      method: 'POST',
      body: { safetyLabels: csv },
    });
    console.log(`Synced play-store/data-safety.csv for ${PACKAGE_NAME}.`);
  } catch (err) {
    if (err.status === 403) {
      throw new Error(
        `Permission denied syncing Data Safety for ${PACKAGE_NAME}. Grant "Manage policy related pages" to the service account in Play Console -> Users and permissions.\n${err.message}`,
      );
    }
    throw err;
  }
}

async function main() {
  if (DRY_RUN) {
    if (SYNC_LISTINGS) await syncStoreListingAndDetails(null);
    if (SYNC_DATA_SAFETY) await syncDataSafety(null);
    return;
  }

  const rawSa = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!rawSa) {
    throw new Error('Missing GOOGLE_PLAY_SERVICE_ACCOUNT_JSON environment variable.');
  }
  const serviceAccount = JSON.parse(rawSa);
  const token = await getAccessToken(serviceAccount);

  if (SYNC_LISTINGS) await syncStoreListingAndDetails(token);
  if (SYNC_DATA_SAFETY) await syncDataSafety(token);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
