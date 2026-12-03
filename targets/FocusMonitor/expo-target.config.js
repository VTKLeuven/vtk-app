/**
 * Enkel in een build met VTK_FAMILY_CONTROLS=1 (`app.config.ts`). Zie
 * `docs/blokken-slot.md`. De bundle ID hoort gelijk te lopen met de aanvraag bij Apple.
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'device-activity-monitor',
  name: 'FocusMonitor',
  bundleIdentifier: '.FocusMonitor',
  deploymentTarget: '16.4',
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
