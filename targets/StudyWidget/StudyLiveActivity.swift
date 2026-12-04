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
    var art: String?
    var barStart: Date?
    var barEnd: Date?
    var barValue: Double?
  }
}

/// De teller op het vergrendelscherm en in het Dynamic Island, met je werf in kleur. Is de
/// ronde of het gebouw voorbij terwijl de app dicht is, dan kennen we het vervolg niet en
/// staat er dat je in de app moet kijken. Het beeld blijft dan de stap van de laatste keer:
/// enkel de app kan een Live Activity bijwerken.
struct StudyLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: StudyActivityAttributes.self) { context in
      ActivityCard(
        title: context.state.title,
        hint: hint(context),
        art: context.state.art.flatMap { Art.image(path: $0) },
        clock: clock(context),
        bar: bar(context),
        showsBar: context.state.barStart != nil || context.state.barValue != nil
      )
      .padding(16)
      .activityBackgroundTint(Palette.yellow)
      .activitySystemActionForegroundColor(Palette.navy)
      .widgetURL(Shared.blokken)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          if let art = context.state.art.flatMap({ Art.image(path: $0) }) {
            PixelImage(image: art)
              .frame(width: 52, height: 60)
              .padding(.leading, 4)
          } else {
            Image(systemName: "building.columns.fill").font(.system(size: 26)).foregroundColor(Palette.yellow)
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          clock(context)
            .font(.system(size: 28, weight: .bold, design: .rounded))
            .monospacedDigit()
            .foregroundColor(Palette.yellow)
            .frame(maxWidth: 120, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(context.state.title)
            .font(.system(size: 15, weight: .semibold))
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            bar(context)
              .tint(Palette.yellow)
              .frame(height: 6)
            Text(hint(context)).font(.system(size: 12)).foregroundColor(Palette.onDarkMuted).lineLimit(1)
          }
          .padding(.horizontal, 4)
        }
      } compactLeading: {
        Image(systemName: "building.columns.fill").foregroundColor(Palette.yellow)
      } compactTrailing: {
        clock(context).monospacedDigit().frame(maxWidth: 56).foregroundColor(Palette.yellow)
      } minimal: {
        Image(systemName: "building.columns.fill").foregroundColor(Palette.yellow)
      }
      .widgetURL(Shared.blokken)
    }
  }

  private func hint(_ context: ActivityViewContext<StudyActivityAttributes>) -> String {
    guard context.isStale else { return context.state.hint }
    return Shared.label("widget.stale", "Kijk in de app")
  }

  private func clock(_ context: ActivityViewContext<StudyActivityAttributes>) -> Text {
    let state = context.state
    if !state.frozen.isEmpty { return Text(state.frozen) }
    return Text(timerInterval: state.start...max(state.end, state.start), countsDown: state.countsDown)
  }

  @ViewBuilder private func bar(_ context: ActivityViewContext<StudyActivityAttributes>) -> some View {
    let state = context.state
    if let start = state.barStart, let end = state.barEnd {
      ProgressView(timerInterval: start...max(end, start), countsDown: false) {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .progressViewStyle(.linear)
    } else if let value = state.barValue {
      ProgressView(value: min(1, max(0, value))).progressViewStyle(.linear)
    }
  }
}

/// Wat op het vergrendelscherm staat: je werf, wat je doet, de klok en hoever het staat.
struct ActivityCard<Bar: View>: View {
  let title: String
  let hint: String
  let art: CGImage?
  let clock: Text
  let bar: Bar
  /// Zonder widgets van de stad (een oudere app) is er geen balk.
  var showsBar = true

  var body: some View {
    HStack(alignment: .center, spacing: 14) {
      if let art {
        PixelImage(image: art)
          .frame(width: 64, height: 74)
      }
      VStack(alignment: .leading, spacing: 6) {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
          VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.system(size: 16, weight: .bold)).lineLimit(1)
            Text(hint).font(.system(size: 13)).lineLimit(2)
          }
          Spacer(minLength: 6)
          clock
            .font(.system(size: 30, weight: .bold, design: .rounded))
            .monospacedDigit()
            .multilineTextAlignment(.trailing)
            .lineLimit(1)
            .frame(maxWidth: 140, alignment: .trailing)
        }
        if showsBar {
          bar
            .tint(Palette.navy)
            .scaleEffect(x: 1, y: 1.5, anchor: .center)
            .frame(height: 6)
            .background(Capsule().fill(Palette.wash))
            .clipShape(Capsule())
        }
      }
    }
    .foregroundColor(Palette.navy)
  }
}
