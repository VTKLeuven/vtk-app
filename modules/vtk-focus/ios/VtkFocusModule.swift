import ExpoModulesCore
import WidgetKit

/// De JS-kant staat in `src/focus.ts`; die legt ook uit waarom dit optioneel is.
///
/// De teller van de widget zit er altijd in. Het slot enkel in een build met
/// `VTK_FAMILY_CONTROLS=1` (zie `VtkFocus.podspec` en `docs/blokken-slot.md`).
public class VtkFocusModule: Module {
  static let group = "group.be.vtk.app"

  private var defaults: UserDefaults? { UserDefaults(suiteName: Self.group) }

  public func definition() -> ModuleDefinition {
    Name("VtkFocus")

    Function("canLock") { () -> Bool in
      #if VTK_FAMILY_CONTROLS
      return true
      #else
      return false
      #endif
    }

    Function("setLabels") { (labels: [String: String]) in
      for (key, value) in labels { self.defaults?.set(value, forKey: "label.\(key)") }
    }

    Function("setTimer") { (state: String, seconds: Double, closesAt: Double, title: String, target: Double, windows: [Double]) in
      let defaults = self.defaults
      defaults?.set(state, forKey: "timerState")
      defaults?.set(seconds, forKey: "timerSeconds")
      defaults?.set(Date().timeIntervalSince1970, forKey: "timerAt")
      defaults?.set(closesAt / 1000, forKey: "timerClosesAt")
      defaults?.set(title, forKey: "timerTitle")
      defaults?.set(windows.map { $0 / 1000 }, forKey: "timerWindows")
      WidgetCenter.shared.reloadTimelines(ofKind: "StudyWidget")
      WidgetCenter.shared.reloadTimelines(ofKind: "CityWidget")
      if #available(iOS 16.2, *) {
        StudyActivity.show(
          self.activityState(
            state: state, seconds: seconds, closesAt: Date(timeIntervalSince1970: closesAt / 1000),
            title: title, target: target, windows: windows.map { Date(timeIntervalSince1970: $0 / 1000) }
          )
        )
      }
    }

    /// De beelden van de widgets: de app legt de tekeningen op elkaar (`WidgetArt.swift`).
    AsyncFunction("drawArt") { (set: String, keep: [String], sources: [String: String], pieces: [ArtPiece]) throws -> Bool in
      try WidgetArt.draw(set: set, keep: keep, sources: sources, pieces: pieces)
    }

    /// Wat de widgets tonen, als JSON (`src/blokken/widget.ts`). Leeg vergeet alles.
    Function("setWidget") { (json: String) in
      if json.isEmpty {
        self.defaults?.removeObject(forKey: "widget.state")
        WidgetArt.clear()
      } else {
        self.defaults?.set(json, forKey: "widget.state")
      }
      WidgetCenter.shared.reloadTimelines(ofKind: "StudyWidget")
      WidgetCenter.shared.reloadTimelines(ofKind: "CityWidget")
    }

    /// De widget met je lessen, als JSON (`src/lessonsWidget.ts`). Leeg vergeet ze.
    Function("setLessons") { (json: String) in
      if json.isEmpty {
        self.defaults?.removeObject(forKey: "lessons.state")
      } else {
        self.defaults?.set(json, forKey: "lessons.state")
      }
      WidgetCenter.shared.reloadTimelines(ofKind: "LessonsWidget")
      WidgetCenter.shared.reloadTimelines(ofKind: "DayWidget")
    }

    #if VTK_FAMILY_CONTROLS
    Function("permissions") { () -> [String: Bool] in
      ["screenTime": FocusLock.isAuthorized]
    }

    AsyncFunction("requestPermission") { () async -> Bool in
      await FocusLock.requestAuthorization()
    }

    Function("allowedCount") { () -> Int in
      FocusLock.allowedTokens.count
    }

    /// Het venster van Apple waarin je de toegelaten apps kiest. Geeft hoeveel het
    /// er zijn; de app zelf krijgt nooit te zien welke.
    AsyncFunction("pickAllowed") { (title: String, done: String, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.reject("E_PRESENT", "Er is geen scherm om het venster op te tonen.")
        return
      }
      // `runOnQueue(.main)` zet dit al op de main thread, maar de compiler weet dat niet.
      MainActor.assumeIsolated {
        FocusPicker.present(from: presenter, title: title, done: done) { count in
          promise.resolve(count)
        }
      }
    }.runOnQueue(.main)

