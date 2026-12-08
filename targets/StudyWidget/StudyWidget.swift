import SwiftUI
import WidgetKit

/// De widgets van samen blokken (december 2026). Zie `src/blokken/widget.ts` voor wat de app
/// klaarzet en `docs/blokken-slot.md` voor het geheel.
@main
struct StudyWidgets: WidgetBundle {
  var body: some Widget {
    SiteWidget()
    CityWidget()
    LessonsWidget()
    DayWidget()
    StudyLiveActivity()
  }
}

/// Je werf: het gebouw waaraan je nu werkt, met de kraan erachter en de tijd tot het af is.
/// Op het startscherm klein en middelgroot, op het vergrendelscherm rond, rechthoekig en als
/// regel boven de klok.
///
/// De soort heet nog `StudyWidget`, zoals de eerste widget met enkel de teller: zo blijft
/// de widget staan bij wie hem al had.
struct SiteWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "StudyWidget", provider: BlokProvider()) { entry in
      SiteView(entry: entry)
    }
    .configurationDisplayName(Shared.label("gallery.site", "Je werf"))
    .description(Shared.label("gallery.siteText", "Het gebouw dat je nu bouwt, met de tijd tot het af is."))
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    .contentMarginsDisabled()
  }
}

struct SiteView: View {
  let entry: BlokEntry
  @Environment(\.widgetFamily) private var family
  @Environment(\.showsWidgetContainerBackground) private var showsBackground

  var body: some View {
    let entry = self.entry.onDark(!showsBackground)
    Group {
      switch family {
      case .accessoryCircular: SiteCircular(entry: entry)
      case .accessoryRectangular: SiteRectangular(entry: entry)
      case .accessoryInline: SiteInline(entry: entry)
      case .systemMedium: SiteMedium(entry: entry).padding(14).widgetBackground(entry.look.background)
      default: SiteSmall(entry: entry).padding(14).widgetBackground(entry.look.background)
      }
    }
    .widgetURL(Shared.blokken)
  }
}

// MARK: - Startscherm

/// Het gebouw in het groot, de klok eronder op een navy pil.
struct SiteSmall: View {
  let entry: BlokEntry

