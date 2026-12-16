import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';

/**
 * De Google Play Android Publisher API v3 met een serviceaccount, zonder
 * bibliotheek: een token halen en een verzoek doen. Dezelfde code als in
 * `play-store-sync.mjs`; die importeert dit (nog) niet, omdat een wijziging daaraan
 * op `main` meteen de Play Console synchroniseert.
 */

export const API_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3';

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export async function getAccessToken(serviceAccount) {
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

export async function apiRequest(token, url, { method = 'GET', body, contentType } = {}) {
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
