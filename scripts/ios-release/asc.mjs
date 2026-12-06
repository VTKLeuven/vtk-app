#!/usr/bin/env node
/**
 * App Store Connect, zonder EAS en zonder fastlane: het buildnummer, de
 * provisioning profiles en het distributiecertificaat voor een iOS-build op een
 * runner van GitHub Actions (`.github/workflows/ios-release.yml`).
 *
 * De sleutel is een API-sleutel van App Store Connect (Users and Access ›
 * Integrations › Team Keys) met de rol Admin: enkel die mag certificaten en
 * profielen maken. Ze komt uit de omgeving:
 *
 *   ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (de inhoud van AuthKey_<id>.p8)
 *
 * Commando's:
 *
 *   next-build-number <bundleId>
 *       Het hoogste buildnummer dat App Store Connect van de app kent, plus één.
 *   profiles <certSerial> <out.json> <bundleId>...
 *       Per bundle ID een actief App Store-profiel met dit certificaat, en maakt er
 *       een aan als het ontbreekt. Installeert ze en schrijft
 *       { teamId, profiles: { <bundleId>: { uuid, name } } } naar out.json.
 *   create-cert <key.pem> <out.cer>
 *       Een nieuw Apple Distribution-certificaat bij een bestaande private key.
 *       Enkel voor `setup.sh`, één keer.
 *
 * Zie `scripts/ios-release/README.md`.
 */
import { Buffer } from 'node:buffer';
import { createPrivateKey, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const API = 'https://api.appstoreconnect.apple.com';

function need(name, value) {
  if (!value) throw new Error(`${name} ontbreekt in de omgeving.`);
  return value;
}

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

/** Een JWT van twintig minuten, ES256, zoals App Store Connect het vraagt. */
function token() {
  const keyId = need('ASC_KEY_ID', process.env.ASC_KEY_ID);
  const issuer = need('ASC_ISSUER_ID', process.env.ASC_ISSUER_ID);
  const key = createPrivateKey(need('ASC_KEY_P8', process.env.ASC_KEY_P8).replace(/\\n/g, '\n'));
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iss: issuer, iat: now, exp: now + 20 * 60, aud: 'appstoreconnect-v1' }));
  const signature = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${signature.toString('base64url')}`;
}

async function api(path, init = {}) {
  const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

/** Alle pagina's van een lijst, via `links.next`. */
async function all(path) {
  const data = [];
  const included = [];
  let next = path;
  while (next) {
    const page = await api(next);
    data.push(...page.data);
    included.push(...(page.included ?? []));
    next = page.links?.next ?? null;
  }
  return { data, included };
}

async function appId(bundleId) {
  const { data } = await api(`/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=200`);
  const app = data.find((a) => a.attributes.bundleId === bundleId);
  if (!app) throw new Error(`Geen app met bundle ID ${bundleId} in App Store Connect.`);
  return app.id;
}

async function nextBuildNumber(bundleId) {
  const id = await appId(bundleId);
  const { data } = await all(`/v1/builds?filter[app]=${id}&fields[builds]=version&limit=200`);
  const highest = data.reduce((max, b) => {
    const n = Number.parseInt(b.attributes.version, 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  return highest + 1;
}

function normSerial(serial) {
  return serial.replace(/[^0-9a-f]/gi, '').replace(/^0+/, '').toUpperCase();
}

async function certificateId(serial) {
  const { data } = await all('/v1/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=200');
  const cert = data.find((c) => normSerial(c.attributes.serialNumber) === normSerial(serial));
  if (!cert) {
    throw new Error(
      `Het certificaat met serienummer ${serial} staat niet (meer) in het account. Is het ingetrokken? Draai dan scripts/ios-release/setup.sh opnieuw.`,
    );
  }
  return cert.id;
}

async function bundle(identifier) {
  const { data } = await all(`/v1/bundleIds?filter[identifier]=${encodeURIComponent(identifier)}&filter[platform]=IOS&limit=200`);
  const found = data.find((b) => b.attributes.identifier === identifier);
  if (!found) {
    throw new Error(`Bundle ID ${identifier} bestaat niet bij Apple. Maak ze aan met haar capabilities (developer.apple.com › Identifiers).`);
  }
  return found;
}

/** Leest UUID en naam uit een .mobileprovision (een CMS-envelop rond een plist). */
function profileInfo(file) {
  const plist = execFileSync('security', ['cms', '-D', '-i', file]);
  const read = (key) => execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${key}`, '/dev/stdin'], { input: plist }).toString().trim();
  return { uuid: read('UUID'), name: read('Name') };
}

