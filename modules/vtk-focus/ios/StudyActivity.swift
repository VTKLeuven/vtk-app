import ActivityKit
import Foundation

/// De teller op je vergrendelscherm (Live Activity).
///
/// **Dezelfde struct staat in `targets/StudyWidget/StudyLiveActivity.swift`.** De app
/// en de widget zijn aparte programma's; ActivityKit koppelt ze op de naam van het
/// type en op de velden. Wijzig je er een, wijzig dan de andere mee.
struct StudyActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// Waar je aan werkt, of wat je bouwt.
    var title: String
    var hint: String
    /// De klok loopt van `start` tot `end`; op `end` klopt het beeld niet meer.
    var start: Date
    var end: Date
    var countsDown: Bool
    /// Niet leeg: de klok staat stil op deze tijd.
    var frozen: String
    /// De werf, als pad in de app group (`WidgetArt.swift`); leeg in een build zonder widgets.
    var art: String?
    /// De balk loopt van `barStart` tot `barEnd`, of staat vast op `barValue`.
    var barStart: Date?
    var barEnd: Date?
    var barValue: Double?
  }
}

@available(iOS 16.2, *)
enum StudyActivity {
  /// Na elkaar, zodat een oudere stand nooit na een nieuwere aankomt.
  private static var queue: Task<Void, Never> = Task {}

  /// `nil` haalt de teller weg.
  static func show(_ state: StudyActivityAttributes.ContentState?) {
    let previous = queue
    queue = Task {
      await previous.value
      let running = Activity<StudyActivityAttributes>.activities
      guard let state else {
        for activity in running { await activity.end(nil, dismissalPolicy: .immediate) }
        return
      }
      let content = ActivityContent(state: state, staleDate: state.frozen.isEmpty ? state.end : nil)
      // Een activiteit die je zelf wegveegde, is dood; die kan je niet meer bijwerken.
      if let current = running.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
        await current.update(content)
        return
      }
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
      // Lukt enkel met de app vooraan; anders komt ze er bij de volgende keer.
      _ = try? Activity.request(attributes: StudyActivityAttributes(), content: content)
    }
  }
}
