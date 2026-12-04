import CoreGraphics
import ExpoModulesCore
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Eén laag: een tekening uit `sources`, op `x`, `y` en `w` bij `h` blokjes.
struct ArtLayer: Record {
  @Field var source: String = ""
  @Field var x: Double = 0
  @Field var y: Double = 0
  @Field var w: Double = 0
  @Field var h: Double = 0
}

/// Gelijk aan `ArtPiece` in `src/focus.ts`.
struct ArtPiece: Record {
  @Field var name: String = ""
  @Field var width: Double = 0
  @Field var height: Double = 0
  @Field var scale: Double = 1
  @Field var maxPixels: Double = 0
  @Field var layers: [ArtLayer] = []
}

/// De beelden van de widgets (`src/blokken/widget.ts`): de app legt de tekeningen op elkaar
/// en bewaart het resultaat als PNG in de app group, onder `art/<set>/<naam>.png`. De widget
/// en de Live Activity lezen ze daar; zelf tekenen ze niets.
enum WidgetArt {
  static var root: URL? {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: VtkFocusModule.group)?
      .appendingPathComponent("art", isDirectory: true)
  }

  static func draw(set: String, keep: [String], sources: [String: String], pieces: [ArtPiece]) throws -> Bool {
    guard let root, isName(set) else { return false }
    let folder = root.appendingPathComponent(set, isDirectory: true)
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

    var images: [String: CGImage] = [:]
    for (id, base64) in sources {
      guard
        let data = Data(base64Encoded: base64),
        let source = CGImageSourceCreateWithData(data as CFData, nil),
        let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
      else { continue }
      images[id] = image
    }

    for piece in pieces where isName(piece.name) {
      guard let image = compose(piece, images) else { continue }
      try write(image, to: folder.appendingPathComponent("\(piece.name).png"))
    }

    // Wat geen widget en geen Live Activity meer toont, mag weg.
    let kept = Set([set] + keep)
    for url in (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
    where !kept.contains(url.lastPathComponent) {
      try? FileManager.default.removeItem(at: url)
    }
    return true
  }

  /// Bij uitloggen: geen enkel beeld blijft staan.
  static func clear() {
    guard let root else { return }
    try? FileManager.default.removeItem(at: root)
  }

  /// Enkel letters, cijfers en een streepje: een naam wordt nooit een pad.
  private static func isName(_ name: String) -> Bool {
    !name.isEmpty && name.count <= 64 && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
  }

  private static func context(width: Int, height: Int) -> CGContext? {
    guard let space = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
    return CGContext(
      data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
      space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )
  }

  /// De lagen op elkaar, met de naaste buur zodat elk blokje scherp blijft. Is het beeld
  /// groter dan `maxPixels`, dan wordt het daarna in één keer verkleind.
  private static func compose(_ piece: ArtPiece, _ images: [String: CGImage]) -> CGImage? {
    let scale = max(0.25, piece.scale)
    let width = max(1, Int((piece.width * scale).rounded()))
    let height = max(1, Int((piece.height * scale).rounded()))
    guard let canvas = context(width: width, height: height) else { return nil }
    canvas.interpolationQuality = .none
    for layer in piece.layers {
      guard let image = images[layer.source] else { continue }
      // CoreGraphics telt van onderen; de app van boven.
      let rect = CGRect(
        x: layer.x * scale,
        y: Double(height) - (layer.y + layer.h) * scale,
        width: layer.w * scale,
        height: layer.h * scale
      )
      canvas.draw(image, in: rect)
    }
    guard let full = canvas.makeImage() else { return nil }
    let pixels = Double(width * height)
    guard piece.maxPixels > 0, pixels > piece.maxPixels else { return full }

    let shrink = (piece.maxPixels / pixels).squareRoot()
    let small = (max(1, Int(Double(width) * shrink)), max(1, Int(Double(height) * shrink)))
    guard let smaller = context(width: small.0, height: small.1) else { return full }
    smaller.interpolationQuality = .high
    smaller.draw(full, in: CGRect(x: 0, y: 0, width: small.0, height: small.1))
    return smaller.makeImage() ?? full
  }

  /// Eerst ernaast en dan op zijn plaats, zodat de widget nooit een half beeld leest.
  private static func write(_ image: CGImage, to url: URL) throws {
    let temporary = url.deletingLastPathComponent().appendingPathComponent(".\(UUID().uuidString).png")
    guard let destination = CGImageDestinationCreateWithURL(temporary as CFURL, UTType.png.identifier as CFString, 1, nil) else {
      return
    }
    CGImageDestinationAddImage(destination, image, nil)
    guard CGImageDestinationFinalize(destination) else {
      try? FileManager.default.removeItem(at: temporary)
      return
    }
    if FileManager.default.fileExists(atPath: url.path) {
      _ = try FileManager.default.replaceItemAt(url, withItemAt: temporary)
    } else {
      try FileManager.default.moveItem(at: temporary, to: url)
    }
  }
}
