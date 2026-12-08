import SwiftUI
import WidgetKit

/// De widgets met je lessen (december 2026): je volgende lessen als lijst (`LessonsWidget`,
/// ook op het vergrendelscherm) en je dag als strook (`DayWidget`). De app zet een tijdlijn
/// van fasen klaar (`src/lessonsWidget.ts`); hier wordt enkel getoond. Wat de widget zelf
/// rekent, zijn de minuten tot je les en de plek van de lijn voor nu, uit de klok.

// MARK: - Wat de app klaarzette

/// Gelijk aan `LessonsWidgetState` in `src/lessonsWidget.ts`. Tijden in seconden sinds 1970.
struct LessonsData: Decodable {
  struct Lesson: Decodable, Hashable {
    let course: String
    let place: String
    let start: String
    let end: String
    let startMin: Int
    let endMin: Int
    let from: Double
    let until: Double
    let tone: String
  }

  struct Phase: Decodable {
    let from: Double
    let title: String
    let date: String
    let today: Bool
    let lessons: [Lesson]
    let next: Int
    let busy: Bool
    let line: String
    let rest: String
    let after: String?
    let free: String?
  }

  let phases: [Phase]
  let labels: [String: String]

  static func load() -> LessonsData? {
    guard let json = Shared.defaults?.string(forKey: "lessons.state"), let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(LessonsData.self, from: data)
  }

  /// De laatste fase die al begon.
  func phase(at date: Date) -> Phase? {
    let now = date.timeIntervalSince1970
    return phases.last(where: { $0.from <= now }) ?? phases.first
  }

  func label(_ key: String, _ fallback: String) -> String { labels[key] ?? fallback }
}

struct LessonsEntry: TimelineEntry {
  let date: Date
  let data: LessonsData?
  let phase: LessonsData.Phase?

  /// De lessen die nog komen, met de eerste vooraan.
  var upcoming: [LessonsData.Lesson] {
    guard let phase else { return [] }
    return Array(phase.lessons.dropFirst(phase.next))
  }

  var done: [LessonsData.Lesson] {
    guard let phase else { return [] }
    return Array(phase.lessons.prefix(phase.next))
  }

  /// Hele minuten tot de volgende les begint; `nil` als ze bezig is of er geen is.
  var minutesToNext: Int? {
    guard let phase, let first = upcoming.first, !phase.busy else { return nil }
    return max(0, Int(ceil((first.from - date.timeIntervalSince1970) / 60)))
  }

  /// "Nu", "over 33 min" (het laatste uur) of "om 10:45".
  var countdown: String {
    guard let data, let first = upcoming.first, let phase else { return "" }
    if phase.busy { return data.label("now", "Nu") }
    if let minutes = minutesToNext, minutes <= 60 {
      return data.label("in", "over %d min").replacingOccurrences(of: "%d", with: String(minutes))
    }
    return data.label("at", "om %@").replacingOccurrences(of: "%@", with: first.start)
  }

  /// De minuut van de dag in Leuven, afgeleid van een les van die dag: zo hoeft de widget
  /// geen tijdzone te kennen.
  var minuteOfDay: Double? {
    guard let phase, phase.today, let first = phase.lessons.first else { return nil }
    return Double(first.startMin) + (date.timeIntervalSince1970 - first.from) / 60
  }
}

