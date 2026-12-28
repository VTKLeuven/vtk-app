import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

/// Haalt het slot eraf op het moment dat de server de sessie sluit, en zet het bij een
/// pomodoro af en aan tussen de rondes, ook als de app dicht is. Een minuut na elk slot
/// kijkt het nog eens (`blokken.controle`) en zet het terug als het weg is. De namen horen
/// gelijk te lopen met `FocusLock.swift`.
class FocusMonitor: DeviceActivityMonitor {
  /// Het systeem belt soms iets te vroeg; kijk dus naar wat er zo meteen hoort.
  private static let margin: TimeInterval = 30

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    apply()
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    apply()
  }

  /// Telkens uit de bewaarde tijden, en niet uit welk plan er belde: opnieuw plannen
  /// kan ook het einde van het vorige plan uitlokken.
  private func apply() {
    let defaults = UserDefaults(suiteName: "group.be.vtk.app")
    let store = ManagedSettingsStore(named: ManagedSettingsStore.Name("blokken"))
    let soon = Date().timeIntervalSince1970 + Self.margin
    let until = defaults?.double(forKey: "lockUntil") ?? 0
    // Enkel het scherm, geen `clearAllSettings`: dat werkt in een ander proces na en kon
    // een slot van vlak daarna wegvegen (intake #54).
    guard until > soon else {
      // `lockUntil` blijft staan: de app leest eruit tot wanneer het slot er stond.
      store.shield.applicationCategories = nil
      return
    }
    let windows = defaults?.array(forKey: "lockWindows") as? [Double] ?? []
    let round = stride(from: 0, to: windows.count - 1, by: 2).contains { windows[$0] <= soon && soon < windows[$0 + 1] }
    if !windows.isEmpty && !round {
      store.shield.applicationCategories = nil
      return
    }
    var allowed = Set<ApplicationToken>()
    if let data = defaults?.data(forKey: "allowedSelection"),
       let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
      allowed = Set(selection.applicationTokens.prefix(50))
    }
    store.shield.applicationCategories = .all(except: allowed)
  }
}
