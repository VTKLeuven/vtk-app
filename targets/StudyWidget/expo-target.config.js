/**
 * De widgets van samen blokken op een iPhone: je werf (`StudyWidget.swift`, ook op het
 * vergrendelscherm), je stad (`CityWidget.swift`) en de teller met je werf als Live Activity
 * (`StudyLiveActivity.swift`). Sinds december 2026 ook je lessen (`LessonsWidget.swift`). De beelden tekent de app (`src/blokken/widget.ts`). De
 * tegenhanger op Android staat in `modules/vtk-focus/android`. Zie `docs/blokken-slot.md`.
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'widget',
  name: 'StudyWidget',
  displayName: 'Samen blokken',
  bundleIdentifier: '.StudyWidget',
  deploymentTarget: '16.4',
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit', 'ImageIO'],
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
