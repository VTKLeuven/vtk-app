import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Valideert alle Google Play Console Config-as-Code bestanden onder `play-store/`:
 * - Tekstlimieten (title <= 30, short_description <= 80, full_description <= 4000,
 *   whatsnew-* <= 500, App Access blok <= 500).
 * - Afbeeldingen (icon 512x512, featureGraphic 1024x500 RGB zonder alfakanaal,
 *   screenshots met verhouding <= 2:1 en PNG/JPEG afmetingen binnen Play-limieten).
 * - `app-details.json` en `data-safety.csv` structuur + consistentie met `app.json`.
 */

const ROOT = process.cwd();
const PLAY_DIR = path.join(ROOT, 'play-store');
const META_DIR = path.join(PLAY_DIR, 'metadata', 'android');
const WHATSNEW_DIR = path.join(PLAY_DIR, 'whatsnew');

const errors = [];
const info = [];

function fail(message) {
  errors.push(message);
}

function readTrimmed(filePath) {
  return fs.readFileSync(filePath, 'utf8').trim();
}

/** Leest breedte, hoogte en kleurtype rechtstreeks uit de PNG IHDR-header. */
function readPngInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 26 || !buf.subarray(0, 8).equals(sig)) {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf.readUInt8(24);
  const colorType = buf.readUInt8(25);
  // PNG color types with alpha: 4 (grayscale+alpha), 6 (RGBA)
  const hasAlpha = colorType === 4 || colorType === 6;
  return { width, height, bitDepth, colorType, hasAlpha };
}

function listImages(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /\.(png|jpe?g)$/i.test(name))
    .sort()
    .map((name) => path.join(dir, name));
}

// 1. app-details.json
const appDetailsPath = path.join(PLAY_DIR, 'app-details.json');
if (!fs.existsSync(appDetailsPath)) {
  fail('Missing play-store/app-details.json');
} else {
  try {
    const details = JSON.parse(fs.readFileSync(appDetailsPath, 'utf8'));
    if (!details.defaultLanguage || typeof details.defaultLanguage !== 'string') {
      fail('app-details.json: missing defaultLanguage');
    }
    if (!details.contactEmail || !details.contactEmail.includes('@')) {
      fail('app-details.json: invalid contactEmail');
    }
    if (!details.contactWebsite || !/^https:\/\//.test(details.contactWebsite)) {
      fail('app-details.json: contactWebsite must be an https:// URL');
    }
    info.push(`app-details.json: OK (${details.defaultLanguage}, ${details.contactEmail})`);
  } catch (err) {
    fail(`app-details.json: invalid JSON (${err.message})`);
  }
}