    /// Geeft welke poging het plan aannam (`FocusLock.monitor`); een build van voor 21 december 2026 niets.
    AsyncFunction("lock") { (until: Double, windows: [Double]) -> Int in
      try FocusLock.lock(until: Date(timeIntervalSince1970: until / 1000), windows: windows.map { $0 / 1000 })
    }

    Function("extend") { (until: Double, windows: [Double]) in
      FocusLock.extend(until: Date(timeIntervalSince1970: until / 1000), windows: windows.map { $0 / 1000 })
    }

    Function("unlock") {
      FocusLock.unlock()
    }

    Function("lockState") { () -> [String: Any] in
      ["locked": FocusLock.isLocked, "lostAt": FocusLock.expiredAt * 1000]
    }
    #endif
  }

  /// Wat er op het vergrendelscherm hoort te staan. Aftellen naar het einde van de
  /// ronde, de pauze of het gebouw; bij een stopwatch optellen. Het systeem laat de
  /// klok zelf lopen, want met de app dicht kunnen we niets bijwerken.
  private func activityState(
    state: String, seconds: Double, closesAt: Date, title: String, target: Double, windows: [Date]
  ) -> StudyActivityAttributes.ContentState? {
    let now = Date()
    guard state != "idle", closesAt > now else { return nil }
    let label = { (key: String) -> String in self.defaults?.string(forKey: "label.widget.\(key)") ?? "" }
    let name = title.isEmpty ? "Samen blokken" : title
    var result: StudyActivityAttributes.ContentState
    if state == "paused" {
      let total = Int(seconds)
      let clock = total >= 3600
        ? String(format: "%d:%02d:%02d", total / 3600, (total / 60) % 60, total % 60)
        : String(format: "%d:%02d", total / 60, total % 60)
      result = .init(title: name, hint: label("paused"), start: now, end: closesAt, countsDown: false, frozen: clock)
    } else if let next = windows.firstIndex(where: { $0 > now }) {
      // De eerste grens die nog komt: een even index is het begin van een ronde.
      result = .init(
        title: name, hint: label(next % 2 == 0 ? "break" : "running"),
        start: now, end: windows[next], countsDown: true, frozen: ""
      )
    } else if target > seconds {
      result = .init(
        title: name, hint: label("target"),
        start: now.addingTimeInterval(-seconds), end: now.addingTimeInterval(target - seconds), countsDown: true, frozen: ""
      )
    } else {
      result = .init(
        title: name, hint: label("running"),
        start: now.addingTimeInterval(-seconds), end: closesAt, countsDown: false, frozen: ""
      )
    }
    // De werf en haar balk, uit wat de widgets kregen.
    if let phase = currentPhase(at: now) {
      result.art = phase.art
      result.barStart = phase.barStart
      result.barEnd = phase.barEnd
      result.barValue = phase.barValue
    }
    return result
  }

  /// De fase van de widgets op dit moment (`src/blokken/widget.ts`), voor het vergrendelscherm.
  private func currentPhase(at now: Date) -> (art: String?, barStart: Date?, barEnd: Date?, barValue: Double?)? {
    guard
      let json = defaults?.string(forKey: "widget.state"),
      let data = json.data(using: .utf8),
      let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
      let set = root["set"] as? String,
      let frames = root["frames"] as? [[String: Any]],
      let phases = root["phases"] as? [[String: Any]]
    else { return nil }
    let time = now.timeIntervalSince1970
    guard let phase = phases.last(where: { ($0["from"] as? Double ?? 0) <= time }) ?? phases.first else { return nil }
    let index = phase["frame"] as? Int ?? -1
    let site = frames.indices.contains(index) ? frames[index]["site"] as? String : nil
    let bar = phase["bar"] as? [String: Any]
    let date = { (key: String) -> Date? in (bar?[key] as? Double).map { Date(timeIntervalSince1970: $0) } }
    return (site.map { "art/\(set)/\($0)-day.png" }, date("start"), date("end"), bar?["value"] as? Double)
  }
}