struct LessonsProvider: TimelineProvider {
  func placeholder(in context: Context) -> LessonsEntry {
    LessonsEntry(date: Date(), data: nil, phase: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (LessonsEntry) -> Void) {
    let data = LessonsData.load()
    completion(LessonsEntry(date: Date(), data: data, phase: data?.phase(at: Date())))
  }

  /// Een moment bij elke fase, elke minuut in het uur voor een les (voor "over 33 min"), en
  /// elke vijf minuten overdag voor de lijn op de strook. Twaalf uur vooruit; daarna vraagt
  /// WidgetKit een nieuwe tijdlijn.
  func getTimeline(in context: Context, completion: @escaping (Timeline<LessonsEntry>) -> Void) {
    let data = LessonsData.load()
    let now = Date()
    let end = now.addingTimeInterval(12 * 3600)
    var moments = Set<TimeInterval>([now.timeIntervalSince1970])
    if let data {
      for phase in data.phases where phase.from > now.timeIntervalSince1970 && phase.from < end.timeIntervalSince1970 {
        moments.insert(phase.from)
        for lesson in phase.lessons where lesson.from > now.timeIntervalSince1970 && lesson.from < end.timeIntervalSince1970 {
          var minute = lesson.from - 3600
          while minute < lesson.from {
            if minute > now.timeIntervalSince1970 { moments.insert(minute) }
            minute += 60
          }
        }
      }
      var step = (now.timeIntervalSince1970 / 300).rounded(.up) * 300
      while step < end.timeIntervalSince1970 {
        moments.insert(step)
        step += 300
      }
    }
    let entries = moments.sorted().prefix(400).map { moment -> LessonsEntry in
      let date = Date(timeIntervalSince1970: moment)
      return LessonsEntry(date: date, data: data, phase: data?.phase(at: date))
    }
    completion(Timeline(entries: Array(entries), policy: .atEnd))
  }
}

/// Je planning in de app, onder Kalender.
private let planning = URL(string: "vtk://kalender")

// MARK: - De widgets

/// Je volgende lessen: klein, middel en groot op het startscherm, en rond, rechthoekig en als
/// regel op het vergrendelscherm.
struct LessonsWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "LessonsWidget", provider: LessonsProvider()) { entry in
      LessonsView(entry: entry)
    }
    .configurationDisplayName(Shared.label("gallery.lessons", "Je lessen"))
    .description(Shared.label("gallery.lessonsText", "Je volgende lessen, met het lokaal en hoelang nog."))
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    .contentMarginsDisabled()
  }
}

/// Je dag als strook, met je gaten ertussen: middel en groot.
struct DayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "DayWidget", provider: LessonsProvider()) { entry in
      DayView(entry: entry)
    }
    .configurationDisplayName(Shared.label("gallery.day", "Je dag"))
    .description(Shared.label("gallery.dayText", "Je lessen van vandaag als strook, met je gaten ertussen."))
    .supportedFamilies([.systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

struct LessonsView: View {
  let entry: LessonsEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      switch family {
      case .accessoryCircular: LessonsCircular(entry: entry)
      case .accessoryRectangular: LessonsRectangular(entry: entry)
      case .accessoryInline: LessonsInline(entry: entry)
      case .systemLarge: card(LessonsLarge(entry: entry))
      case .systemMedium: card(LessonsMedium(entry: entry))
      default: card(LessonsSmall(entry: entry))
      }
    }
    .widgetURL(planning)
  }

  private func card<Content: View>(_ content: Content) -> some View {
    Group {
      if entry.upcoming.isEmpty {
        NoLessons(entry: entry)
      } else {
        content
      }
    }
    .padding(14)
    .widgetBackground(Color.white)
  }
}

struct DayView: View {
  let entry: LessonsEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      if entry.upcoming.isEmpty {
        NoLessons(entry: entry)
      } else if family == .systemLarge {
        DayLarge(entry: entry)
      } else {
        DayMedium(entry: entry)
      }
    }
    .padding(14)
    .widgetBackground(Color.white)
    .widgetURL(planning)
  }
}

// MARK: - Stukken

private enum Ink {
  static let muted = Palette.muted
  static let rule = Palette.navy.opacity(0.10)
  /// De nu-lijn, `PLANNING.danger` in `src/theme/tokens.ts`.
  static let now = Color(red: 220 / 255, green: 38 / 255, blue: 38 / 255)
  static let doneBlock = Palette.navy.opacity(0.10)
}

/// Het uur in cijfers die niet verspringen.
private struct Hour: View {
  let text: String
  var size: CGFloat = 13
  var color: Color = Palette.navy

  var body: some View {
    Text(text)
      .font(.system(size: size, weight: .bold, design: .rounded))
      .monospacedDigit()
      .foregroundColor(color)
  }
}

/// Een les als regel: het uur met het einde eronder, het vak met het lokaal eronder.
private struct LessonRow: View {
  let lesson: LessonsData.Lesson
  let pill: String?
  let last: Bool

  var body: some View {
    HStack(alignment: .center, spacing: 10) {
      VStack(alignment: .leading, spacing: 0) {
        Hour(text: lesson.start)
        Text(lesson.end)
          .font(.system(size: 10, design: .rounded))
          .foregroundColor(Ink.muted)
      }
      .frame(width: 40, alignment: .leading)
      VStack(alignment: .leading, spacing: 0) {
        Text(lesson.course)
          .font(.system(size: 13, weight: .semibold))
          .foregroundColor(Palette.navy)
          .lineLimit(1)
        if !lesson.place.isEmpty {
          Text(lesson.place)
            .font(.system(size: 11))
            .foregroundColor(Ink.muted)
            .lineLimit(1)
        }
      }
      Spacer(minLength: 4)
      if let pill {
        Text(pill)
          .font(.system(size: 11, weight: .bold, design: .rounded))
          .foregroundColor(Palette.navy)
          .padding(.horizontal, 7)
          .padding(.vertical, 2)
          .background(Capsule().fill(Palette.yellow))
          .lineLimit(1)
      }
    }
    .padding(.vertical, 5)
    .overlay(alignment: .bottom) {
      if !last { Rectangle().fill(Ink.rule).frame(height: 1) }
    }
    .accessibilityElement(children: .combine)
  }
}

