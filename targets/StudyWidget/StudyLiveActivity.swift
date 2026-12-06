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
      // Het geel ook zelf eronder: de tint alleen liet de foto erdoor, en dan werd het modderig.
      .background(Palette.yellow)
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

/// Wat op het vergrendelscherm staat (voorstel F6, december 2026): links de naam, de klok groot,
/// wat ze telt en de balk; rechts de hele werf, kraan en grond inbegrepen. De kaart wordt
/// daardoor ongeveer 152 pt hoog; een Live Activity mag er 160.
struct ActivityCard<Bar: View>: View {
  let title: String
  let hint: String
  let art: CGImage?
  let clock: Text
  let bar: Bar
  /// Zonder widgets van de stad (een oudere app) is er geen balk.
  var showsBar = true

  var body: some View {
    HStack(alignment: .center, spacing: 8) {
      VStack(alignment: .leading, spacing: 0) {
        Text(title).font(.system(size: 15, weight: .bold)).lineLimit(1)
        clock
          .font(.system(size: 46, weight: .heavy, design: .rounded))
          .monospacedDigit()
          .multilineTextAlignment(.leading)
          .lineLimit(1)
          .minimumScaleFactor(0.6)
          .padding(.top, 2)
        Text(hint).font(.system(size: 13)).lineLimit(2)
        if showsBar {
          bar
            .tint(Palette.navy)
            .scaleEffect(x: 1, y: 1.5, anchor: .center)
            .frame(height: 6)
            .background(Capsule().fill(Palette.navy.opacity(0.16)))
            .clipShape(Capsule())
            .padding(.top, 12)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      if let art {
        PixelImage(image: art)
          .frame(width: 114, height: 132)
      }
    }
    .padding(EdgeInsets(top: 10, leading: 18, bottom: 10, trailing: 12))
    .foregroundColor(Palette.navy)
  }
}
