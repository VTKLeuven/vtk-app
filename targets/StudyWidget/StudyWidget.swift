import SwiftUI
import WidgetKit

/// Hoelang je al aan het studeren bent. De klok loopt in het systeem (`Text` met
/// een tijdsinterval), dus de app hoeft er niets voor te doen zolang ze dicht is.
struct StudyEntry: TimelineEntry {
  /// `break`: de pauze van een pomodoro; de klok staat stil en loopt vanzelf verder.
  enum State: String { case idle, running, paused, `break` }

  let date: Date
  let state: State
  let seconds: TimeInterval
  /// Het moment waarop de klok op nul zou staan, pauzes al verrekend.
  let start: Date
  let closesAt: Date
  let title: String
  let hint: String
}

struct StudyProvider: TimelineProvider {
  private let defaults = UserDefaults(suiteName: "group.be.vtk.app")

  func placeholder(in context: Context) -> StudyEntry { entry(.idle, at: Date()) }

  func getSnapshot(in context: Context, completion: @escaping (StudyEntry) -> Void) {
    completion(current(at: Date()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<StudyEntry>) -> Void) {
    let now = Date()
    let first = current(at: now)
    var entries = [first]
    // Bij een pomodoro verandert de widget op elke grens van een ronde, zonder de app.
    if first.state == .running || first.state == .break {
      for edge in windows where edge > now && edge < first.closesAt { entries.append(current(at: edge)) }
    }
    // Op dat moment sluit de server de sessie; anders telt de widget de nacht door.
    if first.state != .idle { entries.append(entry(.idle, at: first.closesAt)) }
    completion(Timeline(entries: entries, policy: .never))
  }

  private func current(at now: Date) -> StudyEntry {
    let state = StudyEntry.State(rawValue: defaults?.string(forKey: "timerState") ?? "") ?? .idle
    let closesAt = Date(timeIntervalSince1970: defaults?.double(forKey: "timerClosesAt") ?? 0)
    guard closesAt > now else { return entry(.idle, at: now) }
    return entry(state == .running && !windows.isEmpty && !inRound(now) ? .break : state, at: now)
  }

  /// De rondes van de pomodoro als `[begin, einde, ...]`; leeg zonder pomodoro.
  private var windows: [Date] {
    (defaults?.array(forKey: "timerWindows") as? [Double] ?? []).map { Date(timeIntervalSince1970: $0) }
  }

  private func inRound(_ date: Date) -> Bool {
    let edges = windows
    return stride(from: 0, to: edges.count - 1, by: 2).contains { edges[$0] <= date && date < edges[$0 + 1] }
  }

  /// Hoeveel er op `date` op de klok staat: wat de app laatst wist, plus wat er sindsdien
  /// in een ronde viel.
  private func counted(_ saved: TimeInterval, since savedAt: Date, at date: Date) -> TimeInterval {
    let edges = windows
    if edges.isEmpty { return saved + max(0, date.timeIntervalSince(savedAt)) }
    return stride(from: 0, to: edges.count - 1, by: 2).reduce(saved) { sum, index in
      sum + max(0, min(date, edges[index + 1]).timeIntervalSince(max(savedAt, edges[index])))
    }
  }

  private func entry(_ state: StudyEntry.State, at date: Date) -> StudyEntry {
    let saved = defaults?.double(forKey: "timerSeconds") ?? 0
    let savedAt = Date(timeIntervalSince1970: defaults?.double(forKey: "timerAt") ?? 0)
    let title = defaults?.string(forKey: "timerTitle") ?? ""
    let seconds = state == .running || state == .break ? counted(saved, since: savedAt, at: date) : saved
    return StudyEntry(
      date: date,
      state: state,
      seconds: seconds,
      start: date.addingTimeInterval(-seconds),
      closesAt: Date(timeIntervalSince1970: defaults?.double(forKey: "timerClosesAt") ?? 0),
      title: state == .idle || title.isEmpty ? "Samen blokken" : title,
      hint: defaults?.string(forKey: "label.widget.\(state.rawValue)") ?? ""
    )
  }
}

struct StudyWidgetView: View {
  let entry: StudyEntry
  private let navy = Color(red: 14 / 255, green: 26 / 255, blue: 54 / 255)
  private let yellow = Color(red: 1, green: 210 / 255, blue: 63 / 255)

  var body: some View {
    let content = VStack(alignment: .leading, spacing: 4) {
      Text(entry.title).font(.system(size: 13, weight: .semibold)).lineLimit(1)
      Spacer(minLength: 0)
      clock
        .font(.system(size: 30, weight: .bold))
        .monospacedDigit()
        .minimumScaleFactor(0.6)
        .lineLimit(1)
      Text(entry.hint).font(.system(size: 12)).lineLimit(2)
    }
    .foregroundColor(navy)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)

    if #available(iOS 17.0, *) {
      content.containerBackground(yellow, for: .widget)
    } else {
      content.padding().background(yellow)
    }
  }

  @ViewBuilder private var clock: some View {
    switch entry.state {
    case .idle:
      EmptyView()
    case .running:
      Text(timerInterval: entry.start...max(entry.closesAt, entry.start), countsDown: false)
    case .paused, .break:
      Text(Self.format(entry.seconds))
    }
  }

  private static func format(_ seconds: TimeInterval) -> String {
    let total = Int(seconds)
    let (hours, minutes, rest) = (total / 3600, (total / 60) % 60, total % 60)
    return hours > 0
      ? String(format: "%d:%02d:%02d", hours, minutes, rest)
      : String(format: "%d:%02d", minutes, rest)
  }
}

@main
struct StudyWidgets: WidgetBundle {
  var body: some Widget {
    StudyWidget()
    StudyLiveActivity()
  }
}

struct StudyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "StudyWidget", provider: StudyProvider()) { entry in
      StudyWidgetView(entry: entry)
    }
    .configurationDisplayName("Samen blokken")
    .description("Hoelang je al aan het studeren bent.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
