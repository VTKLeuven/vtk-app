# Naar de App Store en de Play Store

Wat er nodig is om de app in beide stores te krijgen, en wat er daarna anders
is. De preview (APK's, Expo Go op iPhone) blijft werken zoals ervoor; de stores
komen er naast.

## Wat al geregeld is in de repo

- **`eas.json`**: het profiel `production` bouwt een `.aab` voor Android en een
  App Store-build voor iOS, op het kanaal `production`. `appVersionSource` staat
  op `remote`: EAS houdt het buildnummer (iOS) en de `versionCode` (Android) bij
  en verhoogt ze bij elke build (`autoIncrement`). Enkel `version` in `app.json`
  (de versie die gebruikers zien) zet je zelf. Is een versie eenmaal goedgekeurd,
  dan neemt Apple er geen build meer onder aan, ook niet voor TestFlight
  (ITMS-90186, "train is closed"): verhoog dan eerst `version`.
- **`runtimeVersion`** hangt af van de variant (`app.config.ts`): de preview houdt
  `exposdk:58.0.0` voor Expo Go, de stores krijgen de `fingerprint`-policy. Zo
  komt een update in de stores enkel aan bij een build met dezelfde native kant.
  `APP_VARIANT=production` staat in het buildprofiel én als EAS-variabele in de
  omgeving `production`.
- **Toestemmingen** zijn uitgedund tot wat de app gebruikt. Android vraagt geen
  `READ_MEDIA_IMAGES`/`VIDEO`/`AUDIO` meer (een foto bewaren heeft vanaf Android
  13 geen leesrecht nodig), en dus ook geen verklaring onder het fotobeleid van
  Google. iOS heeft geen microfoon, herinneringen, "altijd"-locatie of beweging
  meer in zijn `Info.plist`; dat waren standaardteksten in het Engels voor iets
  dat de app nooit vraagt, en daar stelt App Review vragen over.
- **Enkel iPhone** (`supportsTablet: false`). Met iPad-ondersteuning eist Apple
  iPad-screenshots en test het de app op een iPad, en ze is voor een telefoon
  ontworpen. Eens een versie met iPad in de store staat, kan je die
  ondersteuning niet meer weghalen; omgekeerd kan het later wel.
- **Account verwijderen** staat onder Meer -> je naam, als eigen rij onder
  "Account", en opent `vtk.be/account#privacy` in de app (`web.tsx`), niet in
  Safari. Apple eist dat (richtlijn 5.1.1(v)) voor elke app waarin je een
  account kan aanmaken, en de login linkt naar `/registreren`. Tot 1.7.2 opende
  de link in Safari, zonder de sessie van de app: de reviewer moest opnieuw
  inloggen, en Apple keurde de app daarop af (december 2026).
- **Geen cookiebanner in de app.** Elke WebView zet op vtk.be de cookiekeuze
  op "essential" (`essentialCookiesOnly` in `src/webView.ts`), dus Umami en
  Sentry van de site starten in de app nooit. Apple vroeg naar cookies
  (richtlijn 2.1) omdat de banner over de login hing; het antwoord staat in
  `docs/store.md` bij de notities voor de reviewer.
- `ITSAppUsesNonExemptEncryption: false` staat er al, dus geen exportvragen bij
  elke upload.
- **Het icoon op iOS is `assets/vtk.icon`** (`ios.icon` in `app.json`), een
  bundel van Icon Composer voor het Liquid Glass van iOS 26: het logo als één
  platte vectorlaag (`Assets/vtk.svg`) in navy op geel, met een donkere variant
  (geel op navy) en een getinte. Het glas, de schaduw en de rand tekent iOS zelf;
  zet die dus niet in de laag. Aanpassen doe je in Icon Composer, dat bij Xcode
  26 hoort. Oudere iOS-versies krijgen een plat icoon dat Xcode bij de build uit
  dezelfde bundel maakt. `assets/icon.png` blijft het icoon van Android en Expo
  Go: wijzig je het ene, wijzig dan het andere mee. Een ander icoon komt enkel
  met een nieuwe build, niet met `eas update`.

## Wat jij moet doen

Volg de volgorde; de eerste build van iOS vraagt een Apple-login met 2FA, en dat
kan enkel interactief.

### 1. Eenmalig: de accounts

**Apple** (developer.apple.com, App Store Connect)

- Kijk na of het account op naam van VTK staat (organisatie, met D-U-N-S) of op
  een persoon. In de App Store staat de naam van het account als verkoper; voor
  een persoonlijk account is dat jouw naam.
- Voor een gratis app is er geen overeenkomst voor betaalde apps nodig.

**Google** (play.google.com/console)

- Maak de app aan: **Create app**, naam "VTK Leuven", standaardtaal Nederlands,
  App, Gratis. Package name komt bij de eerste upload: `be.vtk.app`.
- **Persoonlijk account van na november 2023?** Dan eist Google een gesloten test
  met minstens 12 testers, 14 dagen aan één stuk, vóór je naar productie mag.
  Voor een organisatieaccount geldt dat niet. Begin daar dus vroeg mee.
- **Een serviceaccount voor `eas submit`**: in Google Cloud (hetzelfde project
  als de Play Console of een nieuw) een serviceaccount maken, er een JSON-sleutel
  van downloaden, en in de Play Console onder **Users and permissions** dat
  e-mailadres uitnodigen met rechten om releases te beheren. Laad de sleutel op
  bij EAS, dan kan iedereen van het team indienen zonder het bestand:
  `npx eas-cli@latest credentials --platform android` -> production -> Google
  Service Account. Lokaal staat `google-service-account.json` in `.gitignore`.

### 2. Bouwen

```
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest build --profile production --platform android
```

- **iOS** vraagt je Apple ID en 2FA. Laat EAS alles maken: de bundle ID
  `be.vtk.app`, het distributiecertificaat, het provisioning profile, en zeg
  **ja** op de push-sleutel (APNs). Die zit nu al in de app; zonder sleutel geen
  pushberichten op iPhone.
- **Android** maakt een keystore aan die EAS bewaart. Raak hem niet kwijt: met
  Play App Signing is het de uploadsleutel, en die vervangen vraagt een aanvraag
  bij Google.

### 3. Indienen

**iOS**

```
npx eas-cli@latest submit --platform ios --latest
```

De app staat al in App Store Connect als "VTK Leuven" ("VTK" was bezet; onder
het icoon staat wel "VTK", dat komt uit `app.json`). Haar Apple ID staat als
`ascAppId` in `eas.json`, zodat `eas submit` ze niet zelf probeert aan te maken:
dat lukte niet, omdat Apple bij de eerste app van een team een bedrijfsnaam
vraagt die EAS niet meegeeft. Het commando zet de build in TestFlight. Test eerst via TestFlight op een echte
iPhone: dat is de eerste keer dat de app als eigen build op iOS draait, met push,
camera en agenda. Daarna in App Store Connect:

- **App Information**: categorie (Education of Lifestyle), privacybeleid
  `https://vtk.be/privacy`, leeftijdsclassificatie (vragenlijst; alcohol op
  evenementen telt als "infrequent/mild references").
- **App Privacy**: de gegevens die de app aan VTK doorgeeft. Naam, e-mailadres
  en een gebruikers-ID (je account), aankopen (tickets, broodjes), en een
  apparaat-ID voor push. Gekoppeld aan de gebruiker, niet voor tracking. Je
  locatie verlaat het toestel niet en telt dus niet als verzameld.
- **Versie 1.0**: screenshots voor de 6.9"-iPhone (1320 x 2868, minstens drie),
  beschrijving, trefwoorden, support-URL (`https://vtk.be/contact`).
- **App Review Information**: een **testaccount met wachtwoord** op vtk.be, geen
  KU Leuven-login (de reviewer heeft er geen). Werk de onboarding en de
  studiebevestiging voor dat account af, anders botst de reviewer op de poort.
  Zet in de notities wat het is: de app van de studentenvereniging van de
  ingenieurs aan de KU Leuven; tickets en broodjes worden betaald via Mollie in
  de browser omdat het fysieke evenementen en eten zijn (richtlijn 3.1.3(e));
  de ticketscanner verschijnt enkel voor wie scanrechten heeft.

**Android**

De **eerste** upload moet met de hand; Google laat een API pas toe nadat de app
één keer een build heeft. Download de `.aab` van de build op expo.dev en zet ze
in de Play Console onder **Testing -> Internal testing -> Create release**. Vanaf
dan:

```
npx eas-cli@latest submit --platform android --latest
```

Dat zet een build als concept op de interne testtrack (`eas.json`). Daarnaast
onder **Policy -> App content**:

- privacybeleid `https://vtk.be/privacy`;
- **App access**: hetzelfde testaccount met wachtwoord, met dezelfde uitleg;
- advertenties: nee; doelgroep: 18+ (studenten, geen kinderen);
- vragenlijst voor de inhoudsclassificatie;
- **Data safety**: dezelfde gegevens als bij Apple (naam, e-mail, gebruikers-ID,
  aankopen, apparaat-ID voor push), versleuteld onderweg, verwijderbaar via
  `vtk.be/account`.

En de **Store listing**: korte beschrijving (80 tekens), volledige beschrijving,
icoon 512 x 512, feature graphic 1024 x 500, minstens twee telefoonscreenshots.

### 4. Release

- Apple: in App Store Connect de build aan versie 1.0 koppelen en **Submit for
  Review**. Een eerste review duurt meestal één tot twee dagen.
- Google: van intern naar gesloten test (en de 14 dagen, zie hoger) en dan naar
  productie. De eerste review kan enkele dagen duren.

## Een nieuwe versie naar de stores

Zo ging 1.1.0 (november 2026, nieuw icoon): versie 1.0.0 was ingediend bij Apple
maar nog niet vrijgegeven, en een versie die Apple al goedkeurde kan je niet
opnieuw indienen. Dus:

1. `version` in `app.json` omhoog. Het buildnummer en de `versionCode` doet EAS.
2. `npx eas-cli@latest build --profile production --platform all`.
3. `npx eas-cli@latest submit --platform ios --latest` en, eens het
   serviceaccount er is, hetzelfde voor `android`.
4. In App Store Connect een nieuwe versie met hetzelfde nummer, de nieuwe build
   eraan koppelen, "What's New" uit `docs/store.md`, en **Submit for Review**.
   Stond de vorige versie nog in review of was ze nog niet vrijgegeven, trek ze
   dan eerst terug of hernoem ze naar het nieuwe nummer.

## Bouwen zonder EAS

EAS bouwt maar 15 keer per platform per maand. Daarom kan het ook zonder, op de
runners van GitHub Actions, die voor een publieke repo gratis zijn:

- **Android**: `.github/workflows/android-release.yml` bouwt en ondertekent de
  `.aab` en zet ze op een track in de Play Console.
- **iOS**: `.github/workflows/ios-release.yml` bouwt op macOS, ondertekent en
  laadt op naar TestFlight. Wat er eenmalig voor nodig is, staat in
  `scripts/ios-release/README.md`.

**Met de hand: Actions › "App naar de stores"** (`release.yml`, december 2026). Je vult
enkel de versie in (`1.7.4`) en drukt op Run; Android en iOS bouwen tegelijk. Android gaat
naar productie en wordt ingediend; wil Google dat niet vanzelf (een afgekeurde of lopende
review), dan probeert de build het nog eens zonder indienen, en dien je in de Play Console
zelf in. iOS gaat naar TestFlight; koppelen aan de versie en indienen doe je in App Store
Connect. Faalt één platform, dan herstart "Re-run failed jobs" enkel dat ene.

Die twee met alle opties ("Android, alle opties" en "iOS, alle opties") blijven voor
vtk.be: **Admin › App › App releases** (recht `app.release`) start ze met hun inputs
(`lib/app-releases.ts` op de site, ook voor SchussElo). Haal daar geen input weg zonder
de site mee te nemen: GitHub weigert een input die de workflow niet kent.

**De nummers gaan vanzelf.** iOS neemt het hoogste buildnummer in App Store Connect plus
één, Android het hoogste versionCode dat Google Play kent plus één
(`scripts/play-version-code.mjs`: elke bundle die ooit opgeladen werd en wat er op een
track staat). Tot 16 december 2026 was dat voor Android `ANDROID_BASE_VERSION_CODE` plus
het runnummer, en dat liep uit de pas met EAS ("Version code 26 has already been used").
`eas build` blijft werken naast deze twee; beide zetten het kanaal `production` in de
build.

**Build en update moeten dezelfde config zien** (17 december 2026). Met de
`fingerprint`-policy komt een update enkel aan bij een build waarvan de hele Expo-config
gelijk is, en `eas update --environment production` rekent die op je eigen machine met de
EAS-omgeving `production` (`APP_VARIANT`, `VTK_FAMILY_CONTROLS=1`). Daarom staat het kanaal
(`updates.requestHeaders`) in `app.config.ts` en niet in een stap van de workflow, en
zetten beide workflows `VTK_FAMILY_CONTROLS=1`, ook Android: die vlag verandert de config
voor beide platformen. Tot die dag schreef de workflow het kanaal in `app.json` en zette
Android de vlag niet, en geen enkele update kwam bij 1.7.3 aan. Zet een nieuwe
omgevingsvariabele die `app.config.ts` leest dus in de workflow én bij EAS. Versie,
versionCode en buildnummer tellen niet mee. Bouw je met EAS, zet dan de teller van EAS eerst gelijk met wat de stores al
hebben: `npx eas-cli@latest build:version:set -p android -e production` op de hoogste
versionCode in de Play Console (en voor iOS hetzelfde met het buildnummer).

**"The job was not acquired by Runner"** bij iOS: GitHub had geen Mac vrij. Dat ligt niet
aan de app; kies "Re-run failed jobs", of bouw die keer met EAS.

## Na de release

**JavaScript-wijzigingen** blijven over de lucht gaan, maar naar de stores pas
wanneer je dat zelf beslist. De preview krijgt zoals altijd elke push naar
`main`. Voor de stores:

```
npx eas-cli@latest update --branch production --environment production --message "..."
```

Een agent publiceert dat sinds 14 december 2026 zelf na de preview-update, zonder OK,
zodra een wijziging enkel JavaScript of assets raakt, en zegt welke commits meegingen. Wanneer dat kan en hoe, staat
in `AGENTS.md` onder "De stores".

**Wanneer een update aankomt** (december 2026, `src/updates.ts`): de app vraagt kort
na de start en telkens ze terug in beeld komt (hoogstens om de vijf minuten) of er een
update is, en downloadt ze. Ze laadt die in wanneer je de app opent nadat ze minstens
vijf minuten weg was, of bij een koude start; nooit tijdens inloggen, betalen, een
pagina van de admin of de scanner aan de deur. Een themawissel laadt ze ook meteen in.
Onderaan Meer › Profiel staat welke commit en welke update een toestel draait. Die
commit komt uit `metro.config.js` (`EXPO_PUBLIC_COMMIT`), bewust niet uit `extra`
in `app.config.ts`: dat telt mee in de fingerprint, en dan kwam geen update nog bij
een store-build aan.

`--environment production` is niet optioneel: daar komt `APP_VARIANT` vandaan,
en zonder krijgt de update de runtime van Expo Go en bereikt ze geen enkele
store-build. Het kanaal `production` leest standaard van de branch met dezelfde
naam.

**Een native wijziging** (een module erbij, iets in `app.json` dat in de build
zit, een SDK-sprong) vraagt een nieuwe build, een hogere `version` in `app.json`
en een nieuwe review. Door de fingerprint komt een update die die nieuwe native
kant nodig heeft, niet bij een oudere store-build aan; ze wacht op de nieuwe.

## Een native fix op een branch, terwijl main blijft updaten

Een native wijziging op `main` verandert de fingerprint. Vanaf die push komt geen enkele
productie-update nog aan bij de store-build die mensen hebben, en dat blijft zo tot Apple
de nieuwe versie goedkeurt en ze live staat. Dat kan dagen duren. Daarom gaat een native
fix sinds 21 december 2026 op een eigen branch, en blijft `main` op de runtime van de
store:

1. **Maak de branch van `main`** en zet daar enkel de native wijziging op (wat in
   `modules/`, `targets/` of de Expo-config zit), plus een hogere `version` in `app.json`.
   JavaScript dat ook zonder de nieuwe native kant werkt, hoort op `main`: dat gaat meteen
   als update mee.
2. **Reken de fingerprint na**, op `main` en op de branch, voor beide platformen:
   `APP_VARIANT=production VTK_FAMILY_CONTROLS=1 npx expo-updates runtimeversion:resolve --platform <ios|android>`.
   Op `main` moet ze gelijk blijven aan die van de store-build; op de branch verschilt ze
   enkel op het platform dat de fix raakt. `version` telt niet mee.
3. **Bouw uit een schone worktree van de branch** (`git worktree add`, met `node_modules`
   als symlink): `npx eas-cli@latest build --profile production --platform ios`, en daarna
   `npx eas-cli@latest submit --platform ios --profile production --id <build>`. De runtime
   van de build staat in de IPA, in `Payload/VTK.app/EXUpdates.bundle/fingerprint`.
4. **Werk gewoon verder op `main`** en publiceer updates zoals altijd. Zet intussen geen
   native wijziging op `main`; reken bij elke push na dat de fingerprint niet bewoog.
5. **Is de versie goedgekeurd en live**, merge dan de branch in `main` en publiceer meteen
   een productie-update: vanaf dan heeft `main` de runtime van de nieuwe build. Wie de
   nieuwe versie al had, draaide tot dan de JavaScript uit de build zelf; wie de app nog
   niet bijwerkte, krijgt geen updates meer tot hij dat doet.

Zet de runtime niet met de hand vast (`runtimeVersion` als tekst in `app.config.ts`) om
oude en nieuwe build allebei te bereiken. Zolang dat zo staat, beschermt de fingerprint
niets meer, en een native wijziging van iemand anders stuurt dan updates naar builds die
ze niet aankunnen. Een `.fingerprintignore` helpt ook niet: een bestand weglaten verandert
de hash van zijn map evengoed.

### Nu: iOS 1.7.4 op `ios-slot-54`

Stand op 21 december 2026.

| | `main` | `ios-slot-54` |
|---|---|---|
| Commit | vanaf `8b84f9cc` | `c7a78b88` |
| `version` in `app.json` | 1.7.2 | 1.7.4 |
| Runtime iOS | `fed85056…` (= de store-build 1.7.3) | `97fc8003…` |
| Runtime Android | `4a1345e1…` | `4a1345e1…` (gelijk) |

- **Wat erin zit**: het slot op een iPhone (intake #54: na pauzeren en hervatten bleven
  de apps open) en `invalidDateComponents` (een lid kon zijn apps nooit op slot zetten).
  Enkel `FocusLock.swift`, `VtkFocusModule.swift` en `FocusMonitor.swift`; de uitleg
  staat op de branch in `docs/blokken-slot.md`. Op `main` staat enkel de JavaScript
  daarvoor (`relockOnIos` in `src/focus.ts`), en die werkt met beide builds.
- **De build**: EAS-build `b3905371` (1.7.4, buildnummer 32), met kanaal `production` en
  runtime `97fc8003…` in de IPA nagekeken. Op 21 december 2026 opgeladen naar App Store
  Connect (submission `384188f4`). Koppelen aan versie 1.7.4 en **Submit for Review** doe
  je daar zelf.
- **Android heeft geen nieuwe build nodig.** De fix raakt enkel iOS, en ook na de merge
  blijft de Android-fingerprint gelijk. Android 1.7.3 houdt zijn eigen manier van
  publiceren (zie `AGENTS.md`).
- **Is 1.7.4 live in de App Store**:
  1. `git merge ios-slot-54` op `main`, en `npm run check`.
  2. Reken na dat de iOS-runtime nu `97fc8003…` is.
  3. Push, en publiceer de preview- en de productie-update zoals altijd.
  4. Haal dit deel ("Nu: iOS 1.7.4") weg en de regel erover in `AGENTS.md`, en verwijder
     de branch.
- **Moet er intussen nog een iOS-build**, bouw dan van `ios-slot-54` na een merge van
  `main` erin, nooit van `main` zelf: zonder de fix zou die build het slot weer breken.

**Het slot bij samen blokken** vraagt een entitlement van Apple en een verklaring
bij Google. Wat je daarvoor doet, staat in `docs/blokken-slot.md`.

**Push op Android** loopt via Firebase (FCM), project `vtk-app` (sinds 13
december 2026). Twee stukken: `google-services.json` staat in de repo en in
`app.json` (`android.googleServicesFile`), en de sleutel om te versturen (een
service account `firebase-adminsdk` van dat project) staat bij EAS onder
Credentials › Android › be.vtk.app › FCM V1. Het bestand is geen geheim (het zit
in elke APK, en zijn sleutel werkt enkel voor `be.vtk.app`) en staat bewust in de
repo en niet als variabele bij EAS: `eas update` rekent de fingerprint op je eigen
machine uit, en zonder het bestand daar zou elke update naast de Android-build
vallen. De sleutel bij EAS is wel een geheim: nooit in de repo. Een Android-build
van voor die datum heeft geen Firebase en kan geen token krijgen; de app zegt dat
dan eerlijk (`unsupported` in `src/push.ts`), en een nieuwe build meldt wie al
toestemming gaf stil aan (`retryAndroidPush`). In Expo Go op Android werkt push
niet, sinds SDK 53.