  var body: some View {
    if entry.data == nil {
      EmptyBlok(look: entry.look)
    } else {
      VStack(alignment: .leading, spacing: 6) {
        HStack(alignment: .top, spacing: 4) {
          Text(entry.phase?.title ?? "")
            .font(.system(size: 13, weight: .semibold))
            .foregroundColor(entry.look.ink)
            .lineLimit(1)
          Spacer(minLength: 0)
          SkyMark(night: entry.night)
        }
        building
        if entry.studying {
          PhaseBar(phase: entry.phase, tint: Palette.yellow, track: entry.look.track, height: 5)
          HStack(spacing: 6) {
            // De klok gaat voor: een lange hint krimpt of breekt, de tijd nooit.
            ClockPill(entry: entry, size: 17)
              .layoutPriority(1)
            Text(entry.phase?.hint ?? "")
              .font(.system(size: 10, weight: .medium))
              .foregroundColor(entry.look.soft)
              .lineLimit(2)
              .minimumScaleFactor(0.8)
          }
        } else {
          IdleLine(entry: entry)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .accessibilityElement(children: .combine)
    }
  }

  private var building: some View {
    ZStack {
      if let site = entry.site {
        PixelImage(image: site)
          .id(entry.frameID)
          .growTransition()
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

/// Links het gebouw, rechts wat je doet en hoelang nog.
struct SiteMedium: View {
  let entry: BlokEntry

  var body: some View {
    if entry.data == nil {
      EmptyBlok(look: entry.look)
    } else {
      HStack(alignment: .center, spacing: 14) {
        ZStack {
          if let site = entry.site {
            PixelImage(image: site)
              .id(entry.frameID)
              .growTransition()
          }
        }
        .frame(width: 118)
        .frame(maxHeight: .infinity)

        VStack(alignment: .leading, spacing: 4) {
          HStack(alignment: .top) {
            Text(entry.phase?.title ?? "")
              .font(.system(size: 16, weight: .bold))
              .foregroundColor(entry.look.ink)
              .lineLimit(1)
            Spacer(minLength: 4)
            SkyMark(night: entry.night)
          }
          let subtitle = entry.phase?.subtitle ?? ""
          if !subtitle.isEmpty {
            Text(subtitle)
              .font(.system(size: 12, weight: .medium))
              .foregroundColor(entry.look.soft)
              .lineLimit(1)
          }
          Spacer(minLength: 2)
          if entry.studying {
            PhaseClock(phase: entry.phase)
              .font(.system(size: 30, weight: .bold, design: .rounded))
              .monospacedDigit()
              .foregroundColor(entry.look.ink)
              .lineLimit(1)
              .minimumScaleFactor(0.7)
            Text(entry.phase?.hint ?? "")
              .font(.system(size: 12))
              .foregroundColor(entry.look.soft)
              .lineLimit(1)
            PhaseBar(phase: entry.phase, tint: Palette.yellow, track: entry.look.track, height: 6)
              .padding(.top, 2)
          } else {
            StatsRow(stats: entry.phase?.stats ?? [], look: entry.look)
            Text(entry.phase?.hint ?? "")
              .font(.system(size: 12, weight: .semibold))
              .foregroundColor(entry.look.ink)
              .padding(.top, 2)
          }
        }
      }
      .accessibilityElement(children: .combine)
    }
  }
}

/// De klok in geel op een navy pil: het enige accent van de widget.
struct ClockPill: View {
  let entry: BlokEntry
  let size: CGFloat

  var body: some View {
    PhaseClock(phase: entry.phase)
      .font(.system(size: size, weight: .bold, design: .rounded))
      .monospacedDigit()
      .foregroundColor(Palette.yellow)
      .lineLimit(1)
      .minimumScaleFactor(0.6)
      .multilineTextAlignment(.center)
      // Een lopende klok neemt anders de hele breedte, voor het geval ze ooit uren telt.
      .frame(maxWidth: size * 5)
      .padding(.horizontal, 8)
      .padding(.vertical, 3)
      .background(Capsule().fill(Palette.navy))
      .fixedSize(horizontal: false, vertical: true)
      .widgetAccentable()
  }
}

/// Zon of maan: je stad gaat mee met de dag in Leuven.
struct SkyMark: View {
  let night: Bool

  var body: some View {
    Image(systemName: night ? "moon.stars.fill" : "sun.max.fill")
      .font(.system(size: 12, weight: .semibold))
      .foregroundColor(Palette.yellow)
      .accessibilityHidden(true)
  }
}

/// Zonder sessie: hoeveel je deze week al blokte, en de uitnodiging om te beginnen.
struct IdleLine: View {
  let entry: BlokEntry

  var body: some View {
    let first = entry.phase?.stats.first
    VStack(alignment: .leading, spacing: 1) {
      if let first {
        Text(first.value)
          .font(.system(size: 18, weight: .bold, design: .rounded))
          .foregroundColor(entry.look.ink)
          .numericTransition()
        Text(first.label.lowercased())
          .font(.system(size: 10, weight: .medium))
          .foregroundColor(entry.look.soft)
      }
      Text(entry.phase?.hint ?? "")
        .font(.system(size: 11, weight: .semibold))
        .foregroundColor(entry.look.ink)
        .lineLimit(1)
    }
  }
}

struct StatsRow: View {
  let stats: [WidgetData.Stat]
  let look: Palette.Look

  var body: some View {
    HStack(alignment: .top, spacing: 12) {
      ForEach(stats, id: \.self) { stat in
        VStack(alignment: .leading, spacing: 0) {
          Text(stat.value)
            .font(.system(size: 17, weight: .bold, design: .rounded))
            .foregroundColor(look.ink)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .numericTransition()
          Text(stat.label)
            .font(.system(size: 10, weight: .medium))
            .foregroundColor(look.soft)
            .lineLimit(1)
        }
      }
    }
  }
}

// MARK: - Vergrendelscherm

/// Een ring die vanzelf voller loopt, met het gebouw in het midden.
struct SiteCircular: View {
  let entry: BlokEntry

  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      ring
      if let site = entry.daySite {
        PixelImage(image: site, alignment: .center)
          .padding(11)
      } else {
        Image(systemName: "building.2.fill").font(.system(size: 18))
      }
    }
    .widgetAccentable()
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(entry.phase?.title ?? Shared.label("channel", "Samen blokken"))
  }

  @ViewBuilder private var ring: some View {
    if entry.studying, let bar = entry.phase?.bar, let start = bar.start, let end = bar.end {
      let from = Date(timeIntervalSince1970: start)
      ProgressView(timerInterval: from...max(Date(timeIntervalSince1970: end), from), countsDown: false) {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .progressViewStyle(.circular)
    } else {
      let value = entry.studying ? (entry.phase?.bar?.value ?? 1) : (entry.phase?.goal ?? 0)
      Gauge(value: min(1, max(0, value))) {
        EmptyView()
      }
      .gaugeStyle(.accessoryCircularCapacity)
    }
  }
}

/// Het gebouw links, de naam, de klok en de balk ernaast.
struct SiteRectangular: View {
  let entry: BlokEntry

  var body: some View {
    HStack(spacing: 8) {
      if let site = entry.daySite {
        PixelImage(image: site)
          .frame(width: 46)
      }
      VStack(alignment: .leading, spacing: 1) {
        Text(entry.phase?.title ?? Shared.label("channel", "Samen blokken"))
          .font(.system(size: 14, weight: .bold))
          .lineLimit(1)
          .widgetAccentable()
        if entry.studying {
          PhaseClock(phase: entry.phase)
            .font(.system(size: 17, weight: .semibold, design: .rounded))
            .monospacedDigit()
            .lineLimit(1)
          PhaseBar(phase: entry.phase, tint: .primary, track: Color.primary.opacity(0.2), height: 4)
        } else if let first = entry.phase?.stats.first {
          Text("\(first.value) \(first.label.lowercased())")
            .font(.system(size: 13, weight: .medium))
            .lineLimit(1)
          Text(entry.phase?.hint ?? "")
            .font(.system(size: 12))
            .foregroundColor(.secondary)
            .lineLimit(1)
        } else {
          Text(Shared.label("widget.empty", "Open Blokken in de app"))
            .font(.system(size: 12))
            .lineLimit(2)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .accessibilityElement(children: .combine)
  }
}

/// Eén regel boven de klok: wat je bouwt en de tijd.
struct SiteInline: View {
  let entry: BlokEntry

  var body: some View {
    let title = entry.phase?.title ?? Shared.label("channel", "Samen blokken")
    if entry.studying, let clock = entry.phase?.clock {
      Label {
        if let frozen = clock.frozen {
          Text("\(title) \(PhaseClock.format(frozen))")
        } else if clock.down == true, let end = clock.end {
          Text("\(title) \(Text(Date(timeIntervalSince1970: end), style: .timer))")
        } else if let start = clock.start {
          Text("\(title) \(Text(Date(timeIntervalSince1970: start), style: .timer))")
        } else {
          Text(title)
        }
      } icon: {
        Image(systemName: "hammer.fill")
      }
    } else if let first = entry.phase?.stats.first {
      Label("\(first.value) \(first.label.lowercased())", systemImage: "building.2.fill")
    } else {
      Label(title, systemImage: "building.2.fill")
    }
  }
}