function install(content) {
  const tmp = join(tmpdir(), `profile-${Date.now()}-${Math.random().toString(36).slice(2)}.mobileprovision`);
  writeFileSync(tmp, Buffer.from(content, 'base64'));
  const info = profileInfo(tmp);
  // Xcode 16 en later lezen de tweede map, oudere de eerste.
  for (const dir of [
    join(homedir(), 'Library/MobileDevice/Provisioning Profiles'),
    join(homedir(), 'Library/Developer/Xcode/UserData/Provisioning Profiles'),
  ]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${info.uuid}.mobileprovision`), Buffer.from(content, 'base64'));
  }
  return info;
}

async function profiles(serial, out, bundleIds) {
  const certId = await certificateId(serial);
  const { data } = await all(
    '/v1/profiles?filter[profileType]=IOS_APP_STORE&filter[profileState]=ACTIVE&include=bundleId,certificates&limit[certificates]=50&limit=200',
  );

  const result = { teamId: null, profiles: {} };
  for (const identifier of bundleIds) {
    const b = await bundle(identifier);
    result.teamId ??= b.attributes.seedId;
    const now = Date.now();
    const existing = data.find((p) => {
      if (p.relationships.bundleId.data?.id !== b.id) return false;
      if (!p.relationships.certificates.data?.some((c) => c.id === certId)) return false;
      // Een profiel dat binnen een week vervalt, laten we liggen.
      return new Date(p.attributes.expirationDate).getTime() > now + 7 * 24 * 3600 * 1000;
    });
    let content = existing?.attributes.profileContent;
    if (!content) {
      const created = await api('/v1/profiles', {
        method: 'POST',
        body: JSON.stringify({
          data: {
            type: 'profiles',
            attributes: { name: `GitHub ${identifier} ${new Date().toISOString().slice(0, 10)}`, profileType: 'IOS_APP_STORE' },
            relationships: {
              bundleId: { data: { type: 'bundleIds', id: b.id } },
              certificates: { data: [{ type: 'certificates', id: certId }] },
            },
          },
        }),
      });
      content = created.data.attributes.profileContent;
      console.error(`Nieuw profiel voor ${identifier}.`);
    }
    result.profiles[identifier] = install(content);
    console.error(`${identifier}: ${result.profiles[identifier].name} (${result.profiles[identifier].uuid})`);
  }
  writeFileSync(out, JSON.stringify(result, null, 2));
}

async function createCert(keyPem, out) {
  const csr = execFileSync('openssl', ['req', '-new', '-key', keyPem, '-subj', '/CN=VTK GitHub Actions/C=BE', '-outform', 'DER']);
  const created = await api('/v1/certificates', {
    method: 'POST',
    body: JSON.stringify({
      data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: csr.toString('base64') } },
    }),
  });
  writeFileSync(out, Buffer.from(created.data.attributes.certificateContent, 'base64'));
  console.error(`Certificaat ${created.data.attributes.serialNumber}, geldig tot ${created.data.attributes.expirationDate}.`);
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'next-build-number' && args.length === 1) {
    console.log(await nextBuildNumber(args[0]));
  } else if (command === 'profiles' && args.length >= 3) {
    await profiles(args[0], args[1], args.slice(2));
  } else if (command === 'create-cert' && args.length === 2) {
    await createCert(args[0], args[1]);
  } else {
    console.error('Gebruik: asc.mjs next-build-number <bundleId> | profiles <certSerial> <out.json> <bundleId>... | create-cert <key.pem> <out.cer>');
    process.exit(2);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
