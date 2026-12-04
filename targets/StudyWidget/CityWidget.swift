import SwiftUI
import WidgetKit

/// Mijn Leuven: je stad van deze week, zoals in de app. Terwijl je blokt, staat je werf er
/// met een kraan in en groeit ze mee, ook met de app dicht. 's Nachts gaan de lichten aan.
/// Maandag om middernacht begint een nieuw eiland.
struct CityWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "CityWidget", provider: BlokProvider()) { entry in
      CityView(entry: entry)
    }
    .configurationDisplayName(Shared.label("gallery.city", "Mijn Leuven"))
    .description(Shared.label("gallery.cityText", "Je stad van deze week, die groeit terwijl je blokt."))
    .supportedFamilies([.systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

struct CityView: View {
  let entry: BlokEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.showsWidgetContainerBackground) private var showsBackground

  var body: some View {
    let entry = self.entry.onDark(!showsBackground)
    Group {
      if entry.data == nil {
        EmptyBlok(look: entry.look).padding(16)
      } else if family == .systemLarge {
        CityLarge(entry: entry)
      } else {
        CityMedium(entry: entry)
      }
    }
    .widgetBackground(entry.look.background)
    .widgetURL(entry.studying ? Shared.blokken : Shared.leuven)
  }
}

/// Het eiland zo groot als het kan.
struct Island: View {
  let entry: BlokEntry

  var body: some View {
    ZStack {
      if let city = entry.city {
        PixelImage(image: city, alignment: .center)
          .id(entry.frameID)
          .transition(.opacity)
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(entry.phase?.caption ?? "")
  }
}

/// Links wat er gebeurt, rechts de stad tot tegen de rand.
struct CityMedium: View {
  let entry: BlokEntry

  var body: some View {
    HStack(spacing: 0) {
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 5) {
          SkyMark(night: entry.night)
          Text(Shared.label("widget.city", "Mijn Leuven"))
            .font(.system(size: 12, weight: .semibold))
            .foregroundColor(entry.look.soft)
            .lineLimit(1)
        }
        Spacer(minLength: 0)
        if entry.studying {
          Text(entry.phase?.title ?? "")
            .font(.system(size: 15, weight: .bold))
            .foregroundColor(entry.look.ink)
            .lineLimit(2)
            .minimumScaleFactor(0.8)
          ClockPill(entry: entry, size: 18)
          Text(entry.phase?.hint ?? "")
            .font(.system(size: 11))
            .foregroundColor(entry.look.soft)
            .lineLimit(2)
          PhaseBar(phase: entry.phase, tint: Palette.yellow, track: entry.look.track, height: 5)
            .padding(.top, 2)
        } else {
          let first = entry.phase?.stats.first
          Text(first?.value ?? "")
            .font(.system(size: 24, weight: .bold, design: .rounded))
            .foregroundColor(entry.look.ink)
            .numericTransition()
          Text(entry.phase?.caption ?? "")
            .font(.system(size: 11, weight: .medium))
            .foregroundColor(entry.look.soft)
            .lineLimit(2)
            .minimumScaleFactor(0.85)
        }
      }
      .padding(.leading, 16)
      .padding(.vertical, 14)
      .frame(width: 132, alignment: .leading)

      Island(entry: entry)
        .padding(.vertical, 6)
        .padding(.trailing, 6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
}

/// De stad in het groot, met erboven de week en eronder je werf of je cijfers.
struct CityLarge: View {
  let entry: BlokEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .firstTextBaseline, spacing: 6) {
        SkyMark(night: entry.night)
        Text(Shared.label("widget.city", "Mijn Leuven"))
          .font(.system(size: 17, weight: .bold))
          .foregroundColor(entry.look.ink)
        Spacer(minLength: 4)
        Text(entry.phase?.caption ?? "")
          .font(.system(size: 11, weight: .medium))
          .foregroundColor(entry.look.soft)
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      .padding(.horizontal, 16)
      .padding(.top, 14)

      Island(entry: entry)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(.horizontal, 6)

      Group {
        if entry.studying {
          HStack(spacing: 10) {
            if let site = entry.site {
              PixelImage(image: site)
                .frame(width: 40, height: 46)
                .id(entry.frameID)
                .growTransition()
            }
            VStack(alignment: .leading, spacing: 3) {
              HStack(alignment: .center, spacing: 8) {
                Text(entry.phase?.title ?? "")
                  .font(.system(size: 14, weight: .bold))
                  .foregroundColor(entry.look.ink)
                  .lineLimit(1)
                Spacer(minLength: 4)
                ClockPill(entry: entry, size: 15)
              }
              PhaseBar(phase: entry.phase, tint: Palette.yellow, track: entry.look.track, height: 5)
              Text(entry.phase?.hint ?? "")
                .font(.system(size: 11))
                .foregroundColor(entry.look.soft)
                .lineLimit(1)
            }
          }
        } else {
          HStack(alignment: .bottom) {
            StatsRow(stats: entry.phase?.stats ?? [], look: entry.look)
            Spacer(minLength: 8)
            Text(entry.phase?.hint ?? "")
              .font(.system(size: 12, weight: .semibold))
              .foregroundColor(entry.look.ink)
              .lineLimit(1)
          }
        }
      }
      .padding(.horizontal, 16)
      .padding(.bottom, 14)
    }
  }
}