// 2. Store listings & images
if (!fs.existsSync(META_DIR)) {
  fail('Missing play-store/metadata/android directory');
} else {
  const locales = fs
    .readdirSync(META_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (locales.length === 0) {
    fail('No locale directories found under play-store/metadata/android/');
  }

  for (const locale of locales) {
    const dir = path.join(META_DIR, locale);
    const checks = [
      { file: 'title.txt', max: 30 },
      { file: 'short_description.txt', max: 80 },
      { file: 'full_description.txt', max: 4000 },
    ];
    for (const { file, max } of checks) {
      const fullPath = path.join(dir, file);
      if (!fs.existsSync(fullPath)) {
        fail(`${locale}/${file}: file missing`);
        continue;
      }
      const text = readTrimmed(fullPath);
      const len = [...text].length;
      if (len === 0) fail(`${locale}/${file}: empty`);
      else if (len > max) fail(`${locale}/${file}: ${len} chars exceeds Play limit of ${max}`);
      else info.push(`${locale}/${file}: ${len}/${max} chars`);

      if (/apple\s+wallet/i.test(text)) {
        fail(`${locale}/${file}: must not mention Apple Wallet on Google Play`);
      }
    }

    const imgDir = path.join(dir, 'images');
    const iconPath = path.join(imgDir, 'icon.png');
    if (fs.existsSync(iconPath)) {
      const png = readPngInfo(iconPath);
      if (!png) fail(`${locale}/images/icon.png: not a valid PNG`);
      else if (png.width !== 512 || png.height !== 512) {
        fail(`${locale}/images/icon.png: ${png.width}x${png.height}, expected 512x512`);
      } else {
        info.push(`${locale}/images/icon.png: ${png.width}x${png.height} PNG`);
      }
    }

    const fgPath = path.join(imgDir, 'featureGraphic.png');
    if (fs.existsSync(fgPath)) {
      const png = readPngInfo(fgPath);
      if (!png) fail(`${locale}/images/featureGraphic.png: not a valid PNG`);
      else if (png.width !== 1024 || png.height !== 500) {
        fail(`${locale}/images/featureGraphic.png: ${png.width}x${png.height}, expected 1024x500`);
      } else if (png.hasAlpha) {
        fail(`${locale}/images/featureGraphic.png: must be RGB without alpha channel (colorType=${png.colorType})`);
      } else {
        info.push(`${locale}/images/featureGraphic.png: ${png.width}x${png.height} RGB PNG`);
      }
    }

    for (const bucket of ['phoneScreenshots', 'sevenInchScreenshots', 'tenInchScreenshots']) {
      const files = listImages(path.join(imgDir, bucket));
      if (files.length === 0) continue;
      if (files.length > 8) {
        fail(`${locale}/images/${bucket}: ${files.length} images exceeds Play limit of 8`);
      }
      for (const shot of files) {
        const png = readPngInfo(shot);
        const rel = path.relative(PLAY_DIR, shot);
        if (!png) {
          fail(`${rel}: expected valid PNG`);
          continue;
        }
        const shortSide = Math.min(png.width, png.height);
        const longSide = Math.max(png.width, png.height);
        const ratio = longSide / shortSide;
        if (shortSide < 320 || longSide > 3840) {
          fail(`${rel}: ${png.width}x${png.height} outside Play bounds (320..3840 px)`);
        } else if (ratio > 2.0) {
          fail(`${rel}: aspect ratio ${ratio.toFixed(3)}:1 exceeds Play 2:1 limit (${png.width}x${png.height})`);
        }
      }
      info.push(`${locale}/images/${bucket}: ${files.length} screenshot(s) validated`);
    }
  }
}

// 3. Release notes (whatsnew/whatsnew-<locale>)
if (!fs.existsSync(WHATSNEW_DIR)) {
  fail('Missing play-store/whatsnew directory');
} else {
  const files = fs
    .readdirSync(WHATSNEW_DIR)
    .filter((name) => name.startsWith('whatsnew-'))
    .sort();
  if (files.length === 0) {
    fail('No whatsnew-<locale> files found under play-store/whatsnew/');
  }
  for (const name of files) {
    if (name.includes('.')) {
      fail(`whatsnew/${name}: must not have a file extension (r0adkll/upload-google-play expects whatsnew-<LOCALE>)`);
    }
    const text = readTrimmed(path.join(WHATSNEW_DIR, name));
    const len = [...text].length;
    if (len === 0) fail(`whatsnew/${name}: empty`);
    else if (len > 500) fail(`whatsnew/${name}: ${len} chars exceeds Play limit of 500`);
    else info.push(`whatsnew/${name}: ${len}/500 chars`);
    if (/apple\s+wallet/i.test(text)) {
      fail(`whatsnew/${name}: must not mention Apple Wallet on Google Play`);
    }
  }
}

// 4. console-settings.md App Access <= 500 chars
const consoleSettingsPath = path.join(PLAY_DIR, 'console-settings.md');
if (!fs.existsSync(consoleSettingsPath)) {
  fail('Missing play-store/console-settings.md');
} else {
  const md = fs.readFileSync(consoleSettingsPath, 'utf8');
  const match = md.match(/<!--\s*APP_ACCESS_START\s*-->[\s\S]*?```[^\n]*\n([\s\S]*?)\n```[\s\S]*?<!--\s*APP_ACCESS_END\s*-->/);
  if (!match) {
    fail('console-settings.md: missing <!-- APP_ACCESS_START --> fenced text block <!-- APP_ACCESS_END -->');
  } else {
    const appAccessText = match[1].trim();
    const len = [...appAccessText].length;
    if (len === 0) fail('console-settings.md: App Access block is empty');
    else if (len > 500) fail(`console-settings.md: App Access block is ${len} chars, exceeds Play limit of 500`);
    else info.push(`console-settings.md App Access: ${len}/500 chars`);
  }
}

// 5. data-safety.csv consistency
const dataSafetyPath = path.join(PLAY_DIR, 'data-safety.csv');
if (!fs.existsSync(dataSafetyPath)) {
  fail('Missing play-store/data-safety.csv');
} else {
  const raw = fs.readFileSync(dataSafetyPath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((line) => line.length > 0);
  if (lines.length < 20 || !lines[0].startsWith('Question ID (machine readable),')) {
    fail('data-safety.csv: invalid Google Play Data Safety CSV header or truncated file');
  } else {
    const hasLine = (prefix) => lines.some((l) => l.startsWith(prefix));
    if (!hasLine('PSL_DATA_COLLECTION_COLLECTS_PERSONAL_DATA,,true,')) {
      fail('data-safety.csv: PSL_DATA_COLLECTION_COLLECTS_PERSONAL_DATA must be true');
    }
    if (!hasLine('PSL_DATA_COLLECTION_ENCRYPTED_IN_TRANSIT,,true,')) {
      fail('data-safety.csv: PSL_DATA_COLLECTION_ENCRYPTED_IN_TRANSIT must be true');
    }

    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    const hasLocationPlugin = (appJson.expo.plugins || []).some((p) =>
      Array.isArray(p) ? p[0] === 'expo-location' : p === 'expo-location',
    );
    const declaresApprox = hasLine('PSL_DATA_TYPES_LOCATION,PSL_APPROX_LOCATION,true,');
    const declaresPrecise = hasLine('PSL_DATA_TYPES_LOCATION,PSL_PRECISE_LOCATION,true,');
    if (hasLocationPlugin && (!declaresApprox || !declaresPrecise)) {
      fail('data-safety.csv: expo-location is enabled in app.json, so location rows must align with Branch B');
    }
    if (!hasLocationPlugin && (declaresApprox || declaresPrecise)) {
      fail('data-safety.csv: expo-location is absent in app.json, so location rows should be cleared');
    }
    info.push(`data-safety.csv: OK (${lines.length} rows, location=${hasLocationPlugin ? 'Branch B foreground' : 'Branch A none'})`);
  }
}

for (const line of info) console.log(`OK  ${line}`);
if (errors.length > 0) {
  console.error('\nPlay Store validation failed:');
  for (const err of errors) console.error(`ERR ${err}`);
  process.exit(1);
}
console.log('\nAll Play Store metadata and compliance checks passed.');
