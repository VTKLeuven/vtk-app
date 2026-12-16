#if VTK_FAMILY_CONTROLS
import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings
import SwiftUI
import UIKit

/// De andere apps op slot met Screen Time.
///
/// Alles gaat op slot behalve wat je toelaat. Apple laat VTK zelf altijd open.
/// Elk slot krijgt een einde mee: `FocusMonitor` (een extensie die het systeem
/// wakker maakt) haalt het eraf op het moment dat de server de sessie sluit, ook
/// als de app dicht is. Lukt het plannen daarvan niet, dan komt er geen slot.
///
/// Bij een pomodoro krijgt elke ronde een eigen plan: op het begin gaat het slot aan,
/// op het einde af. Een ronde duurt minstens 25 minuten, en dat moet ook: iOS weigert
/// een plan korter dan een kwartier, dus een pauze van 5 minuten plannen kan niet.
enum FocusLock {
  static let storeName = ManagedSettingsStore.Name("blokken")
  static let activity = DeviceActivityName("blokken")
  static let roundPrefix = "blokken.ronde."
  /// Het systeem aanvaardt hoogstens twintig plannen per app.
  private static let maxRounds = 16
  /// Apple laat hoogstens zoveel uitzonderingen toe.
  static let maxAllowed = 50
  /// Korter plannen weigert het systeem.
  private static let minimumInterval: TimeInterval = 16 * 60

  private static var store: ManagedSettingsStore { ManagedSettingsStore(named: storeName) }
  private static var defaults: UserDefaults? { UserDefaults(suiteName: VtkFocusModule.group) }

  static var isAuthorized: Bool { AuthorizationCenter.shared.authorizationStatus == .approved }

  static func requestAuthorization() async -> Bool {
    do {
      try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
    } catch {
      return false
    }
    return isAuthorized
  }

