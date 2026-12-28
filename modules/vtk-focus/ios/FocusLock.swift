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
///
/// **Wat er hoort, staat in de app group, niet in de plannen** (intake #54, 21 december
/// 2026: na pauzeren en hervatten bleven de apps open). Ontgrendelen wist enkel `lockUntil`
/// en het scherm, en stopt geen plan meer: `stopMonitoring` wekt `FocusMonitor` later nog
/// eens, en kwam die oproep na het hervatten aan, dan veegde ze het nieuwe slot weg. Een
/// plan dat blijft staan, kijkt bij elke oproep enkel naar `lockUntil` en doet dus niets
/// verkeerd. Staat het scherm er niet terwijl het er hoort, dan zet `isLocked` het terug,
/// en een minuut na het zetten kijkt `FocusMonitor` nog eens (`check`), ook met de app dicht.
enum FocusLock {
  static let storeName = ManagedSettingsStore.Name("blokken")
  static let activity = DeviceActivityName("blokken")
  static let check = DeviceActivityName("blokken.controle")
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
    let until = defaults?.double(forKey: "lockUntil") ?? 0
    if until > 0, until <= now, store.shield.applicationCategories != nil {
      // Het slot is voorbij en het scherm staat er nog: `FocusMonitor` werd niet (of op het
      // verkeerde moment) gewekt. Wie VTK opent, raakt er altijd af.
      store.shield.applicationCategories = nil
    }
    guard isAuthorized, until > now else { return false }
    if store.shield.applicationCategories != nil || isBreak(windows, at: now) { return true }
    // Het scherm hoort er en staat er niet: een ronde die het systeem te laat begon, of een
    // oproep van `FocusMonitor` die na het hervatten aankwam (intake #54). Nu alsnog. Enkel
    // de app zelf wist `lockUntil`, en wie de toestemming introk, valt hierboven al af.
    store.shield.applicationCategories = .all(except: allowedTokens)
    return true
  }

  /// Wanneer het slot vanzelf afliep (seconden), of 0. Wie de toestemming introk,
  /// krijgt 0: iOS zegt niet wanneer dat was.
  static var expiredAt: Double {
    let until = defaults?.double(forKey: "lockUntil") ?? 0
    return until <= Date().timeIntervalSince1970 ? until : 0
  }

  /// Geeft welke poging van `monitor` het plan aannam (0 is de gewone), voor de gebruiksteller.
  @discardableResult
  static func lock(until: Date, windows: [Double]) throws -> Int {
    guard isAuthorized else { throw FocusError.permission }
    let attempt = try schedule(until: until)
    planRounds(windows)
    apply(windows)
    planCheck(until: until)
    return attempt
  }

  /// Een minuut na het zetten wekt het systeem `FocusMonitor` nog eens, en een kwartier
  /// later weer: viel het scherm intussen weg terwijl je in een andere app zit, dan zet die
  /// het terug. Lukt het plannen niet, dan blijft het slot gewoon staan.
  private static func planCheck(until: Date) {
    let start = Date().addingTimeInterval(60)
    guard until.timeIntervalSince(start) > 60 else { return }
    _ = try? monitor(check, from: start, to: start.addingTimeInterval(minimumInterval))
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
      store.shield.applicationCategories = nil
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
    for index in stride(from: 0, to: min(next.count - 1, maxRounds * 2), by: 2) {
      let end = Date(timeIntervalSince1970: next[index + 1])
      // Een ronde die afgeknipt is op het einde van de sessie, kan te kort zijn.
      let start = min(Date(timeIntervalSince1970: next[index]), end.addingTimeInterval(-minimumInterval))
      // Mislukt er een, dan zet de app het slot terug zodra ze opengaat (`isLocked`).
      _ = try? monitor(DeviceActivityName(roundPrefix + String(index / 2)), from: start, to: end)
    }
  }

  /// Eerst de tijden weg, dan het scherm. Geen `stopMonitoring` en geen `clearAllSettings`:
  /// allebei werken ze in een ander proces na, en kwam dat na het hervatten aan, dan was het
  /// nieuwe slot weg (intake #54). Een plan dat blijft staan, ziet zonder `lockUntil` dat
  /// het slot eraf hoort; het volgende `lock` vervangt het, of `planRounds` ruimt het op.
  static func unlock() {
    defaults?.removeObject(forKey: "lockUntil")
    defaults?.removeObject(forKey: "lockWindows")
    store.shield.applicationCategories = nil
  }

  /// Plant het einde van het slot. Geeft welke poging van `monitor` lukte.
  private static func schedule(until: Date) throws -> Int {
    let previous = defaults?.object(forKey: "lockUntil")
    // Eerst de grens, dan het plannen: opnieuw plannen kan `intervalDidEnd` van het
    // vorige plan uitlokken, en de extensie kijkt naar deze waarde.
    defaults?.set(until.timeIntervalSince1970, forKey: "lockUntil")
    let start = min(Date(), until.addingTimeInterval(-minimumInterval))
    let center = DeviceActivityCenter()
    do {
      let planned: (end: Date, attempt: Int)
      do {
        planned = try monitor(activity, from: start, to: until)
      } catch DeviceActivityCenter.MonitoringError.excessiveActivities {
        // Plannen die bleven hangen: alles weg en opnieuw. De rondes plant `planRounds`
        // daarna opnieuw, omdat hun bewaarde tijden ook weg zijn.
        center.stopMonitoring()
        defaults?.removeObject(forKey: "lockWindows")
        planned = try monitor(activity, from: start, to: until)
      }
      // Een plan dat vroeger stopt (de laatste poging van `monitor`): het slot ook. Het
      // volgende levensteken na middernacht plant het opnieuw.
      if planned.end < until {
        defaults?.set(planned.end.timeIntervalSince1970, forKey: "lockUntil")
      }
      return planned.attempt
    } catch {
      defaults?.set(previous, forKey: "lockUntil")
      // Een naam in plaats van een nummer: de app toont ze en telt ze (feedback 34).
      throw FocusError.schedule(String(describing: error))
    }
  }

  /// Plant `name` van `start` tot `end`, en probeert bij `invalidDateComponents` een andere
  /// vorm. Een lid kon op 21 december 2026 zijn apps nooit op slot zetten: Schermtijd weigerde
  /// elk plan met die fout, en Apple zegt niet waarom. Wat bij anderen geweigerd wordt: een plan
  /// over middernacht met de dag erin, of tijden uit een andere kalender dan de gregoriaanse
  /// (een instelling van het toestel). Daarom, in volgorde:
  ///
  /// 0. zoals altijd: datum en uur in de kalender van het toestel;
  /// 1. datum en uur in de gregoriaanse kalender;
  /// 2. enkel het uur, zoals een plan voor elke avond;
  /// 3. enkel het uur, en niet over middernacht: het slot gaat dan om 23:59 al open.
  ///
  /// Enkel het uur begint vijf tellen later, zodat het niet als morgen gelezen wordt. Geeft het
  /// einde dat het plan kreeg en welke poging lukte; een andere fout dan deze gaat meteen door.
  private static func monitor(_ name: DeviceActivityName, from start: Date, to end: Date) throws -> (end: Date, attempt: Int) {
    let dated: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    let clock: Set<Calendar.Component> = [.hour, .minute, .second]
    var gregorian = Calendar(identifier: .gregorian)
    gregorian.timeZone = .current
    let soon = max(start, Date().addingTimeInterval(5))
    let nextDay = gregorian.date(byAdding: .day, value: 1, to: gregorian.startOfDay(for: soon)) ?? end
    let attempts: [(calendar: Calendar, parts: Set<Calendar.Component>, start: Date, end: Date)] = [
      (Calendar.current, dated, start, end),
      (gregorian, dated, start, end),
      (gregorian, clock, soon, min(end, soon.addingTimeInterval(23 * 60 * 60))),
      (gregorian, clock, soon, min(end, nextDay.addingTimeInterval(-60))),
    ]
    let center = DeviceActivityCenter()
    for (index, attempt) in attempts.enumerated() {
      // Korter dan een kwartier weigert het systeem toch.
      guard attempt.end.timeIntervalSince(attempt.start) >= minimumInterval else { continue }
      let plan = DeviceActivitySchedule(
        intervalStart: attempt.calendar.dateComponents(attempt.parts, from: attempt.start),
        intervalEnd: attempt.calendar.dateComponents(attempt.parts, from: attempt.end),
        repeats: false
      )
      do {
        try center.startMonitoring(name, during: plan)
        return (attempt.end, index)
      } catch DeviceActivityCenter.MonitoringError.invalidDateComponents {
        continue
      }
    }
    throw DeviceActivityCenter.MonitoringError.invalidDateComponents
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