/// Zonder lessen: geen rooster gekoppeld, of niets meer deze week.
private struct NoLessons: View {
  let entry: LessonsEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Image(systemName: "calendar")
        .font(.system(size: 20, weight: .semibold))
        .foregroundColor(Palette.navy)
      Spacer(minLength: 0)
      Text(entry.data?.label("empty", "Geen lessen") ?? Shared.label("lessons.empty", "Geen lessen"))
        .font(.system(size: 15, weight: .bold))
        .foregroundColor(Palette.navy)
      Text(entry.data == nil ? Shared.label("lessons.emptyHint", "Open je planning in de app.") : (entry.phase?.line ?? ""))
        .font(.system(size: 12))
        .foregroundColor(Ink.muted)
        .lineLimit(2)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

// MARK: - A · Lijst

/// De volgende les in het groot, met hoeveel er nog komen.
struct LessonsSmall: View {
  let entry: LessonsEntry

  var body: some View {
    let first = entry.upcoming[0]
    VStack(alignment: .leading, spacing: 2) {
      Text(entry.phase?.today == true ? entry.countdown.capitalizedFirst : (entry.phase?.title ?? ""))
        .font(.system(size: 12, weight: .semibold))
        .foregroundColor(Ink.muted)
      Hour(text: first.start, size: 28)
      Text(first.course)
        .font(.system(size: 14, weight: .semibold))
        .foregroundColor(Palette.navy)
        .lineLimit(2)
        .padding(.top, 2)
      Text(first.place)
        .font(.system(size: 12))
        .foregroundColor(Ink.muted)
        .lineLimit(1)
      Spacer(minLength: 0)
      Text(entry.phase?.rest ?? "")
        .font(.system(size: 11, weight: .semibold))
        .foregroundColor(Palette.navy)
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .padding(.horizontal, 8)
        .padding(.vertical, 3)
        .background(Capsule().fill(Ink.rule))
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .accessibilityElement(children: .combine)
  }
}

/// Drie lessen onder elkaar; geel enkel voor hoelang het nog duurt tot de eerste.
struct LessonsMedium: View {
  let entry: LessonsEntry