  static var selection: FamilyActivitySelection {
    get {
      guard let data = defaults?.data(forKey: "allowedSelection"),
            let value = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data)
      else { return FamilyActivitySelection(includeEntireCategory: true) }
      return value
    }
    set { defaults?.set(try? JSONEncoder().encode(newValue), forKey: "allowedSelection") }
  }

  static var allowedTokens: Set<ApplicationToken> { Set(selection.applicationTokens.prefix(maxAllowed)) }

  /// De rondes van de pomodoro als `[begin, einde, ...]` in seconden; leeg = altijd op slot.
  private static var windows: [Double] { defaults?.array(forKey: "lockWindows") as? [Double] ?? [] }

  /// Pauze volgens de klok. Het systeem is op een halve minuut na op tijd.
  static func isBreak(_ windows: [Double], at now: Double) -> Bool {
    guard !windows.isEmpty else { return false }
    return !stride(from: 0, to: windows.count - 1, by: 2).contains { windows[$0] <= now && now < windows[$0 + 1] }
  }

  static var isLocked: Bool {
    let now = Date().timeIntervalSince1970
    guard isAuthorized, (defaults?.double(forKey: "lockUntil") ?? 0) > now else { return false }
    if store.shield.applicationCategories != nil || isBreak(windows, at: now) { return true }
    guard !windows.isEmpty else { return false }
    // Een ronde die het systeem te laat begon: nu alsnog. Het slot zelf viel niet weg.
    store.shield.applicationCategories = .all(except: allowedTokens)
    return true
  }

  /// Wanneer het slot vanzelf afliep (seconden), of 0. Wie de toestemming introk,
  /// krijgt 0: iOS zegt niet wanneer dat was.
  static var expiredAt: Double {
    let until = defaults?.double(forKey: "lockUntil") ?? 0
    return until <= Date().timeIntervalSince1970 ? until : 0
  }

  static func lock(until: Date, windows: [Double]) throws {
    guard isAuthorized else { throw FocusError.permission }
    try schedule(until: until)
    planRounds(windows)
    apply(windows)
  }

  static func extend(until: Date, windows: [Double]) {
    guard isLocked else { return }
    // Mislukt het, dan blijft de vorige grens staan: te vroeg open is beter dan te laat.
    try? schedule(until: until)
    planRounds(windows)
    apply(windows)
  }

  /// Wat er nu hoort: op slot, of open in een pauze.
  private static func apply(_ windows: [Double]) {
    if isBreak(windows, at: Date().timeIntervalSince1970) {
      store.clearAllSettings()
    } else {
      store.shield.applicationCategories = .all(except: allowedTokens)
    }
  }

  private static func planRounds(_ next: [Double]) {
    let known = windows
    // Twee levenstekens geven dezelfde rondes op een tel na; dan blijft alles staan.
    if known.count == next.count, zip(known, next).allSatisfy({ abs($0 - $1) < 5 }) { return }
    defaults?.set(next, forKey: "lockWindows")
    let center = DeviceActivityCenter()
    center.stopMonitoring(center.activities.filter { $0.rawValue.hasPrefix(roundPrefix) })
    let calendar = Calendar.current
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    for index in stride(from: 0, to: min(next.count - 1, maxRounds * 2), by: 2) {
      let end = Date(timeIntervalSince1970: next[index + 1])
      // Een ronde die afgeknipt is op het einde van de sessie, kan te kort zijn.
      let start = min(Date(timeIntervalSince1970: next[index]), end.addingTimeInterval(-minimumInterval))
      let plan = DeviceActivitySchedule(
        intervalStart: calendar.dateComponents(parts, from: start),
        intervalEnd: calendar.dateComponents(parts, from: end),
        repeats: false
      )
      // Mislukt er een, dan zet de app het slot terug zodra ze opengaat (`isLocked`).
      try? center.startMonitoring(DeviceActivityName(roundPrefix + String(index / 2)), during: plan)
    }
  }

  static func unlock() {
    store.clearAllSettings()
    defaults?.removeObject(forKey: "lockUntil")
    defaults?.removeObject(forKey: "lockWindows")
    let center = DeviceActivityCenter()
    center.stopMonitoring(center.activities.filter { $0 == activity || $0.rawValue.hasPrefix(roundPrefix) })
  }

  private static func schedule(until: Date) throws {
    let previous = defaults?.object(forKey: "lockUntil")
    // Eerst de grens, dan het plannen: opnieuw plannen kan `intervalDidEnd` van het
    // vorige plan uitlokken, en de extensie kijkt naar deze waarde.
    defaults?.set(until.timeIntervalSince1970, forKey: "lockUntil")
    let start = min(Date(), until.addingTimeInterval(-minimumInterval))
    let parts: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let calendar = Calendar.current
    let plan = DeviceActivitySchedule(
      intervalStart: calendar.dateComponents(parts, from: start),
      intervalEnd: calendar.dateComponents(parts, from: until),
      repeats: false
    )
    let center = DeviceActivityCenter()
    do {
      do {
        try center.startMonitoring(activity, during: plan)
      } catch DeviceActivityCenter.MonitoringError.excessiveActivities {
        // Plannen die bleven hangen: alles weg en opnieuw. De rondes plant `planRounds`
        // daarna opnieuw, omdat hun bewaarde tijden ook weg zijn.
        center.stopMonitoring()
        defaults?.removeObject(forKey: "lockWindows")
        try center.startMonitoring(activity, during: plan)
      }
    } catch {
      defaults?.set(previous, forKey: "lockUntil")
      // Een naam in plaats van een nummer: de app toont ze en telt ze (feedback 34).
      throw FocusError.schedule(String(describing: error))
    }
  }
}

enum FocusError: LocalizedError {
  case permission
  case schedule(String)

  var errorDescription: String? {
    switch self {
    case .permission: return "PERMISSION"
    case .schedule(let reason): return "SCHEDULE:\(reason)"
    }
  }
}

/// Het keuzevenster van Apple, met een knop om te bewaren.
enum FocusPicker {
  @MainActor
  static func present(from presenter: UIViewController, title: String, done: String, finish: @escaping (Int) -> Void) {
    var host: UIViewController?
    let view = FocusPickerView(title: title, done: done, selection: FocusLock.selection) { selection in
      FocusLock.selection = selection
      host?.dismiss(animated: true) {
        host = nil
        finish(selection.applicationTokens.count)
      }
    }
    let controller = UIHostingController(rootView: view)
    // Wegvegen zou de belofte aan de JS-kant nooit beantwoorden.
    controller.isModalInPresentation = true
    host = controller
    presenter.present(controller, animated: true)
  }
}

private struct FocusPickerView: View {
  let title: String
  let done: String
  @State var selection: FamilyActivitySelection
  let onDone: (FamilyActivitySelection) -> Void

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .confirmationAction) {
            Button(done) { onDone(selection) }
          }
        }
    }
    .navigationViewStyle(.stack)
  }
}
#endif
