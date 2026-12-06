#!/usr/bin/env node
/**
 * Zet in het Xcode-project dat `expo prebuild` maakte elk doel (de app en haar
 * extensies) op handmatig ondertekenen, met het App Store-profiel van zijn bundle
 * ID. Automatisch ondertekenen vraagt op een runner een ontwikkelcertificaat en
 * een geregistreerd toestel; dit niet.
 *
 *   node signing.cjs bundle-ids <project.xcodeproj>
 *       de bundle ID's van alle doelen, één per regel
 *   node signing.cjs apply <project.xcodeproj> <profiles.json>
 *       profiles.json komt van `asc.mjs profiles`
 *
 * Gebruikt het pakket `xcode`, dat Expo zelf al meebrengt (via
 * `@expo/config-plugins`). Zie README.md.
 */
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const xcode = require(require.resolve('xcode', { paths: [process.cwd()] }));

const [command, projectPath, profilesPath] = process.argv.slice(2);
const usage = 'Gebruik: node signing.cjs bundle-ids <project.xcodeproj> | apply <project.xcodeproj> <profiles.json>';
if (!projectPath || !['bundle-ids', 'apply'].includes(command) || (command === 'apply' && !profilesPath)) {
  console.error(usage);
  process.exit(2);
}

const pbxPath = join(projectPath, 'project.pbxproj');
const project = xcode.project(pbxPath);
project.parseSync();

const unquote = (value) => (typeof value === 'string' ? value.replace(/^"(.*)"$/, '$1') : value);
const objects = project.hash.project.objects;
const configs = objects.XCBuildConfiguration;
const lists = objects.XCConfigurationList;

/** Per doel zijn Release-configuratie. */
const targets = Object.entries(objects.PBXNativeTarget)
  .filter(([key]) => !key.endsWith('_comment'))
  .map(([uuid, target]) => {
    const list = lists[target.buildConfigurationList];
    const release = list.buildConfigurations
      .map((ref) => configs[ref.value])
      .find((config) => unquote(config.name) === 'Release');
    return { uuid, name: unquote(target.name), settings: release?.buildSettings };
  })
  .filter((target) => target.settings?.PRODUCT_BUNDLE_IDENTIFIER);

if (command === 'bundle-ids') {
  console.log([...new Set(targets.map((t) => unquote(t.settings.PRODUCT_BUNDLE_IDENTIFIER)))].join('\n'));
  process.exit(0);
}

const { teamId, profiles } = JSON.parse(readFileSync(profilesPath, 'utf8'));
const attributes = project.getFirstProject().firstProject.attributes;
attributes.TargetAttributes ??= {};
const missing = [];

for (const target of targets) {
  const bundleId = unquote(target.settings.PRODUCT_BUNDLE_IDENTIFIER);
  const profile = profiles[bundleId];
  if (!profile) {
    missing.push(`${target.name} (${bundleId})`);
    continue;
  }
  const s = target.settings;
  s.CODE_SIGN_STYLE = 'Manual';
  s.DEVELOPMENT_TEAM = teamId;
  s.CODE_SIGN_IDENTITY = '"Apple Distribution"';
  s['"CODE_SIGN_IDENTITY[sdk=iphoneos*]"'] = '"Apple Distribution"';
  s.PROVISIONING_PROFILE_SPECIFIER = `"${profile.name}"`;
  delete s.PROVISIONING_PROFILE;
  const attrs = (attributes.TargetAttributes[target.uuid] ??= {});
  attrs.ProvisioningStyle = 'Manual';
  attrs.DevelopmentTeam = teamId;
  console.log(`${target.name}: ${bundleId} -> ${profile.name}`);
}

writeFileSync(pbxPath, project.writeSync());
if (missing.length) {
  console.error(`Geen profiel voor: ${missing.join(', ')}. Geef hun bundle ID mee aan asc.mjs profiles.`);
  process.exit(1);
}
