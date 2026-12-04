import ImageIO
import SwiftUI
import WidgetKit

/// Wat de widgets van samen blokken delen: de kleuren, wat de app klaarzette en de beelden.
///
/// De app tekent elk beeld vooraf en zet een tijdlijn klaar (`src/blokken/widget.ts`); de
/// widgets spelen die af zonder de app. Niets hier beslist iets: de tekst komt al vertaald
/// en de tijden al gerekend uit de app.

/// De kleuren van `LIGHT` in `src/theme/tokens.ts`. Verzin er hier geen bij.
enum Palette {
  static let navy = Color(red: 14 / 255, green: 26 / 255, blue: 54 / 255)
  static let yellow = Color(red: 1, green: 210 / 255, blue: 63 / 255)
  /// `paper`, en `onDark` op een donker vlak.
  static let paper = Color(red: 239 / 255, green: 242 / 255, blue: 248 / 255)
  static let paper2 = Color(red: 230 / 255, green: 236 / 255, blue: 245 / 255)
  static let muted = Color(red: 92 / 255, green: 102 / 255, blue: 127 / 255)
  static let onDarkMuted = Color(red: 183 / 255, green: 192 / 255, blue: 220 / 255)
  /// `wash`: het navy waas achter een balk.
  static let wash = Color(red: 14 / 255, green: 26 / 255, blue: 54 / 255).opacity(0.08)

  /// Overdag de stad op papier, 's nachts op navy, zoals op Mijn Leuven.
  struct Look {
    let night: Bool
    var background: Color { night ? Palette.navy : Palette.paper2 }
    var ink: Color { night ? Palette.paper : Palette.navy }
    var soft: Color { night ? Palette.onDarkMuted : Palette.muted }
    var track: Color { night ? Palette.paper.opacity(0.16) : Palette.wash }
  }
}

enum Shared {
  static let group = "group.be.vtk.app"
  static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

  /// Een tekst in de taal van de app (`setLabels` in `src/focus.ts`).
  static func label(_ key: String, _ fallback: String) -> String {
    defaults?.string(forKey: "label.\(key)") ?? fallback
  }

  /// Studies, op het tabblad Blokken.
  static let blokken = URL(string: "vtk://studies?tab=blokken")
  static let leuven = URL(string: "vtk://leuven")
}

// MARK: - Wat de app klaarzette

/// Gelijk aan `WidgetState` in `src/blokken/widget.ts`. Tijden in seconden sinds 1970.
struct WidgetData: Decodable {
  struct Frame: Decodable {
    let city: String
    let site: String
  }

  struct Clock: Decodable {
    let start: Double?
    let end: Double?
    let down: Bool?
    /// Staat de klok stil, dan zoveel seconden.
    let frozen: Double?
  }

  struct Bar: Decodable {
    let start: Double?
    let end: Double?
    let value: Double?
  }

  struct Stat: Decodable, Hashable {
    let label: String
    let value: String
  }

  struct Phase: Decodable {
    let from: Double
    /// `idle`, `running`, `paused`, `break` of `done`.
    let state: String
    let frame: Int
    let title: String
    let subtitle: String
    let hint: String
    let caption: String
    let clock: Clock?
    let bar: Bar?
    let stats: [Stat]
    let goal: Double
  }

  let v: Int
  let set: String
  let frames: [Frame]
  let phases: [Phase]

  static func load() -> WidgetData? {
    guard let json = Shared.defaults?.string(forKey: "widget.state"), let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(WidgetData.self, from: data)
  }

  func phase(at date: Date) -> Phase? {
    let time = date.timeIntervalSince1970
    return phases.last(where: { $0.from <= time }) ?? phases.first
  }
}

// MARK: - De tijdlijn

struct BlokEntry: TimelineEntry {
  let date: Date
  let data: WidgetData?
  let phase: WidgetData.Phase?
  let night: Bool
  /// Zonder achtergrond (StandBy) staat alles op zwart: dan de kleuren van de nacht.
  var onDark = false

  var look: Palette.Look { Palette.Look(night: night || onDark) }
  var state: String { phase?.state ?? "idle" }
  var studying: Bool { state != "idle" }

  private var frame: WidgetData.Frame? {
    guard let data, let phase, data.frames.indices.contains(phase.frame) else { return nil }
    return data.frames[phase.frame]
  }

  /// Welk beeld er staat; een nieuw nummer laat het beeld wisselen met een overgang.
  var frameID: String { "\(data?.set ?? "")-\(phase?.frame ?? -1)-\(night)" }

