/**
 * De widget van samen blokken op het startscherm van een iPhone, en de teller op het
 * vergrendelscherm (`StudyLiveActivity.swift`). De tegenhanger
 * op Android staat in `modules/vtk-focus/android`. Zie `docs/blokken-slot.md`.
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'StudyWidget',
  displayName: 'Samen blokken',
  bundleIdentifier: '.StudyWidget',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit'],
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
