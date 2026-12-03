import ActivityKit
import SwiftUI
import WidgetKit

/// Gelijk aan `modules/vtk-focus/ios/StudyActivity.swift`; zie daar waarom.
struct StudyActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var title: String
    var hint: String
    var start: Date
    var end: Date
    var countsDown: Bool
    var frozen: String
  }
}

/// De teller op het vergrendelscherm en in het Dynamic Island. Is de ronde of het
/// gebouw voorbij terwijl de app dicht is, dan kennen we het vervolg niet en staat er
/// dat je in de app moet kijken.
struct StudyLiveActivity: Widget {
  private static let navy = Color(red: 14 / 255, green: 26 / 255, blue: 54 / 255)
  private static let yellow = Color(red: 1, green: 210 / 255, blue: 63 / 255)

  var body: some WidgetConfiguration {
    ActivityConfiguration(for: StudyActivityAttributes.self) { context in
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text(context.state.title).font(.system(size: 16, weight: .semibold)).lineLimit(1)
          Text(hint(context)).font(.system(size: 13)).lineLimit(2)
        }
        Spacer(minLength: 8)
        clock(context).font(.system(size: 34, weight: .bold))
      }
      .foregroundColor(Self.navy)
      .padding(16)
      .activityBackgroundTint(Self.yellow)
      .activitySystemActionForegroundColor(Self.navy)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          VStack(alignment: .leading, spacing: 2) {
            Text(context.state.title).font(.system(size: 15, weight: .semibold)).lineLimit(1)
            Text(hint(context)).font(.system(size: 12)).lineLimit(1)
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          clock(context).font(.system(size: 28, weight: .bold)).foregroundColor(Self.yellow)
        }
      } compactLeading: {
        Image(systemName: "building.columns.fill").foregroundColor(Self.yellow)
      } compactTrailing: {
        clock(context).frame(maxWidth: 56).foregroundColor(Self.yellow)
      } minimal: {
        Image(systemName: "building.columns.fill").foregroundColor(Self.yellow)
      }
    }
  }

  private func hint(_ context: ActivityViewContext<StudyActivityAttributes>) -> String {
    guard context.isStale else { return context.state.hint }
    return UserDefaults(suiteName: "group.be.vtk.app")?.string(forKey: "label.widget.stale") ?? ""
  }

  @ViewBuilder private func clock(_ context: ActivityViewContext<StudyActivityAttributes>) -> some View {
    let state = context.state
    if !state.frozen.isEmpty {
      Text(state.frozen).monospacedDigit()
    } else {
      Text(timerInterval: state.start...max(state.end, state.start), countsDown: state.countsDown)
        .monospacedDigit()
        .multilineTextAlignment(.trailing)
        .lineLimit(1)
    }
  }
}