  var city: CGImage? { frame.flatMap { Art.image(set: data?.set ?? "", name: $0.city, night: night) } }
  var site: CGImage? { frame.flatMap { Art.image(set: data?.set ?? "", name: $0.site, night: night) } }
  /// Op het vergrendelscherm altijd het beeld van overdag: het systeem maakt het toch zwart-wit.
  var daySite: CGImage? { frame.flatMap { Art.image(set: data?.set ?? "", name: $0.site, night: false) } }
}

/// Eén tijdlijn voor alle widgets van samen blokken: een moment bij elke fase die de app
/// klaarzette, en bij zonsopgang en -ondergang in Leuven.
struct BlokProvider: TimelineProvider {
  func placeholder(in context: Context) -> BlokEntry {
    BlokEntry(date: Date(), data: nil, phase: nil, night: false)
  }

  func getSnapshot(in context: Context, completion: @escaping (BlokEntry) -> Void) {
    completion(entry(at: Date(), data: WidgetData.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BlokEntry>) -> Void) {
    let now = Date()
    let data = WidgetData.load()
    let horizon = now.addingTimeInterval(36 * 60 * 60)
    var dates: Set<Date> = [now]
    for phase in data?.phases ?? [] {
      let date = Date(timeIntervalSince1970: phase.from)
      if date > now, date < horizon { dates.insert(date) }
    }
    for change in Daylight.changes(from: now, to: horizon) { dates.insert(change) }
    let entries = dates.sorted().prefix(64).map { entry(at: $0, data: data) }
    // Op het einde rekent de widget zelf verder, met wat de app dan klaarzette.
    completion(Timeline(entries: Array(entries), policy: .atEnd))
  }

  private func entry(at date: Date, data: WidgetData?) -> BlokEntry {
    BlokEntry(date: date, data: data, phase: data?.phase(at: date), night: Daylight.isNight(date))
  }
}

// MARK: - Dag en nacht

/// `src/blokken/daylight.ts`, hier nog eens: is de zon onder in Leuven?
enum Daylight {
  private static let latitude = 50.88 * Double.pi / 180
  private static let longitude = 4.7
  private static let horizon = sin(-0.833 * Double.pi / 180)
  private static let utc: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC") ?? .current
    return calendar
  }()

  static func isNight(_ date: Date) -> Bool {
    let parts = utc.dateComponents([.year, .hour, .minute], from: date)
    guard let year = parts.year, let start = utc.date(from: DateComponents(year: year, month: 1, day: 1)) else { return false }
    let day = date.timeIntervalSince(start) / 86_400
    let angle = 2 * Double.pi * day / 365
    let declination = 0.006918 - 0.399912 * cos(angle) + 0.070257 * sin(angle)
      - 0.006758 * cos(2 * angle) + 0.000907 * sin(2 * angle)
    let equation = 229.18 * (0.000075 + 0.001868 * cos(angle) - 0.032077 * sin(angle)
      - 0.014615 * cos(2 * angle) - 0.040849 * sin(2 * angle))
    let minutes = Double((parts.hour ?? 0) * 60 + (parts.minute ?? 0)) + equation + 4 * longitude
    let hourAngle = (minutes / 4 - 180) * Double.pi / 180
    let height = sin(latitude) * sin(declination) + cos(latitude) * cos(declination) * cos(hourAngle)
    return height < horizon
  }

  /// De momenten tussen `start` en `end` waarop het dag of nacht wordt, op een halve minuut.
  static func changes(from start: Date, to end: Date) -> [Date] {
    let step: TimeInterval = 10 * 60
    var result: [Date] = []
    var before = start
    var night = isNight(start)
    while before < end {
      let after = before.addingTimeInterval(step)
      if isNight(after) != night {
        var low = before
        var high = after
        while high.timeIntervalSince(low) > 30 {
          let middle = low.addingTimeInterval(high.timeIntervalSince(low) / 2)
          if isNight(middle) == night { low = middle } else { high = middle }
        }
        result.append(high)
        night.toggle()
      }
      before = after
    }
    return result
  }
}

// MARK: - De beelden

enum Art {
  /// Een beeld uit de app group, met een pad zoals `art/<set>/<naam>-day.png`.
  static func image(path: String) -> CGImage? {
    guard !path.isEmpty, let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Shared.group) else { return nil }
    let url = base.appendingPathComponent(path)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    return CGImageSourceCreateImageAtIndex(source, 0, nil)
  }

  static func image(set: String, name: String, night: Bool) -> CGImage? {
    image(path: "art/\(set)/\(name)-\(night ? "night" : "day").png")
  }
}

/// Pixelkunst zo groot als past, scherp zolang ze vergroot wordt.
struct PixelImage: View {
  let image: CGImage
  var alignment: Alignment = .bottom
  @Environment(\.displayScale) private var displayScale

