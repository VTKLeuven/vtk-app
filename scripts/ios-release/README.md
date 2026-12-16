# iOS bouwen zonder EAS

`.github/workflows/ios-release.yml` bouwt de app voor de App Store op een
macOS-runner van GitHub en zet ze in TestFlight. Zo telt een build niet mee voor
de limiet van EAS (15 per platform per maand), en voor een publieke repo zijn die
runners gratis. Android doet hetzelfde in `android-release.yml`.

Met de hand start je **Actions › App naar de stores** (`release.yml`): enkel de
versie, iOS en Android samen.
Vanuit vtk.be (**Admin › App › App releases**) start de site `ios-release.yml` zelf,
met al haar inputs.

## Wat de workflow doet

1. `npm ci`, en de versie en het buildnummer in `app.json`: de versie uit
   `app.json` (of wat je opgeeft), het buildnummer is het hoogste dat App Store
   Connect kent plus één. Ook het kanaal van expo-updates (`production`) komt
   erin; dat deed EAS vroeger zelf.
2. `expo prebuild --platform ios` met `APP_VARIANT=production` en
   `VTK_FAMILY_CONTROLS=1`, zoals het profiel `production` in `eas.json`.
3. Het distributiecertificaat in een tijdelijke keychain, en per doel (de app, de
   widget en de twee extensies van het slot) een App Store-profiel. Bestaat er
   geen geldig profiel met dit certificaat, dan maakt `asc.mjs` er een.
4. `signing.cjs` zet elk doel op handmatig ondertekenen met zijn profiel.
5. `xcodebuild archive` en `-exportArchive`, en `altool` laadt de `.ipa` op.

Daarna gaat het zoals bij EAS: in App Store Connect de build aan de versie
koppelen en Submit for Review (zie `docs/release.md`).

## Eenmalig

1. **Een API-sleutel van App Store Connect met de rol Admin.** Users and Access ›
   Integrations › App Store Connect API › Team Keys › +. Enkel Admin mag
   certificaten en profielen maken. Download de `.p8` (dat kan maar één keer) en
   noteer de Key ID en de Issuer ID bovenaan die pagina.
2. **Het certificaat en de secrets**, met `gh` ingelogd als iemand die secrets mag
   zetten in de repo's:

   ```
   scripts/ios-release/setup.sh ~/Downloads/AuthKey_XXXX.p8 <key-id> <issuer-id> \
     VTKLeuven/vtk-app d1ff1cult0/schuss-elo
   ```

   Dat maakt één Apple Distribution-certificaat voor beide apps en zet vijf
   secrets: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `IOS_DIST_P12_BASE64`
   en `IOS_DIST_P12_PASSWORD`. Het certificaat blijft in
   `~/.config/vtk-ios-release`; zet het met zijn wachtwoord in de
   wachtwoordkluis van IT en verwijder dan de lokale kopie.

Het certificaat is een jaar geldig. Vervalt het, verwijder dan
`~/.config/vtk-ios-release` (of haal het uit de kluis weg) en draai `setup.sh`
opnieuw; de profielen maakt de workflow zelf opnieuw.

## Vallen

- **Een versie die Apple al goedkeurde, neemt geen build meer aan** (ITMS-90186,
  "train is closed"). Verhoog dan `version` in `app.json`, of geef een hogere
  versie op bij het starten.
- **Een capability erbij** (een nieuwe extensie, een entitlement) moet eerst op
  de bundle ID staan bij Apple (developer.apple.com › Identifiers). Apple maakt
  de bestaande profielen van die bundle ID dan ongeldig, en de workflow maakt er
  bij de volgende build een nieuw met de capability erin.
- **`macos-26` en Xcode 26** zijn nodig voor het icoon (`assets/vtk.icon`).