  var body: some View {
    let lessons = Array(entry.upcoming.prefix(3))
    VStack(alignment: .leading, spacing: 0) {
      if entry.phase?.today == false {
        Text(entry.phase?.title ?? "")
          .font(.system(size: 11, weight: .bold))
          .foregroundColor(Ink.muted)
          .textCase(.uppercase)
          .padding(.bottom, 2)
      }
      ForEach(Array(lessons.enumerated()), id: \.offset) { index, lesson in
        LessonRow(lesson: lesson, pill: index == 0 && entry.phase?.today == true ? entry.countdown : nil, last: index == lessons.count - 1)
      }
      Spacer(minLength: 0)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

/// De hele dag, met wat voorbij is doorgestreept en de volgende dag onderaan.
struct LessonsLarge: View {
  let entry: LessonsEntry

  var body: some View {
    let upcoming = Array(entry.upcoming.prefix(5))
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .firstTextBaseline) {
        Text(entry.phase?.title ?? "")
          .font(.system(size: 15, weight: .bold))
          .foregroundColor(Palette.navy)
        Spacer()
        Text(entry.phase?.date ?? "")
          .font(.system(size: 12))
          .foregroundColor(Ink.muted)
      }
      .padding(.bottom, 4)
      ForEach(Array(entry.done.suffix(2).enumerated()), id: \.offset) { _, lesson in
        HStack(spacing: 10) {
          Hour(text: lesson.start).frame(width: 40, alignment: .leading)
          Text(lesson.course)
            .font(.system(size: 13, weight: .semibold))
            .strikethrough()
            .foregroundColor(Palette.navy)
            .lineLimit(1)
          Spacer(minLength: 4)
          Text(entry.data?.label("until", "tot %@").replacingOccurrences(of: "%@", with: lesson.end) ?? lesson.end)
            .font(.system(size: 11))
            .foregroundColor(Ink.muted)
        }
        .padding(.vertical, 5)
        .opacity(0.45)
        .overlay(alignment: .bottom) { Rectangle().fill(Ink.rule).frame(height: 1) }
      }
      ForEach(Array(upcoming.enumerated()), id: \.offset) { index, lesson in
        LessonRow(lesson: lesson, pill: index == 0 && entry.phase?.today == true ? entry.countdown : nil, last: index == upcoming.count - 1)
      }
      Spacer(minLength: 0)
      if let after = entry.phase?.after {
        Text(after)
          .font(.system(size: 12))
          .foregroundColor(Ink.muted)
          .lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

// MARK: - C · Tijdlijn

/// Van welk uur tot welk uur de strook loopt: minstens 8 tot 18, en ruimer als een les erbuiten valt.
private func window(_ lessons: [LessonsData.Lesson]) -> (Double, Double) {
  let first = lessons.map(\.startMin).min() ?? 8 * 60
  let last = lessons.map(\.endMin).max() ?? 18 * 60
  let from = min(8.0, floor(Double(first) / 60))
  let to = max(18.0, ceil(Double(last) / 60))
  return (from * 60, max(from * 60 + 60, to * 60))
}

/// De dag als één balk, met je drie volgende lessen eronder.
struct DayMedium: View {
  let entry: LessonsEntry

  var body: some View {
    let lessons = entry.phase?.lessons ?? []
    let (from, to) = window(lessons)
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text(entry.phase?.title ?? "")
          .font(.system(size: 13, weight: .bold))
          .foregroundColor(Palette.navy)
        Spacer()
        Text(entry.phase?.free ?? "")
          .font(.system(size: 11, weight: .semibold))
          .foregroundColor(Ink.muted)
      }
      GeometryReader { geo in
        let width = geo.size.width
        let x = { (minute: Double) in (minute - from) / (to - from) * width }
        ZStack(alignment: .topLeading) {
          ForEach(Array(lessons.enumerated()), id: \.offset) { index, lesson in
            RoundedRectangle(cornerRadius: 7)
              .fill(index < (entry.phase?.next ?? 0) ? Ink.doneBlock : Palette.navy)
              .frame(width: max(4, x(Double(lesson.endMin)) - x(Double(lesson.startMin)) - 3), height: 30)
              .offset(x: x(Double(lesson.startMin)))
          }
          if let now = entry.minuteOfDay, now >= from, now <= to {
            Rectangle().fill(Ink.now).frame(width: 2, height: 38).offset(x: x(now) - 1, y: -4)
          }
        }
      }
      .frame(height: 30)
      .padding(.top, 10)
      HStack {
        Hour(text: "\(Int(from / 60)):00", size: 10, color: Ink.muted)
        Spacer()
        Hour(text: "\(Int((from + to) / 120)):00", size: 10, color: Ink.muted)
        Spacer()
        Hour(text: "\(Int(to / 60)):00", size: 10, color: Ink.muted)
      }
      .padding(.top, 5)
      Spacer(minLength: 0)
      VStack(alignment: .leading, spacing: 2) {
        ForEach(Array(entry.upcoming.prefix(3).enumerated()), id: \.offset) { _, lesson in
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            Hour(text: lesson.start, size: 12)
            Text(lesson.course)
              .font(.system(size: 12, weight: .semibold))
              .foregroundColor(Palette.navy)
              .lineLimit(1)
            Spacer(minLength: 4)
            Text(lesson.place)
              .font(.system(size: 12))
              .foregroundColor(Ink.muted)
              .lineLimit(1)
          }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .accessibilityElement(children: .combine)
  }
}

/// De dag onder elkaar, met elke les op haar uur en een rode lijn voor nu.
struct DayLarge: View {
  let entry: LessonsEntry

  var body: some View {
    let lessons = entry.phase?.lessons ?? []
    let (from, to) = window(lessons)
    VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text(entry.phase?.date.capitalizedFirst ?? "")
          .font(.system(size: 15, weight: .bold))
          .foregroundColor(Palette.navy)
        Spacer()
        if let free = entry.phase?.free {
          Text(free)
            .font(.system(size: 11, weight: .bold))
            .foregroundColor(Palette.yellow)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(Capsule().fill(Palette.navy))
        }
      }
      GeometryReader { geo in
        let height = geo.size.height
        let y = { (minute: Double) in (minute - from) / (to - from) * height }
        ZStack(alignment: .topLeading) {
          ForEach(Array(stride(from: from, through: to, by: 120).enumerated()), id: \.offset) { _, minute in
            Hour(text: "\(Int(minute / 60)):00", size: 10, color: Ink.muted)
              .offset(y: y(minute) - 6)
            Rectangle().fill(Palette.navy.opacity(0.08)).frame(height: 1).padding(.leading, 38).offset(y: y(minute))
          }
          ForEach(Array(lessons.enumerated()), id: \.offset) { index, lesson in
            let done = index < (entry.phase?.next ?? 0)
            VStack(alignment: .leading, spacing: 0) {
              Text(lesson.course)
                .font(.system(size: 12, weight: .bold))
                .lineLimit(1)
              Text(lesson.place.isEmpty ? lesson.start : "\(lesson.start) · \(lesson.place)")
                .font(.system(size: 11))
                .lineLimit(1)
                .opacity(0.8)
            }
            .foregroundColor(done ? Ink.muted : .white)
            .padding(.horizontal, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: max(14, y(Double(lesson.endMin)) - y(Double(lesson.startMin)) - 3))
            .background(RoundedRectangle(cornerRadius: 8).fill(done ? Ink.doneBlock : Palette.navy))
            .padding(.leading, 44)
            .offset(y: y(Double(lesson.startMin)))
          }
          if let now = entry.minuteOfDay, now >= from, now <= to {
            Rectangle().fill(Ink.now).frame(height: 2).padding(.leading, 38).offset(y: y(now) - 1)
          }
        }
      }
      .padding(.top, 12)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .accessibilityElement(children: .combine)
  }
}

// MARK: - D · Vergrendelscherm

/// Boven de klok: hoeveel lessen er nog komen en wanneer je vrij bent.
struct LessonsInline: View {
  let entry: LessonsEntry

  var body: some View {
    Label(entry.phase?.line ?? Shared.label("lessons.empty", "Geen lessen"), systemImage: "book.closed")
  }
}

/// De minuten tot je les als ring, die vol loopt in het laatste uur.
struct LessonsCircular: View {
  let entry: LessonsEntry

  var body: some View {
    if let first = entry.upcoming.first, let phase = entry.phase {
      if phase.busy {
        ZStack {
          AccessoryWidgetBackground()
          VStack(spacing: 0) {
            Text(entry.data?.label("now", "Nu") ?? "Nu").font(.system(size: 12, weight: .bold))
            Text(first.end).font(.system(size: 11, weight: .semibold, design: .rounded)).monospacedDigit()
          }
        }
      } else if let minutes = entry.minutesToNext, minutes <= 60 {
        ProgressView(
          timerInterval: Date(timeIntervalSince1970: first.from - 3600)...Date(timeIntervalSince1970: first.from),
          countsDown: false
        ) {
          EmptyView()
        } currentValueLabel: {
          VStack(spacing: -2) {
            Text("\(minutes)").font(.system(size: 18, weight: .bold, design: .rounded))
            Text("min").font(.system(size: 9, weight: .semibold))
          }
        }
        .progressViewStyle(.circular)
        .widgetAccentable()
      } else {
        ZStack {
          AccessoryWidgetBackground()
          Text(first.start).font(.system(size: 14, weight: .bold, design: .rounded)).monospacedDigit()
        }
      }
    } else {
      ZStack {
        AccessoryWidgetBackground()
        Image(systemName: "book.closed")
      }
    }
  }
}

/// Je drie volgende lessen, de eerste vet.
struct LessonsRectangular: View {
  let entry: LessonsEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      if entry.upcoming.isEmpty {
        Text(entry.phase?.line ?? Shared.label("lessons.empty", "Geen lessen"))
          .font(.system(size: 13, weight: .semibold))
          .lineLimit(2)
      } else {
        if entry.phase?.today == false {
          Text(entry.phase?.title ?? "").font(.system(size: 12, weight: .bold)).widgetAccentable()
        }
        ForEach(Array(entry.upcoming.prefix(entry.phase?.today == false ? 2 : 3).enumerated()), id: \.offset) { index, lesson in
          HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(lesson.start)
              .font(.system(size: 13, weight: .bold, design: .rounded))
              .monospacedDigit()
              .frame(width: 40, alignment: .leading)
            Text(lesson.course)
              .font(.system(size: 13, weight: index == 0 ? .bold : .regular))
              .lineLimit(1)
          }
          .opacity(index == 0 ? 1 : 0.8)
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

private extension String {
  /// "dinsdag 8 december" wordt "Dinsdag 8 december"; "over 33 min" wordt "Over 33 min".
  var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