  var body: some View {
    GeometryReader { geometry in
      let fit = min(geometry.size.width / CGFloat(image.width), geometry.size.height / CGFloat(image.height))
      Image(decorative: image, scale: 1)
        .resizable()
        .interpolation(fit * displayScale >= 1 ? .none : .medium)
        .accentedArt()
        .frame(width: CGFloat(image.width) * fit, height: CGFloat(image.height) * fit)
        .frame(width: geometry.size.width, height: geometry.size.height, alignment: alignment)
    }
  }
}

extension Image {
  /// Op een getint of helder startscherm (iOS 18 en later) blijft de tekening herkenbaar in
  /// grijstinten, in plaats van één witte vlek.
  @ViewBuilder func accentedArt() -> some View {
    if #available(iOS 18.0, macOS 15.0, *) {
      widgetAccentedRenderingMode(.desaturated)
    } else {
      self
    }
  }
}

// MARK: - De klok en de balk

/// De klok van een fase. Het systeem laat ze lopen, ook met de app dicht.
struct PhaseClock: View {
  let phase: WidgetData.Phase?

  var body: some View {
    if let clock = phase?.clock {
      if let frozen = clock.frozen {
        Text(Self.format(frozen))
      } else if let start = clock.start, let end = clock.end {
        let from = Date(timeIntervalSince1970: start)
        Text(timerInterval: from...max(Date(timeIntervalSince1970: end), from), countsDown: clock.down ?? false)
      }
    }
  }

  static func format(_ seconds: Double) -> String {
    let total = max(0, Int(seconds))
    let (hours, minutes, rest) = (total / 3600, (total / 60) % 60, total % 60)
    return hours > 0 ? String(format: "%d:%02d:%02d", hours, minutes, rest) : String(format: "%d:%02d", minutes, rest)
  }
}

/// Hoever het gebouw, de ronde of de pauze staat. Loopt vanzelf mee met de tijd.
struct PhaseBar: View {
  let phase: WidgetData.Phase?
  let tint: Color
  let track: Color
  var height: CGFloat = 6

  var body: some View {
    Group {
      if let bar = phase?.bar, let start = bar.start, let end = bar.end {
        let from = Date(timeIntervalSince1970: start)
        ProgressView(timerInterval: from...max(Date(timeIntervalSince1970: end), from), countsDown: false) {
          EmptyView()
        } currentValueLabel: {
          EmptyView()
        }
      } else {
        ProgressView(value: min(1, max(0, phase?.bar?.value ?? phase?.goal ?? 0)))
      }
    }
    .progressViewStyle(.linear)
    .tint(tint)
    // De balk van het systeem is 4 punten hoog; enkel die loopt vanzelf mee met de tijd.
    .scaleEffect(x: 1, y: height / 4, anchor: .center)
    .frame(height: height)
    .background(Capsule().fill(track))
    .clipShape(Capsule())
    .accessibilityHidden(true)
  }
}

// MARK: - Hulp

extension BlokEntry {
  /// Dezelfde stand, met lichte tekst. In StandBy haalt iOS de achtergrond weg.
  func onDark(_ dark: Bool) -> BlokEntry {
    var copy = self
    copy.onDark = dark
    return copy
  }
}

extension View {
  /// De achtergrond van een widget; die valt weg in StandBy, op een getint startscherm en
  /// op het vergrendelscherm.
  @ViewBuilder func widgetBackground(_ color: Color) -> some View {
    if #available(iOS 17.0, macOS 14.0, *) {
      containerBackground(color, for: .widget)
    } else {
      background(color)
    }
  }

  /// Het beeld schuift omhoog wanneer het gebouw een stap verder is (iOS 17 en later).
  @ViewBuilder func growTransition() -> some View {
    if #available(iOS 17.0, macOS 14.0, *) {
      transition(.push(from: .bottom))
    } else {
      transition(.opacity)
    }
  }

  @ViewBuilder func numericTransition() -> some View {
    if #available(iOS 17.0, macOS 14.0, *) {
      contentTransition(.numericText())
    } else {
      self
    }
  }
}

/// Wat er staat zolang de app nog niets klaarzette: open Blokken één keer.
struct EmptyBlok: View {
  let look: Palette.Look

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Image(systemName: "building.2.fill")
        .font(.system(size: 22, weight: .semibold))
        .foregroundColor(Palette.yellow)
      Spacer(minLength: 0)
      Text(Shared.label("channel", "Samen blokken"))
        .font(.system(size: 15, weight: .bold))
        .foregroundColor(look.ink)
      Text(Shared.label("widget.empty", "Open Blokken in de app"))
        .font(.system(size: 12))
        .foregroundColor(look.soft)
        .lineLimit(2)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}
