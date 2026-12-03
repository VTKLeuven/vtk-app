import Foundation
import ManagedSettings
import ManagedSettingsUI
import UIKit

/// Wat je ziet op een app die op slot staat. De tekst komt uit de app
/// (`setLabels`), zodat ze de gekozen taal volgt.
class FocusShield: ShieldConfigurationDataSource {
  private func shield() -> ShieldConfiguration {
    let defaults = UserDefaults(suiteName: "group.be.vtk.app")
    let text = { (key: String, fallback: String) in defaults?.string(forKey: "label.\(key)") ?? fallback }
    let navy = UIColor(red: 14 / 255, green: 26 / 255, blue: 54 / 255, alpha: 1)
    let yellow = UIColor(red: 1, green: 210 / 255, blue: 63 / 255, alpha: 1)
    return ShieldConfiguration(
      backgroundColor: yellow,
      title: ShieldConfiguration.Label(text: text("shieldTitle", "Je bent aan het blokken"), color: navy),
      subtitle: ShieldConfiguration.Label(text: text("shieldBody", "Pauzeer of stop in de VTK-app."), color: navy),
      primaryButtonLabel: ShieldConfiguration.Label(text: text("shieldClose", "Sluiten"), color: yellow),
      primaryButtonBackgroundColor: navy
    )
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { shield() }

  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
    shield()
  }
}
