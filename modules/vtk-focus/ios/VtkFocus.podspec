# Zonder VTK_FAMILY_CONTROLS=1 zit er geen regel Screen Time-code in de build. Zo
# kan een gewone release door zolang Apple het entitlement niet goedkeurde.
family_controls = ENV['VTK_FAMILY_CONTROLS'] == '1'

Pod::Spec.new do |s|
  s.name           = 'VtkFocus'
  s.version        = '1.0.0'
  s.summary        = 'De widgets van samen blokken, en de andere apps op slot.'
  s.description    = 'Deelt de teller met de widget en zet met Screen Time de andere apps op slot.'
  s.author         = 'VTK Leuven'
  s.homepage       = 'https://vtk.be'
  s.license        = { :type => 'Proprietary' }
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # ImageIO en UniformTypeIdentifiers: de beelden van de widgets (`WidgetArt.swift`).
  widget = ['ActivityKit', 'WidgetKit', 'ImageIO', 'UniformTypeIdentifiers']
  s.frameworks = family_controls ? widget + ['SwiftUI', 'FamilyControls', 'ManagedSettings', 'DeviceActivity'] : widget

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' => family_controls ? '$(inherited) VTK_FAMILY_CONTROLS' : '$(inherited)'
  }
end
