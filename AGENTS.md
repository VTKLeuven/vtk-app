# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

(Dit blok wordt door `expo start` herschreven en kan dan naar een andere versie
wijzen dan waar deze app op staat. Wij zitten op SDK 58; zie onderaan waarom.)

# VTK (Expo)

De app van VTK Leuven, voor iOS en Android. **Hetzelfde ontwerp als
vtk-website-new, maar niet dezelfde vorm.** De site is er om te lezen wat VTK
doet; de app is er voor de vijf dingen die je met een telefoon in je hand doet:
zien wat er open is, plannen wat je gaat doen, een ticket kopen en tonen, een
broodje bestellen en afhalen, en aan een balie een code laten scannen. De hele
inhoud van de site zit er nog steeds in, maar onder Meer en niet vooraan.

**De admin zit erin, maar als dashboard en niet nagebouwd.** Sinds november 2026
ziet wie rechten heeft onder Meer › Beheer zijn tegels, de deurknop, wat zijn
post nog naar het BO moet brengen en de onderdelen van zijn zijbalk; een
onderdeel zelf opent als de pagina van de site, zonder haar kop. Zie regel 3.

**Je studies staan in één tab**: samen blokken, de cursusdienst (cudi.vtk.be) en
Burgieclan, als native schermen. vtk.be spreekt namens jou met cudi en
Burgieclan; de app logt daar niet apart in. Zie "Studies" onder Structuur.

**De ticketscanner voor aan de deur zit hier ook in**, met zijn offline-werking,
zijn wachtrij en zijn feedback over het hele beeld. Tot november 2026 was dat een aparte app,
vtk-scanner-app; die staat nu enkel nog als archief. Enkel wie iets te scannen
heeft, ziet hem. Alles daarover staat in `docs/scanner.md`.

**De app draait ook in de browser, op app.vtk.be** (december 2026): dezelfde code via
react-native-web, als statische site, met `/api` op dezelfde origin. Een breed scherm
(vanaf 768 punten, ook een tablet) krijgt de tabs als zijbalk en de inhoud als kolom in
het midden. Gebruik daarom **`useScreenSize()` uit `src/layout.ts` en niet
`useWindowDimensions()`** voor alles wat zich naar de breedte schikt. Wat op het web
anders moet, staat in een eigen `x.web.ts(x)` naast het bestand; `Alert.alert` wordt daar
vanzelf een venster. **Zet `web` nooit in `app.json` en voeg geen npm-script voor het web
toe**: allebei zitten ze in de fingerprint, en dan komt geen productie-update nog aan. Alles
daarover staat in `docs/web.md`.

**Lees `docs/` voor je plant of schrijft.** `docs/plan.md` is het plan én het
logboek (welke fase waar staat), `docs/architecture.md` legt uit hoe de app met
de site praat.

## Een eigen repo

Tot november 2026 stond de app in `mobile/` in de repo van vtk-website-new; nu
heeft ze deze eigen repo, met de volledige historiek van die map. De site en de
app delen geen code meer, enkel een contract dat hier een kopie is (zie
"Gekopieerd uit vtk-website-new"). Clone vtk-website-new naast deze repo (of zet
`VTK_WEBSITE_DIR`), anders kan `npm run contract:check` niets vergelijken.
Handleiding: `docs/ontwikkelen.md`.

## Draaien

```
npm start          # expo start (dev build, niet Expo Go: react-native-webview)
npm run check      # alles hieronder samen; draai dit voor je pusht
npm run type-check # tsc --noEmit, moet 0 fouten geven
npm run lint
npm run routes     # schrijft app/(tabs)/** en app/(oud)/** uit src/navigation.ts
npm run routes:check # loopt dat gelijk, en bestaat elk adres waar de app naartoe duwt
npm run contract:sync  # haalt src/api/contract.ts uit vtk-website-new
npm run contract:check # faalt wanneer de twee verschillen
npm run spel:check     # Robotdokter: per robot precies één oplossing, elke afstelling en doe-ronde haalbaar
```

Lokaal testen vraagt HTTPS, want de weblogin doet KU Leuven-SSO. Draai
vtk-website-new achter een cloudflared-tunnel en vul die URL in bij
**Meer -> Instellingen -> Server**. Zie `docs/architecture.md`.

**De camera, de agenda, de fotobibliotheek, locatie en de scanner gaan niet mee met `eas update`.**
`expo-camera`, `expo-calendar`, `expo-media-library`, `expo-location` (gebruikt
door `lokalen.tsx`) en de modules van de scanner (`expo-crypto`, `expo-haptics`,
`expo-network`) zijn native. In Expo Go zitten ze al ingebouwd, dus daar kan je
de scanner, "In agenda", de wandelroute naar een lokaal en het bewaren van een
foto wel gewoon testen. Op een APK moet de module in de build zelf zitten; wie
een oudere APK heeft, krijgt daar een rood scherm. Laad zo'n module nooit vanuit
iets dat bij de start geladen wordt, anders valt niet één scherm maar de hele
app om; zie `docs/scanner.md`.

**Voeg je een native dependency toe, bouw dan voor je publiceert.**
`runtimeVersion` staat op `"exposdk:58.0.0"`, dezelfde waarde voor élke SDK
58-build, dus een update wordt ook aangeboden aan een oudere APK die de module
niet heeft; `requireNativeModule` gooit dan op het scherm waar die import hangt.
Bouw eerst, verspreid de APK, en vraag om de vorige te vervangen.

**De stores.** Sinds november 2026 is er een Apple Developer-account en gaat de
app naar de App Store en de Play Store. `app.config.ts` geeft een
productiebuild (`APP_VARIANT=production`) de `fingerprint`-policy; de preview
houdt `exposdk:58.0.0`. Een update naar de stores gaat apart en bewust:
`npx eas-cli@latest update --branch production --environment production`. Alles
daarover staat in `docs/release.md`.

**Publiceer na de preview-update meteen ook naar productie, zonder het te vragen**
(14 december 2026, uitdrukkelijk gevraagd door de gebruiker: de vraag telkens opnieuw
stellen vond die heel vervelend). Raakt een wijziging enkel JavaScript of assets, dan
hoeft er geen build, geen nieuwe versie en geen review van Apple of Google bij: een EAS
Update op het kanaal `production` brengt ze naar wie de app uit de store heeft. Publiceer
ze dus zelf na de preview-update, wanneer alles hieronder klopt, en vraag er geen OK meer
voor:

1. **De preview-update van die commit is al gepubliceerd** (regel 12), en de wijziging
   is af. Niet voor half werk.
2. **Er veranderde niets native, op elk platform apart.** De fingerprint van nu,
   `APP_VARIANT=production VTK_FAMILY_CONTROLS=1 npx expo-updates runtimeversion:resolve --platform <ios|android>`,
   is gelijk aan die van de laatste store-build van dat platform. Sinds 1.7.3 (16
   december 2026) bouwt GitHub Actions die (`release.yml`) en niet EAS, dus
   `eas build:list` kent ze niet: de runtime staat in het artefact van die run
   (`gh run download <run> -n ios-<versie>-<build>` of `vtk-android-<versie>-<code>`),
   in `Payload/VTK.app/EXUpdates.bundle/fingerprint` van de IPA en in
   `base/assets/fingerprint` van het AAB. Een build van EAS vind je nog met
   `npx eas-cli@latest build:list --channel production --platform <ios|android> --limit 1`.
   **Elk npm-script in `package.json` hoort bij die fingerprint**, ook een check die niets
   met de build te maken heeft: voeg er dus geen toe, maar laat een bestaand script het
   doen (zo draait de figuur mee met `contract:check`). Op 20 december 2026 zette een
   script `figuur:check` erbij beide platformen buiten bereik van elke update.
   Sinds 13 december 2026 verschillen ze: Firebase (`google-services.json`) zit enkel
   in de Android-build, dus iOS en Android hebben elk hun eigen runtime. Verschilt
   er één, dan komt de update op dat platform bij geen enkele store-build aan en is
   daar een nieuwe build nodig: zeg dat in plaats van te publiceren.
   **Android 1.7.3 is de uitzondering** (versionCode 28, runtime `267d0680…`): die werd
   gebouwd voor het kanaal in `app.config.ts` stond en zonder `VTK_FAMILY_CONTROLS`, dus
   een gewone update komt er niet aan. Tot de volgende Android-build publiceer je voor
   Android uit een wegwerp-worktree met `updates.requestHeaders` (`expo-channel-name:
   production`) in `app.json`, zonder dat blok in `app.config.ts` en met
   `familyControls = false`, met `--platform android`. Reken vooraf na dat dat
   `267d0680…` geeft.
   **Er wacht een iOS-build op Apple** (21 december 2026): 1.7.4 op de branch
   `ios-slot-54`, met een native fix van het slot. `main` blijft tot de release op de
   iOS-runtime van de store (`fed85056…`), zodat updates blijven aankomen. Zet dus geen
   native wijziging op `main`, reken bij elke push na dat die runtime niet bewoog, en bouw
   een nieuwe iOS-build enkel van die branch. Wat er na de goedkeuring moet, staat in
   `docs/release.md` onder "Een native fix op een branch".
3. **Wat de app nodig heeft van de site, staat al in productie.** Een push naar `main`
   van vtk-website-new zet enkel dev; productie is "Deploy to Production", met de hand.
   Hangt de wijziging daarvan af, zeg dan dat die deploy eerst moet, en publiceer niet.
4. **Zeg wat er meeging**: elke commit sinds de vorige productie-update, niet enkel
   de jouwe. Die vorige vind je met `npx eas-cli@latest update:list --branch production --limit 1 --json --non-interactive`
   (veld `group`) en dan `npx eas-cli@latest update:view <group> --json` (veld
   `gitCommitHash`); de lijst is `git log --oneline <die commit>..HEAD`. Zet die lijst in
   je verslag. Zit er werk van een andere sessie in, zeg dat dan uitdrukkelijk.

Publiceer altijd vanuit een schone worktree op die commit (`git worktree add --detach`,
met `node_modules` als symlink), zodat half werk van een andere sessie in deze map niet
in de bundel belandt, en ruim ze daarna op. Zeg na het publiceren welke commit er
onderaan Meer › Profiel zal staan en wanneer een toestel de update krijgt (`src/updates.ts`).

**De policy van de preview staat er om Expo Go.** Voor wie de preview op een
iPhone test, is Expo Go dat een gepubliceerde update opent de weg, en Expo Go
laadt enkel een `exposdk`-runtime. Zet de preview niet op
`{ "policy": "fingerprint" }` zonder eerst `docs/architecture.md` te lezen: dat is
één keer gebeurd en legde de hele iOS-kant stil.

**Voeg geen module toe die niet in Expo Go zit.** Alles wat we vandaag gebruiken
zit erin (camera, agenda, fotobibliotheek, locatie, sqlite, bestanden, delen,
webview, svg, crypto, haptics, netwerk, keep-awake, datumkiezer). Iets anders erbij betekent
dat niemand de app nog op een iPhone kan bekijken. Push is de bestaande
uitzondering: die werkt in Expo Go niet.

**Er zijn twee eigen native modules.** `modules/vtk-wallet` (november 2026): het
venster van Apple Wallet in de app, zodat er na "Voeg toe" geen witte
browserpagina achterblijft. Ze is optioneel geladen (`requireOptionalNativeModule`
in `src/wallet.ts`): in Expo Go en in een oudere build bestaat ze niet, en dan
opent de pas zoals voordien in de browser. Zo blijft de app in Expo Go werken en
valt een EAS Update naar een oudere build niet om. Een nieuwe native module hoort
diezelfde vorm te hebben, met een terugval die werkt zonder.
`modules/vtk-focus` (december 2026) heeft die vorm ook: het slot op de andere apps
bij samen blokken en de widgets (je werf en je stad, ook op het vergrendelscherm; de app
tekent hun beelden vooraf in `src/blokken/widget.ts`), met de iOS-extensies in `targets/`
(`@bacons/apple-targets`, enkel bij de build). Op iOS zit het slot achter
`VTK_FAMILY_CONTROLS=1`, want het vraagt een entitlement van Apple. Lees
`docs/blokken-slot.md` voor je eraan komt.

Diezelfde vorm heeft **react-native-maps** (10 december 2026, de kaart achter het speldje bij
een bushalte, `src/components/StopMap.tsx`): het pakket vraagt zijn module met `getEnforcing`,
dus `StopMap` peilt eerst `TurboModuleRegistry.get('RNMapsAirModule')` en laadt het pas dan.
Op Android vraagt het in een eigen build een sleutel voor Google Maps (`GOOGLE_MAPS_API_KEY`,
zie `app.config.ts`); zonder sleutel of in een oudere build opent het speldje de kaart-app,
zoals vroeger. De campuskaart van de lokalenzoeker blijft bewust een eigen tekening.

Het externe pakket `@react-native-community/datetimepicker` (de tijdkiezer in Treinen tot
10 december 2026) staat nog in `package.json`, maar de app gebruikt het niet meer: Treinen
kiest het moment nu met eigen wielen in een blad (`WhenSheet`), op elk toestel gelijk.
Komt het terug, laad het dan laat en enkel als de native module er is: het gooit op
Android al bij het laden wanneer die ontbreekt (zijn specs gebruiken `getEnforcing`).

## Regels

1. **De server is de waarheid.** Elke regel die iets beslist (mag ik bestellen,
   is de deadline voorbij, hoeveel zijn er nog) staat in vtk-website-new en wordt
   hier niet nagebouwd. De app mag nooit soepeler zijn dan de site.
2. **Alles native, behalve identiteit en geld.** Een WebView is toegelaten voor
   inloggen, de onboarding-poorten en betalen (Mollie). Al de rest wordt een echt
   scherm. Een browser openen voor eigen inhoud is een bug, geen keuze; enkel
   adressen op een andere site (Career, logistiek.vtk.be om een rit aan te
   vragen, uploaden op Burgieclan, tweedehands en printen op cudi) horen
   daar. Sinds november 2026 is er één uitzondering bij, `src/screens/web.tsx`:
   een onderdeel van de admin (zie 3), en de twee eenmalige stappen op cudi die
   bij je account horen (voorwaarden aanvaarden, je vakken aanduiden), en het
   feedbackformulier van de app op dopl.vtk.be (Meer › Feedback App). Enkel
   `*.vtk.be` opent daar. Een document van Burgieclan opent sinds dan in
   `src/screens/pdf.tsx`, een WebView voor dat ene bestand.
3. **De admin niet nabouwen.** Tot november 2026 stond hier "geen admin". Nu
   heeft wie in het beheer mag (dezelfde regel als de link op de site: een recht
   of superadmin, `abilities.admin`) onder Meer › Beheer een native dashboard:
   de tegels, de deur, de BO-resultaten, en de zijbalk van /admin als lijst
   (`/api/app/v1/beheer`, gefilterd door `visibleAdminNav` op de site). **Een
   onderdeel zelf is de pagina van de site** in `web.tsx`, met `data-vtk-app` op
   `<html>` zodat de site haar kop en zijbalk weglaat. Bouw geen adminscherm na:
   tientallen tabellen en formulieren op twee plaatsen is ze twee keer kunnen
   breken. De scanner aan de deur is geen admin: het scannerspaneel kan enkel de
   rol `SCANNER` geven, aan de deur, aan wie komt bijspringen.
   **Beheer Logistiek** (Meer, `abilities.logisticsAdmin`) werkt op dezelfde
   manier: `/api/app/v1/beheer/logistiek` geeft het overzicht en de zijbalk van
   logistiek.vtk.be/beheer, een onderdeel is de pagina van logistiek in
   `web.tsx`. Wat een WebView daar niet zelf kan (downloaden, afdrukken,
   teruggaan, het thema), staat in `src/webBridge.ts`.
4. **iOS en Android doen hetzelfde.** Geen platformspecifieke schermen.
5. **Geen dependency die de Expo SDK al dekt.**
6. **Geen emoji in de UI**; iconen komen uit `lucide-react-native`. Het klavertje bij
   succes wensen voor een examen is een eigen tekening (`src/components/Clover.tsx`, 15
   december 2026, optie 20 uit https://claude.ai/artifact/REcDC5Z21sSDXDxCVatpzQ): schuin
   als een X met een steel, want een plus leest als een bloem, en de emoji van Apple stond
   niet in het midden van de knop. Enkel in tekst die als bericht vertrekt (de melding, de
   voorstellen voor een eigen berichtje) blijft het 🍀.
7. **Tweetalig: Nederlands en Engels** (eind november 2026). Nederlands is de
   standaard; bij de eerste start kies je (`LanguageChoice`), later onder Meer ›
   Instellingen. **Elke tekst die de app zelf toont, staat er in beide talen**, naast
   elkaar: `t('Terug', 'Back')` uit `src/i18n.ts`. Ook een `accessibilityLabel`,
   een `Alert` en een foutmelding. Wat de server stuurt, komt al in de gekozen
   taal (`?locale=`). De taal ligt vast bij de start, net als het thema;
   wisselen herstart de app. Vertaal geen waarde die naar de server gaat of
   waarmee vergeleken wordt (`place: 'Toog'`, `detail === 'gesloten'`). In het
   Nederlands Engelse vakterminologie waar dat natuurlijker is. **Geen
   em-dashes**, ook niet in code, comments of commits.
8. **Het ontwerp is dat van de nieuwe Home (voorstel F1, november 2026).** De
   tokens in `src/theme/tokens.ts` blijven de enige plek met kleuren (navy, geel,
   papier van de site); verzin er geen. Geel enkel als accent, geen gradienten en
   geen kaart in een kaart. Tot november 2026 opende elk scherm met de navy kop
   van de site (patroon, gele lijn van 5 px); dat is voorbij. Nu:
   - **Elke kop is geel** (sinds eind november 2026): `PageHead` en `YellowHead`
     zijn allebei een geel vlak met een afgeronde onderkant, de titel in navy,
     een navy terugknop met een geel pijltje, en tabbladen als pillen (navy met
     geel voor wat open staat, een navy waas voor de rest). **Op een tabscherm
     (Kalender, Studies, Tickets) lopen die tabbladen in elkaar over**: één balk
     met het open tabblad als pil erin (december 2026); losse pillen zijn er
     enkel nog op een doorklikscherm. De kop moet op elk tabblad gelijk zijn;
     heeft niet elk tabblad een ronde knop, zet dan `keepRight`. **Op een scherm met
     een terugknop staat de titel naast die knop**, niet eronder (eind november
     2026, zoals Beheer). **Een tabscherm heeft geen zichtbare titel** (voorstel
     A, eind november 2026): de tabbalk zegt al waar je bent, dus de pillen en de
     ronde knop staan samen op de eerste regel, en de titel is er enkel voor de
     schermlezer. Zonder pillen (Meer) begint de kop met je profiel. Wat de stand
     van iets zegt ("2 van de 5 zijn nu bezig"), staat onder het geel en niet
     erin. Een actie rechts is
     een `HeadButton` (wit, rond) of een `YellowHeadButton` (navy, rond). Wat in
     `right` of `children` staat, staat op het geel: navy en wit, geen grijs.
   - **De kop schuift mee weg** (eind november 2026): ze staat in de scroll
     (`HeadScroll` in `src/components/HeadScroll.tsx`, of als
     `ListHeaderComponent`) en blijft nooit vast bovenaan staan, ook niet om een
     dagkiezer bereikbaar te houden. Een vaste kop is een uitzondering die
     uitdrukkelijk gevraagd moet zijn. Enkel waar de inhoud zelf een eigen
     scroll heeft die er niet onder kan (de week van de planning, de agenda van
     Transport, een WebView zoals `web.tsx` en `pdf.tsx`, de scanner) staat ze vast.
   - **Witte kaarten met een zachte schaduw** (`CARD_SHADOW` uit
     `src/components/HomeSection.tsx`, radius 20) in plaats van kaarten met een
     haarlijnrand. Een lijst is één kaart met haarlijnen tussen de rijen
     (`CardList` in `ui.tsx`), geen register met haarlijnen op papier.
   - **Koppen van een deel** (`SectionHeading`) zijn een klein woord in
     kapitalen, gedempt, zonder gele lijn. Op Home is `HomeSection` een korte
     titel in navy ("Voor jou", "Ook binnenkort").
   - De statusbalk staat donker, ook op Home.
   - **Er is een donker thema** (eind november 2026, richting D "OLED zwart"),
     te kiezen bij de eerste start en onder Meer › Instellingen. **Standaard geel, en het volgt
     het toestel niet.** `src/theme/mode.ts` leest de keuze bij de start en
     `tokens.ts` geeft dan `DARK` in plaats van `LIGHT`; wisselen herstart de
     app, omdat elke `StyleSheet.create` zijn kleuren al bij het laden koos. In
     het donker valt het gele vlak van de kop weg (zwart, met de titel in het
     geel), is wat gekozen is geel met zwart erop, en blijft een QR-code donker
     op wit. **Gebruik daarom de rollen in `COLORS` en niet `navy` voor tekst**:
     `strong` (navy als tekst, rand of indicator), `onYellow` (alles op een geel
     vlak), `selected`/`onSelected`/`onSelectedAccent` (wat gekozen of primair
     is), `band` (een vlak dat donker blijft, met geel of `onDark` erop), `wash`,
     `head`/`headTitle`, `raised` en `plate`. In het licht zijn ze precies de
     kleuren van de site. Tekst op een geel vlak met `ink` of `strong` is in het
     donker licht op geel: dat is de fout die je het makkelijkst maakt.
   - **Er zijn drie thema's: geel (standaard), navy en donker** (eind november
     2026). **Op een computer of tablet is navy de standaard en bestaat geel niet** (23
     december 2026, `BIG_SCREEN` in `src/theme/mode.ts`): een gele kop vloekte met de navy zijbalk. Navy is het lichte thema met een navy kop: de titel in papierwit, geel
     voor wat gekozen is (de pil die open staat, de dag in de strook, de ronde
     knop), en de actieve tab op een navy pil met een geel icoon. Op papier is
     navy gelijk aan geel. Je kiest het thema (alle drie) bij de eerste start,
     naast de taal (`LanguageChoice`), en later onder Meer › Instellingen (`ThemeSheet`). **Wat op de kop staat, kleurt met `HEAD`
     en niet met `COLORS`** (`src/theme/tokens.ts`): `HEAD.ink` voor tekst en
     iconen, `HEAD.wash`, `HEAD.selected`/`onSelected`/`onSelectedAccent`,
     `HEAD.button`/`onButton` voor de ronde knop en de terugknop (dus een icoon in
     een `YellowHeadButton` is `HEAD.onButton`, niet `COLORS.yellow`), en
     `HEAD.statusBar`. `COLORS.strong` blijft navy in het navy thema, en navy op
     de navy kop leest niet: dat is daar de fout die je het makkelijkst maakt. Een
     witte kaart of zoekveld op de kop mag gewoon `COLORS` houden.
   **Home is de uitzondering op "geel enkel als accent"** (voorstel G.1, november
   2026): het opent met een geel vlak (`WeekHero`) met het logo en je naam, je
   bonnetjes als muntjes, "Deze week bij VTK", een strook met de komende zeven
   dagen (vierkante dagjes) en de evenementen van de gekozen dag als kaarten die
   je opzij veegt. **Is er de komende zeven dagen niets van VTK en is het blok**,
   dan staan daar je examens als lijn (`ExamLine`, december 2026, voorstel D uit
   https://claude.ai/artifact/XfeHPrGnrnwffTkWG4wf5V; sinds 18 december 2026 voorstel F uit
   https://claude.ai/artifact/46px3yos5QPiS29cTvPVwP): onder de titel "Je examens", zonder
   regel eronder, één rechte lijn waar je opzij door veegt, met de haltes uit je blokkalender
   en hun volledige naam, "JIJ" waar je staat (vandaag aan het begin) en "Lesvrije week!!!" als
   eindhalte, en het volgende examen als kaart. Geen S-bocht meer: die las op de tweede regel
   van rechts naar links en kapte de namen af. Zonder examens staat er een knop naar
   Kalender › Planning › Blok en "Nee bedankt", dat de vraag die examenperiode wegzet (op het
   toestel). **Is er deze week niets van VTK en geen examenlijn**, dan springt de strook naar
   de week van het eerstvolgende evenement ("Week van 8 februari"; de kop kijkt daarvoor 120
   dagen vooruit), en komt er niets meer, dan is de kop enkel het logo, je naam en de knoppen. De volgorde daaronder ligt vast: openingsuren (drie witte
   tegels met het logo van de plek, `ServiceList`; de naam staat er enkel in het
   Engels onder, want een international weet niet dat cudi de course shop is),
   je lessen, "Voor jou", Alma, "Ook binnenkort" (de evenementen vanaf morgen als
   schuiflijst), "Spelen" (het weetje, de quiz van de dag, Almadle en de spelletjes) en
   "Snel naar". **Broodjes en shiften staan nooit tussen je
   lessen.** Binnen "Voor jou" kies je zelf de volgorde (vandaag blokken, trein, broodjes, taken, Bakske,
   bib) en wat je verbergt (een blok dat er later bijkomt, staat standaard aan), en onder "Snel naar" welke tegels en in welke volgorde (standaard zes, met het
   Theokot en Trein en bus), allebei op het toestel (`src/homeLayout.ts`, het blad
   `ArrangeSheet`, 10 december 2026). "Bestel een broodje" staat er enkel bij een open
   verkoopdag of een bestelling die de server als taak stuurt (heb je besteld, dan zegt de kaart tot het afhalen
   voorbij is wat, welke dag en tussen welke uren: `orderedSandwich`), het nieuwste Bakske enkel
   de eerste tien dagen, en "Toon ticket" zet de QR meteen over het hele scherm
   (`TicketZoom` uit `tab-tickets.tsx`; Tickets opent enkel nog als de tickets er niet zijn). **Kalender volgt Home** (november 2026): een geel vlak
   (`YellowHead`) met de bel en de tabbladen als pillen. **Op Kalender, Studies
   en Tickets is de gele kop op elk tabblad even hoog** (eind november 2026):
   enkel de pillen en de ronde knop. Wat bij een tabblad hoort (Lijst of Agenda,
   het zoekveld van Burgieclan, de regel over je groep), staat eronder op
   papier. Een VTK-evenement in de planning is
   lichtgeel met een gele rand en het logo, een eigen item papier met een
   stippelrand; geen gekleurde rail aan één kant. Een scherm met een eigen beeld (een evenement, een ticket)
   opent met `PhotoHead`: de foto over de volle breedte en de titel
   op papier eronder. Ook Tickets, Meer, Alma en Broodjes hebben de gele kop:
   Alma met de restaurants als pillen, de dagen als vierkantjes en bovenaan elke
   dag de openingsuren van de week; Broodjes met enkel de titel in het geel en
   de verkoopdagen eronder als lijst, zoals de shiften (eind november 2026): per
   dag besteld, tot wanneer of wanneer het opent, en een tik klapt de dag open
   om te bestellen of je bestelling te zien. De actieve tab in de tabbalk
   staat op een gele pil. **De tabbalk zweeft** (eind november 2026, optie A):
   een capsule van glas over de inhoud (`src/components/TabBar.tsx`), enkel
   iconen zonder tekst eronder, echt Liquid Glass op iOS 26 en elders een bijna
   dekkend vlak. **Elk scherm laat onderaan
   zelf plaats**: `HeadScroll` doet dat vanzelf, een andere scroll of lijst
   krijgt een `TabBarSpacer` (als `ListFooterComponent` bij een `FlatList`), en
   een vaste balk onderaan (bestellen) staat er met `barMargin` boven. De balk van de
   ticketkeuze miste die marge tot 23 december 2026: "Bestellen" lag toen onder de tabbalk, en "Reserveren" bij de Cursusdienst ook. Vergeet je
   dat, dan verdwijnt het laatste stuk van het scherm achter de balk. **De transportplanning (`vervoer.tsx`) volgt de app, maar
   haar agenda is exact die van logistiek.vtk.be** (drie dagen naast elkaar, de
   hele dag in beeld, dezelfde kleuren, arceringen en randen); verander daar
   niets aan zonder de site. Praesidium hield zijn eigen vorm. De scanner aan de deur
   volgt het lichte ontwerp; enkel het camerabeeld en de feedback na een scan zijn
   een gekleurd vlak.
9. **Home is vandaag, Meer is waar alles staat.** Home beantwoordt twee vragen:
   wat is er open, en wat wacht er op mij. De CMS-boom, de mensen, de piano en je
   profiel staan onder Meer. Zet een snelkoppeling niet op allebei; anders komt de
   helft twee keer voor, één keer als tegel en één keer als menu-item uit het CMS.
10. **Wat je aan een balie toont, is twee tikken ver.** Je ticket en je
   bonnetjes staan achter een segment in hun eigen tab en niet achter een menu.
   Aan een deur of een toog staat er een rij achter je. Een ticket vergroot je
   met één tik tot over het hele scherm. Broodjes hebben geen code: aan het
   Theokot scant men je studentenkaart.
11. **Toon geen knop die "geen toegang" antwoordt.** `bootstrap.abilities` zegt
   wat deze gebruiker mag; verberg de rest. Dat is netheid en geen beveiliging,
   want elke route controleert het daarna nog eens zelf.
12. **Publiceer altijd een EAS Update na het pushen naar main.** Niets in deze
   repo deployt vanzelf: GitHub Actions draait enkel de checks. Wijzigingen aan de
   app moeten dus altijd via `npx eas-cli@latest update --branch preview --environment preview --message "..."` naar het
   preview-kanaal gepubliceerd worden zodat ze direct op toestellen en in Expo Go
   verschijnen.

## Structuur

- `app/` - enkel expo-router routes, en die worden **gemaakt, niet getikt**:
  `npm run routes` schrijft ze uit `TAB_ROUTES` in `src/navigation.ts`. De
  schermen zelf staan in `src/screens/`.
- **Elke tab is een eigen stack**, met het tabscherm onderaan:
  `app/(tabs)/(home)/`, `kalender/`, `studies/`, `tickets/`, `meer/`. Dat is de
  hele reden dat teruggaan werkt zoals het hoort, en het is één keer fout gegaan
  in drie pogingen, dus: **terugvegen popt een stack, en poppen kan enkel als er
  een scherm onder ligt.** Was er één gedeelde stack voor alle doorklikschermen,
  dan lag daar het tabscherm van de tab waar je het láátst geweest was, en kwam je
  vanuit Home op Meer uit. Was er geen stack, dan was er niets om te poppen en
  deed de veeg niets. Een scherm dat vanuit twee tabs bereikbaar is, staat dus in
  twee stacks maar bestaat één keer.
  - Home is een routegroep (`(home)`), de rest niet. Zo blijft `/evenement/12`
    letterlijk `/evenement/12` en breekt geen enkel bestaand adres, terwijl
    dezelfde pagina onder Meer `/meer/evenement/12` wordt.
  - **Gebruik `useTabRouter` uit `src/navigation.ts`, nooit `useRouter`** (behalve
    voor `back()`). De adressen in een scherm blijven gewoon `/piano`; welke tab
    ervoor komt, hoort een knop niet te weten.
  - Een tabscherm openen (`/studies`, `/tickets`) gaat met `push` van `useTabRouter` altijd naar het
    scherm dat er al ligt: die ruimt eerst op wat er op die stapel stond. Voordien kwam er een tweede bij.
    Een pad uit een melding gaat door `useOpenPath` (`app/_layout.tsx`), dat hetzelfde doet. Wat iemand op
    een opgeruimd scherm niet mag kwijtraken, bewaar je dus buiten dat scherm (`src/avatar/drafts.ts`).
  - Een nieuw scherm: bestand in `src/screens/`, regel bij in `TAB_ROUTES`,
    `npm run routes`. **In élke tab van waaruit je het kan openen**, niet enkel in
    de meest voor de hand liggende: een snelkoppeling op Home naar een scherm dat
    enkel Meer draagt, opent op Meer en zet je daar af bij het teruggaan. Dat is
    precies wat er één keer misging.
  - `npm run routes:check` bewaakt drie dingen: dat de bestanden gelijklopen met
    de kaart, dat elk adres waar de app naartoe duwt ook bestaat, en dat elke tab
    in zichzelf blijft. Wat het niet ziet, is een adres dat als data binnenkomt;
    de paden bij de taken op Home staan in
    `apps/web/app/api/app/v1/vandaag/route.ts` en horen in dezelfde lijst.
  - **Elk doorklikscherm krijgt een terugknop, en die zit in `PageHead`.** De
    stacks draaien met `headerShown: false`, dus er is geen systeemkop die er een
    tekent. Zonder die knop geraakte je op iOS nergens meer weg zodra je één keer
    doorklikte (op Android redde de hardwareknop dat). `PageHead` toont hem enkel
    wanneer er iets is om naar terug te keren, dus een tabscherm zet
    `back={false}`.
- `app/(oud)/` - de adressen van vóór die opsplitsing (`/piano`, `/shiften`,
  `/media`, ...), die enkel doorverwijzen. Een geïnstalleerde app kan maanden
  achterlopen en een pushbericht van vorige week draagt nog het oude pad; dat mag
  niet op een leeg scherm eindigen. Ook deze worden gemaakt.
- `app/(tabs)/_layout.tsx` is wél met de hand geschreven: **Home, Kalender,
  Studies, Tickets, Meer**, met hun iconen. **Studies** (tot november 2026
  Studeren; `/studeren` verwijst door, ook in een pushbericht) heeft drie
  tabbladen als pillen in de kop: Blokken (samen blokken), Cursusdienst en
  Burgieclan. Elk tabblad is een weergave in `src/components/studies/` die zijn
  eigen gele kop (`YellowHead`, zoals Kalender) tekent met dezelfde pillen.
  **Blokken doet één ding: beginnen** (december 2026): een gebouw waar je door
  veegt, de tijd, je vak, de knop, en twee tegels. Timer, stopwatch of pomodoro staat
  sinds december 2026 bovenaan als keuze, en het grote bouwwerk als pil: onder de knop
  zolang je er geen koos, onder de vier tegels zodra je er een bouwt (`LandmarkPill`).
  Dat waren de twee dingen die niemand vond. Na een stopwatch kies je zelf welk gebouw
  je tijd werd (`BlokKlaar.tsx`, `PATCH /studeren/sessies/:id` met `{ building }`). Zat je
  na een timer of pomodoro langer door, dan maak je daar van je overuren een tweede gebouw
  (`{ overtime }`, 14 december 2026, `overtimeOfId` op `StudyBuild`): zonder bakstenen, en een
  keer inkorten of aanpassen zet de tijd terug bij het eerste. De
  rest van de instellingen (slot, lengte van een pomodoro) zit achter de ronde knop,
  vak en taken achter de pil. De ene tegel is je groep
  (`studiegroep/[id]`, met `studiegroep-instellingen/[id]` voor de code en de leden),
  de andere Mijn Leuven (`leuven`: alles over jou, met doelen, verzameling en winkel).
  Onder "Waaraan werk je?" staan je favorieten (ster, op het toestel) boven de vakken
  per semester, met het lopende open (`src/blokken/subjects.ts`).
  Een tik op een gebouw in de verzameling toont het groot en zet het klaar in Blokken (`setNextBuilding`); beginnen doe je daar zelf.
  Een raster van tegels neemt `useTileGrid` uit `src/layout.ts`, zodat er breed meer naast elkaar staan.
  Onder die twee tegels staan Verzameling en Winkel (`ShowcaseTiles`), laag op Blokken
  en groot op Mijn Leuven. Zet op Blokken zelf niets meer bij; de gebruiker vond de
  eerste versie veel te druk. Maar **verstop of schrap op de groep en Mijn Leuven
  niets**: die twee dragen alles wat vroeger onder de teller stond. (Wie op een
  post van het praesidium staat, zit vanzelf in de groep "Praesidium", zonder
  code, met een ranglijst per persoon en per post, het gemiddelde per lid, voor
  deze week of sinds de blok; de server rekent dat, zie `studyGroups.ts` op de site.) De knop
  naar de tijdsloten van cudi staat altijd in de kop; `routes:check` kijkt ook in die
  map. Cudi en Burgieclan zijn gewone schermen op gegevens die vtk.be ondertekend
  bij hen ophaalt (`lib/cudi/` en `lib/burgieclan/` op de site): reserveren en
  annuleren bij cudi gaat door dezelfde functie als de webshop daar, een document
  van Burgieclan opent als pdf in het systeemvenster. Tickets heeft twee tabbladen
  (Mijn tickets, met het aantal als bolletje, en Kopen) als pillen in een gele
  kop (`YellowHead`); een ticket is een compacte strook met de QR links, en in
  het grote scherm veeg je naar het volgende ticket van de bestelling. Bestellen
  heeft dezelfde gele kop met je bestelling erin, en daar kies je de betaalwijze
  (Bancontact standaard in het Nederlands, Mollie in het Engels, uit
  `paymentMethods` van de server). Kalender heeft er
  drie (Planning, Evenementen, Mijn lijst) in een gele kop (`YellowHead`) en
  opent op **Planning**, ook wie niet ingelogd is (die krijgt
  daar de vraag om in te loggen en daarna zijn lessenrooster te importeren) en voor wie die
  heeft (de Burgieclan-koppeling via `src/components/planning/PlanningView.tsx`;
  zie `docs/burgieclan-planning.md` in `vtk-website-new`); de weergaven van de
  planning (Week, Per vak, Semester, Blok) staan als witte balk eronder
  (`ModeBar`), met rechts "Nieuw item" en de instellingen van de planning (23 december 2026; tot dan opende de
  eerste knop de export, die nu bovenaan in die instellingen staat). Een tik op de open Week of op de tab
  Kalender brengt je terug naar vandaag, en de kop van een dag noemt de maand op de eerste en waar ze wisselt. Lijst en Agenda (vier weken: één terug, twee verder;
  `AgendaGrid`) zijn weergaven onder Evenementen, geen tabbladen, en er is geen
  filter op categorie meer. In de lijst is elk evenement even groot (`EventRow`). Broodjes staat als snelkoppeling op
  Home en heeft enkel Bestellen.
  **Tussen de tabbladen van Kalender, Studies en Tickets veeg je ook opzij**
  (`TabPager` in `src/components/TabPager.tsx`, eind november 2026): de
  tabbladen liggen naast elkaar als pagina's en volgen je vinger, in de volgorde
  van de pillen. De gele kop blijft daarbij staan en enkel de pagina schuift:
  `YellowHead` schuift tegen de pager in (`usePagerHeadShift`). Een tabblad blijft staan zodra het getekend is, en zijn buren
  komen kort na het openen, dus een tabblad mag niet aannemen dat het het open
  tabblad is (`renderPage` geeft `active` mee). Elk tabblad toont wel de pil van
  het open tabblad als gekozen, niet zijn eigen: anders loopt de kleur van de
  pillen tijdens een veeg mee met de rand van de pagina. Een
  horizontale lijst in het scherm (de dagen van de planning, de tickets van een
  bestelling) gaat voor, en met `usePagerLock` ook aan haar rand (de gebouwen van Blokken); komt er een tabblad bij, zet het dan ook in die volgorde.
- `app/_layout.tsx` draagt enkel nog de tabs plus drie modals (inloggen, de
  onboardingpoort, de serverinstelling) en de scanner aan de deur
  (`app/scan/[eventId].tsx`, als `fullScreenModal`). Die liggen bewust wél over de
  balk: een modal die de navigatie eronder laat staan, is geen modal, en aan een
  deur is een tabbalk een rij knoppen waar je per ongeluk op tikt.
- `src/api/` - de HTTP-laag en het contract met de site.
- `src/auth/` - wie er ingelogd is (er wordt geen token bewaard; zie
  `src/api/client.ts`) en de twee poorten uit `proxy.ts`.
- `src/state/` - `AppProvider`, de schil: viewer, tabs, aankondiging.
- `src/components/`, `src/theme/tokens.ts` - UI en tokens. `LIGHT` in
  `src/theme/tokens.ts` volgt `:root` in `vtk-base.css` op de site (`DARK` en
  de rollen bestaan enkel in de app; zie regel 8), inclusief de WCAG 2.2 AA
  contrasttokens (`controlBorder`, `onDarkControlBorder`, `dangerLine`,
  `coinRim`). `Prose` rendert alle Markdown (pagina's, aankondigingen,
  evenement- en ticketbeschrijvingen).
- `src/planning/friends.ts`, `src/planning/useFriends.ts`,
  `src/components/planning/FriendSheets.tsx`, `src/screens/vrienden.tsx` -
  vrienden in de planning (december 2026). Je toont een QR-code (`vtkvr1.`,
  vijf minuten geldig) of scant die van een ander, en dan zien jullie elkaars
  lessen. Voor een groepschat is er een link (`vtk.be/vriend/<code>`, veertien dagen
  geldig); wie hem opent, bevestigt nog één keer. En je zoekt iemand op naam (21 december
  2026, `GET /vrienden/zoek`): dat stuurt een verzoek, en pas wie aanvaardt, wordt vriend.
  Verzoeken aan jou staan bovenaan Vrienden (en in het blad van de planning), met een
  pushbericht (`friend.request`); een geweigerd verzoek blijft voor de afzender
  "verstuurd". Een zoekresultaat draagt een ondertekende `ref`, nooit een account-id. De knop staat in de lege hoek linksboven in het raster van de week: kies
  wie, en of hun rooster bij het jouwe komt of in de plaats ervan. Die keuze wordt
  bewust niet bewaard. Een les van een vriend kan je één keer of elke week in je
  eigen planning zetten (`friendLessons`); ze staat dan ook bij je lessen op Home,
  maar niet op Burgieclan, niet in de export en niet in Per vak of Semester.
- `src/components/planning/BlokView.tsx`, `BlokForms.tsx`, `SpreadSheet.tsx`,
  `src/planning/spread.ts`, `src/components/BlokToday.tsx`, `src/blokReminders.ts` - de
  blokkalender (Kalender › Planning › Blok) als planner, december 2026. Een tik op een taak
  verplaatst, wijzigt of verwijdert ze; de speelknop ernaast opent Samen blokken met het vak
  en de taak al klaar (`src/blokken/next.ts`, enkel in het geheugen). "Leerstof verdelen" is
  een rekenhulp: jij kiest het vak, het aantal en de dagen, je ziet per dag wat dat geeft, en
  pas dan komen er gewone taken bij. Met "Eigen lijst" typ of plak je je inhoudstafel (`listTitles`, hoogstens 60 regels), en wordt elke regel een eigen taak. Valt de verbinding weg, dan kijkt een nieuwe poging eerst wat er al staat (`missingRows`), want soms viel enkel het antwoord weg. **Er wordt nog altijd niets uit zichzelf voor je gepland.**
  "Later herhalen" bij een taak (`RepeatPicker.tsx`, `repeatDays` in `spread.ts`) stelt dagen voor na 1, 3, 7 en 14
  dagen, voor je examen en niet op een vrije dag; wat je laat aangevinkt, komt er als gewone taken bij.
  Het blad van een vak zegt hoeveel dagen er nog zijn om te studeren (zonder vrije dagen en examendagen) en op hoeveel daarvan nog niets staat.
  Per vak staat er hoeveel taken af zijn en hoelang je er dit academiejaar aan zat (uit Samen
  blokken, op de naam van het vak). "Vandaag blokken" onder "Voor jou" op Home staat er enkel
  als er iets gepland of in te halen is, of vanaf vijf weken voor een examen; je volgende
  examen staat er enkel bij in een week met VTK-evenementen, want anders toont de kop het al
  (`showExam`). Twee lokale meldingen, standaard uit
  (Meldingen › Blokkalender): de avond voor een examen en 's ochtends wat je die dag plande.
  Het uur van die laatste kies je zelf, en met "Ook zonder planning" komt ze in de vijf weken voor een examen ook op een dag
  zonder taken ("Tijd om te beginnen", `dayMessages`), niet op een vrije dag en niet als er die dag al een sessie liep.
  Wat je in één tik deed (inhalen, leerstof verdelen, herverdelen), kan je in één tik ongedaan maken (`BlokStep`, `stepTasks` in
  `spread.ts`). Vervroeg je een examen en vallen er open taken op of na die dag, dan zegt een venster dat en stelt het herverdelen
  voor (`checkAfterExam`); zonder die tik verschuift er niets.
  Zet je een dag met open taken op vrij, dan stelt de app voor ze op te schuiven (`pushBack` in `spread.ts`): naar de volgende open dag,
  en wat daar stond schuift mee tot er plaats is, maar nooit tot op of voorbij het examen van dat vak.
  In de Lijst opent een tik op het vak van een taak hetzelfde menu (zonder vak: de drie puntjes).
  In de kop van een voorbije dag (en van vandaag) staat hoelang je toen studeerde, uit de jaarcijfers van Samen blokken; een tik opent de statistieken van die dag (`?dag=`).
  Leerstof verdelen en Punten berekenen staan onder de dag, onder "Je groepen zien je examens".
  Een tik op een vak in "Je examens" (`CourseTimeline`) opent `CourseSheet.tsx`: je examen, wat er open staat, de timer,
  de documenten, leerstof verdelen en open taken herverdelen (`rearrange`). Vakken uit het
  lessenrooster zonder examen staan er gedempt bij, zodat je er geen vergeet. **Het lokaal en een
  notitie bij een examen staan enkel op het toestel** (`src/planning/examNotes.ts`), want
  Burgieclan kent enkel vak, dag en uur; ze gaan mee in de melding van de avond ervoor. Op de dag van je examen en de dag
  ervoor staan ze ook bovenaan "Vandaag blokken" op Home, met de weg naar het lokaal (`src/components/ExamDay.tsx`), en in
  het blad van het vak zet je je examen met één tik in de agenda van je gsm.
- `src/components/planning/DeadlineForm.tsx`, `DeadlineList.tsx` - deadlines en verplichte sessies in de app (december 2026).
  Bovenaan Per vak staat wat over al je vakken heen nog open is, met "Toevoegen"; in de week kan het ook door lang te
  drukken ("Nieuw item" › Deadline of Verplicht). Het is de lijst van Burgieclan (`addItem`, `itemDone`, `deleteItem`), en
  enkel vakken uit je lessenrooster mogen. De site kent geen wijzigen (`updateItem` staat niet in het contract): "Wijzigen"
  voegt een nieuwe toe en haalt pas daarna de oude weg. Onder je lessen op Home staat in dezelfde
  kaart de eerste die binnen de week valt (`DeadlineRow`); een tik opent ze (`deadline=<id>` naast `week=1` bij Kalender). Komt die operatie er in vtk-website-new bij, gebruik ze dan hier.
- `src/lessonReminders.ts`, `src/components/LessonReminders.tsx` - drie lokale meldingen uit je planning, standaard uit
  (Meldingen › Lessen en deadlines, december 2026): je eerste les van morgen en een deadline van morgen, samen in één
  melding om 20:00, en een kwartier voor een les (niet als je dan nog in een andere les zit). Opnieuw gepland telkens de
  planning binnenkomt, zoals `blokReminders.ts`; beide gaan door `oneAtATime` (`localNotifications.ts`). iOS houdt
  hoogstens 64 meldingen bij: hou de grenzen (`MAX_...`) van alle soorten samen daaronder voor wie ze normaal gebruikt.
- `src/blokken/planned.ts`, `last.ts`, `breather.ts`, `src/components/studies/BlokKlok.tsx` - Samen
  blokken aan je planning (december 2026). Onder "Waaraan werk je?" staan bovenaan je taken van
  vandaag uit de blokkalender; vink je er een af in een sessie, dan is ze daar ook af (herkend aan
  de naam en het vak). Daaronder staan de deadlines van de komende twee weken (`deadlinesFor`); die vink je enkel in je
  planning zelf af, want eraan gewerkt is niet ingediend. Na een sessie staan je vak en open taken tot het einde van de dag weer klaar.
  Kies je voor je begint een ander vak, dan vallen de taken van het vorige weg (`tasksAfterSwitch`); wat je zelf intikte, blijft.
  Onder "Taken" staat tijdens een sessie wat je vandaag nog voor dat vak plande (`plannedLeft`), om met één tik toe te voegen.
  Sinds 23 december 2026 staat er ook wat je nog moet inhalen (`overdueFor`), ook bij het wisselen van vak. Tik je ergens op
  de timer terwijl er al een teller loopt, dan vraagt de werf om over te schakelen (`SwitchCard`, `takeWish`). Een open taak zet je na
  het stoppen met "Naar morgen" in je blokkalender (`toTomorrow`), en een gewone pauze zegt sinds wanneer ze loopt en kan een seintje geven.
  Na een sessie met een vak vraagt `BlokKlaar` in één regel waar je gebleven bent (`src/blokken/leftOff.ts`, enkel op het
  toestel, per vak op de naam): ze staat er weer onder het vak zodra je er opnieuw aan bezig bent, in het blad met je vakken
  en in het blad van dat vak in de blokkalender. Niet op het startscherm van Blokken: daar komt niets bij.
  Tijdens een sessie kan je een taak toevoegen en de documenten van je vak openen; van vak wisselen
  doe je met de pil onder de klok (de tijd tot dan blijft bij het vorige vak, en een taak van daarvoor
  ook: `src/blokken/sessionTasks.ts`). Taken die nog niet verstuurd raakten, wachten op het toestel en
  vertrekken altijd na de wachtrij van `offline.ts`. De grote klok gaat enkel open als je erom vraagt,
  want ze houdt het scherm aan. "Even pauze?" staat in `BlokKlaar`; op het startscherm vervangt
  "Pauze tot 14:35" de uitleg bij de timer, er komt daar niets bij.
- `src/components/studies/CourseStudy.tsx` - bovenaan een vak van Burgieclan (`vak/[id]`, december 2026):
  "Blokken aan dit vak" (de timer met het vak al klaar, en hoelang je er dit academiejaar aan zat) en je
  examen met je open taken. Een tik daarop opent het blad van dat vak in de blokkalender
  (`/kalender?tab=planning&blok=1&vak=<sleutel>&n=<nonce>`).
- `src/recentDocuments.ts`, `src/documentFiles.ts` - de documenten van Burgieclan die je het laatst opende (december
  2026): de laatste drie staan boven "Jouw vakken", en van de laatste twaalf blijft het bestand in de cache van de app,
  zodat `pdf.tsx` ze meteen opent. Enkel op het toestel, weg bij het uitloggen. De lezer (pdf.js) komt van het net:
  zonder netwerk krijg je de knop om het bewaarde bestand in een andere app te openen.
- `src/components/CudiPickupCard.tsx` - je tijdslot bij de cursusdienst onder "Voor jou" op Home, vanaf een dag ervoor
  tot het voorbij is. Dezelfde cache als het scherm Tijdslot, dat het slot ook in je agenda zet en het naar een ander uur
  van die dag verplaatst (vrijgeven, het nieuwe nemen, en lukt dat niet, het oude terug).
- `src/planning/overlap.ts` - de les die met een shift samenvalt, uit de planning in de leescache. Op Shiften is dat
  een regel tekst; ze houdt je inschrijving nooit tegen.
- `src/screens/punten.tsx`, `src/grades.ts` - Punten berekenen (december 2026, vanuit Kalender ›
  Planning › Blok en Zoeken): gemiddelde gewogen op studiepunten, wat je op een examen nog
  moet halen na een project of toets, en wat de rest moet zijn voor het gemiddelde dat je wil.
  Na een examen opent "Je punt invullen" in het blad van dat vak (`CourseSheet`) hier meteen het juiste vak
  (`?vak=&naam=`), en daarna staat je punt in dat blad.
  **Enkel op het toestel**, weg bij het uitloggen, en het blijft een rekenmachine: zeg er niets
  over slagen, tolereren of een graad, want dat beslist KU Leuven per opleiding.
- `src/mockExam.ts`, `src/screens/proefexamen.tsx` - Proefexamen (december 2026, vanuit het blad van een vak in de
  blokkalender, Meer en Zoeken): een oud examen onder tijd, met aan welke vraag je best zit en een melding halverwege, een kwartier
  voor het einde en op het einde (`proefexamen-`, met geluid). Daarna zet je er zelf een score bij. Het loopt door als je de app
  verlaat, staat los van Samen blokken (een rij opent daar de timer met het vak al klaar), en staat enkel op het toestel, weg bij het uitloggen.
- `src/flashcards.ts`, `src/screens/flashcards.tsx`, `src/screens/flashcards/`, `src/components/FlashcardForms.tsx` -
  Flashcards (december 2026): stapels kaarten per vak om jezelf te overhoren. Wat je weet, komt terug na 1, 3, 7 en 14 dagen,
  wat je niet weet, enkele kaarten later en morgen opnieuw. Een lijst plak je in uit Quizlet, Anki of Excel (`parseCards`, ook
  cellen met een nieuwe regel, csv en de kolommen en opmaak van Anki), en een stapel deel je als tekst die een ander weer inplakt.
  Lukt bewaren niet (de opslag van de browser is vol), dan zegt de app dat: `addCards` geeft dan `null`. Op het web leest elke
  wijziging eerst wat er nu staat, want een ander tabblad kan intussen kaarten toegevoegd hebben (`watchPrefs` in `storage.web.ts`). **Enkel op het toestel.** Uitloggen wist ze niet, anders dan je punten: het
  is werk dat nergens anders staat, dus een stapel draagt haar eigenaar en is verborgen tot die weer inlogt (enkel het
  verwijderen van je account wist ze). Te openen vanuit het blad van een vak in de blokkalender, een vak van Burgieclan, een
  lopende sessie (enkel als je voor dat vak kaarten hebt), "Vandaag blokken" op Home (enkel als er vandaag terugkomen), Meer en
  Zoeken; nooit vanaf het startscherm van Blokken. In de browser gaat oefenen met de spatiebalk en de pijltjes. Een stapel kan omgekeerd (`reverse`), je kan enkel oefenen wat je nog niet kent (`unknownCards`), vanaf twaalf kaarten staat er een zoekveld, en tijdens het oefenen verbeter je een kaart met "Kaart wijzigen".
- `src/campus/` - geografie, positiebepaling (`expo-location`) en wandelroutes
  op campus Arenberg voor de lokalenzoeker (`src/screens/lokalen.tsx`).
- `src/alma.ts`, `src/screens/alma.tsx`, `src/components/AlmaToday.tsx` - de
  Alma's: open of niet, de uren van de week en het menu per dag. Home toont onder
  je lessen enkel de vier op campus Arenberg (Alma 3, Quadrivium, De Moete,
  ESAT2); het Alma-scherm vraagt er met `?alle=1` ook Alma 1, Alma 2 en
  Gasthuisberg bij, als extra pillen. Een tik op een gerecht toont de foto in het
  groot. **Het menu is tegels** (18 december 2026, voorstel B uit
  https://claude.ai/artifact/2ZUUW59keUrPWXfpYMgdha): de warme maaltijden als even grote tegels,
  twee naast elkaar (foto met vergrootglas, de soort linksboven, de bel rechtsboven), de soep als
  kleine tegels, en wat er elke dag is (snacks, salades, broodjes, drank) als raster van knoppen
  die hun lijst openen, met rijen van gelijke hoogte. De groepen van Alma ("Maaltijd I",
  "Optioneel", "Bowl") staan er niet meer als tweede kop, en een gratis extra (de geraspte kaas)
  staat er niet op: dat zei niets. De soort heeft overal dezelfde vorm, een icoon en een woord in
  haar eigen kleur (`almaKind` in `src/alma.ts`, `ALMA_KIND` in de tokens); tot dan was
  vegetarisch een groene pil en varken grijze tekst. Houd tegels en rijen even hoog: dat was de
  klacht. Alma heeft geen API; vtk.be leest hun pagina's (`lib/alma/` op de
  site, een half uur in de cache) en geeft ze door via `/api/app/v1/alma`. Wijzigt
  alma.be zijn opmaak, dan valt het menu weg tot `lib/alma/parse.ts` mee is; de
  app praat nooit zelf met alma.be.
  Een warme maaltijd of een soep krijgt een bel (`src/almaFavorites.ts`, december
  2026; tot 10 december een ster); staat ze later weer op het menu, dan komt er die dag om 10:30 een lokale
  melding (Meldingen › Alma, standaard aan). Herkend aan de naam in je taal, niet aan
  de id van alma.be, die maar voor één menu geldt. De broodjes en de drank krijgen
  geen bel: die staan er elke dag.
  **Een score op vijf** (10 december 2026, optie A uit
  https://claude.ai/artifact/Xj56FPorCpZ5LSL3sdve9C, met de bel van B): een tik op een
  warme maaltijd of een soep opent de foto met een wit blad eronder (`AlmaDishPanel`, de
  `footer` van `PhotoViewer`): de bel, het gemiddelde van studenten en jouw score als vijf
  sterren. De ster betekent in de Alma dus enkel nog een score; zet er geen favoriet meer
  mee. In het menu staat bij elk gerecht dat te scoren valt altijd een ster: het gemiddelde met
  tussen haakjes van hoeveel studenten ("4,0 (8)", ook op de tegels), vanaf `ALMA_RATING_MIN` (sinds 10 december 2026 één score), anders "Scoor". Een
  vergrootglas op de foto en één keer een navy ballon boven het menu (`useScoreHint` in
  `src/almaRatings.ts`, optie 4 uit https://claude.ai/artifact/1jAHLUrBLUCguraZLeWuen) zeggen dat
  een tik de foto opent en dat je daar scoort: met vijf scores en niets eronder vond niemand het.
  Wat te scoren valt en het gemiddelde beslist de site (`lib/alma/ratings.ts`,
  `POST /alma/score`, tabel `AlmaRating`). Een gerecht telt daar op zijn Nederlandse naam,
  ook wie de app in het Engels heeft. De app toont wat je net gaf meteen (`src/almaRatings.ts`).
  **Sinds 18 december 2026 scoor je elk gerecht met een prijs, op elke dag** (feedback van een
  student: "hoezo kun je enkel dingen raten als er een foto van is"). Tot dan enkel de warme
  maaltijden en de soep, en die hadden bijna altijd een foto, en enkel vanaf de dag zelf tot een
  week erna. Nu ook broodjes, salades, snacks en desserts, met of zonder foto; geen drank, niets
  uit Diversen en geen gratis extra. Een score hoort bij het gerecht, niet bij de dag, dus ook op
  het menu van volgende week. Een gerecht zonder foto opent in de viewer als een stil vlak met
  het blad eronder. De bel volgt nog de oude regel (`canFavorite`).
- `src/trains.ts`, `src/components/TrainCard.tsx`, `src/screens/naar-huis.tsx`, `treinen.tsx` -
  naar huis met de trein (december 2026, voorstel A uit het canvas hierboven): bovenaan
  "Voor jou" de volgende vier treinen van Leuven naar je station, enkel binnen je
  vensters (standaard vrijdag 6:00 tot 22:00, en terug van zaterdag 6:00 tot zondag
  22:00). Eén station of twee om de week (een terugrit op maandag hoort bij het weekend
  ervoor), en een ander station voor één weekend. Alles op het toestel. **Op kot of pendel**
  (12 december 2026, https://claude.ai/artifact/WRUVYzonqwye8j4moQ8iG5): de eerste vraag van de
  kaart en bovenaan de instellingen, die sindsdien Trein en bus heten (`commute` in de voorkeuren).
  Op kot is wat hierboven staat. Wie pendelt, ziet elke lesdag (standaard ma tot vr) van 6:00 tot
  het omslagmoment de rit van thuis naar Leuven (`back`, "Naar Leuven") en daarna tot 22:00 die naar
  huis (`out`). Het omslagmoment is een vast uur (12:00), of met "Volgens je lessen en examens" (standaard aan)
  het begin van je eerste les of examen uit de planning in de leescache (`firstLessonOn`); zonder die dag
  het vaste uur. Een dag met een examen telt als lesdag, ook een zaterdag (23 december 2026). Die les staat dan als lijn tussen de treinen naar Leuven, op de kaart en in Treinen,
  en een trein die je te laat brengt, staat erna, lichter. Je plek in Leuven is voor wie pendelt
  waar je les hebt (Arenberg of Gasthuisberg als pil): `bus.leave`, met een andere naam
  (`leuvenPlaceName`). De pijlen in de kop van de kaart draaien de rit om tot het volgende
  omslagmoment (`flipUntil`), voor wie vroeger naar huis gaat. Een ander station of een tweede thuis
  geldt bij pendel per dag en per week in plaats van per weekend. **Vereenvoudigd op
  9 december 2026** (https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm), omdat niemand de
  vorige vorm gebruikte: de eerste keer stelt de kaart zelf twee vragen (waar thuis is, als
  adres waaruit het dichtste station volgt, en van waar je in Leuven vertrekt), zonder
  instellingenscherm. Buiten je vensters opent een tik op de kaart die vragen (en niet
  Treinen) zolang je station of je kot ontbreekt en je niet op Klaar tikte (`asked`, 10
  december 2026): de gebruiker vond anders niet hoe je dat instelde. In het venster staan de vier treinen **even groot** als vertrekbord
  (Tijd, Trein, Spoor). Met de bus is de tijd deur tot deur ("17:14 → 19:02") en staat het
  uur van de trein eronder, en een trein waarvoor je de bus al mist, valt weg. Naast het uur
  staat een lijntje zoals bij je lessen (`TRAIN_KIND` in de tokens): lichtblauw een L,
  donkerblauw een IC of P, geel een S. In de kop staan een treintje naast de titel, een rond
  vergrootglas naar Treinen (dat was "Ergens anders naartoe?" onderaan), het busje (zie
  Zonder bus hieronder), op de heenweg een speldje (standaard uit: de bus vanaf je plek in
  Leuven; aan: vanaf waar je nu bent, `fromHere`) en de drie puntjes. Er staat geen pil met je plek meer in de kop: met het
  speldje erbij was ze niet meer te lezen. Lukt het ophalen niet, dan staat er een knop Opnieuw, en tot dan
  de treinen die het laatst op het toestel bewaard werden (`cachedTrains`). **Een tik opent
  de hele reis in één scherm** (`JourneySheet.tsx`, 9 december 2026): tot dan waren "Je reis"
  en "Reisdetails" twee bladen, en de gebruiker vond dat raar. Nu staat alles daar in de
  rustige vorm van de reisdetails (`TrainDetail.tsx` levert de treinstukken): stappen, de bus
  in de kleur van zijn lijn met een speldje dat de kaart-app opent met de weg naar die halte,
  elke trein met tussenstops en samenstelling, de overstappen, en thuis. Bovenaan de
  **Melding** (heette tot 9 december "Seintje") en "Ik neem deze". **Ik neem deze** (ook in Treinen) zet de
  rit vast bovenaan Voor jou (`pinTrip` in `src/bus.ts`, `PinnedCard`): wat je nu moet
  doen ("Over 6 min vertrekken", "Trein over 4 min, spoor 9"), het schema met waar je zit,
  ook buiten je venster en na het vertrek, tot een kwartier na aankomst of tot "Andere
  trein". Hele reis toont elke trein en overstap apart. Geef de eerstvolgende geen grotere plek: dat vroeg de gebruiker
  uitdrukkelijk. Onder de vier staat **Meer treinen**, en dat opent gewoon Treinen (10 december
  2026; `meer-treinen` bestaat enkel nog als adres). Er was een tijd een apart scherm met stroken
  dagen en uren en daarna met draaiwielen; de gebruiker vond beide onhandig en wilde één scherm.
  Treinen opent nu op je rit van vandaag: Leuven naar huis, of in het weekend (tot maandagmiddag)
  en in een terugvenster omgekeerd (`directionToday`). Tussen Leuven en thuis komt de bus erbij,
  deur tot deur zoals op de kaart. Tien treinen meteen, met Vroegere (enkel bij een gekozen
  moment) en Latere treinen. Het uur van een trein kies je op het uur (één wiel, `HourSheet`),
  het moment van een bus op de minuut: dat vroeg de gebruiker zo; iRail geeft er maar zes per vraag, dus `fetchTrainsFrom` en
  `fetchTrainsBefore` in `src/trains.ts` vragen in stukken. Je station in Leuven is Leuven of Heverlee
  (`leuven` in de voorkeuren, `leuvenOf`, onder Naar huis): gebruik `leuvenOf(prefs)` of
  `isLeuvenStation` en niet `LEUVEN` waar het om je rit gaat. Een bus in de lijst draagt een
  bolletje in de kleur van zijn lijn. Een tabblad **Bussen**
  (`BusList.tsx`) heeft ook Van en Naar, standaard je kot naar het station (op de terugweg
  omgekeerd); elke kant kan ook het station, waar je nu bent of een ander adres zijn
  (`/bus/ritten` aanvaardt daarvoor twee adressen). Het moment (Nu, of Vertrek om met de kiezer
  van het toestel, uur en minuten, en de datumknop) geldt voor beide tabbladen. **In agenda** in
  het reisblad (`JourneySheet`, `src/tripCalendar.ts`) zet de hele reis, bus en trein, als één
  afspraak in de agenda van de telefoon, met een herinnering een kwartier voor je weg moet. Wie
  ingelogd is, kiest eerst: de VTK-planning (een eigen item in Kalender › Planning, `addPersonal`;
  over middernacht eindigt het om 24:00) of de agenda van de gsm. De drie puntjes openen een blad (`WeekendSheet`) met je plek voor dit
  weekend (thuis, een andere plek of een ander station) en een rij naar de instellingen (`naar-huis`: je plekken, per richting één rij dagen, en
  de uren en de overstap samen onder Uren en overstap). Een plek toevoegen kan altijd
  (`places` in `src/trains.ts`, "Oma", "Kot van Lies"): ze staat dan als pil in Treinen en
  als keuze bij "Dit weekend", en met de schakelaar "Om de week mijn thuis" wordt ze je
  tweede thuis (`second`). Zet onder Naar huis geen bronvermelding (iRail, De Lijn): de
  gebruiker wil die daar niet. Buiten je vensters is de
  kaart één regel, "Waar wil je naartoe?", die Treinen opent met het toetsenbord in Naar
  (`?kies=1`). Treinen (`treinen.tsx`, ook onder Meer): elke rit, van en naar waar je wil.
  Je plekken en je laatste bestemmingen staan als pillen alleen zolang je Van of Naar tikt
  (niet terwijl je typt; pas vanaf twee: één pil is geen keuze). Het moment is
  zoals bij De Lijn (10 december 2026): één knop ("Vertrek  Nu", "Aankomst  morgen 13:00")
  die een blad opent (`WhenSheet`) met Vertrek of Aankomst, wielen voor de dag en het uur (bij
  een bus ook de minuten), Nu en Bevestig. Bij Bussen geeft Aankomst de laatste bussen waarmee
  je op tijd bent. **Alles staat op één lijn met die knop**: tussen Leuven en thuis het busje
  en, naar huis, het speldje (dezelfde schakelaars als op de kaart van Voor jou, `offUntil` en
  `fromHere`), bij Bussen het speldje (Van wordt je locatie, of weer je kot). Ronde knoppen
  (`RoundToggle`), geen pillen met tekst en geen tweede lijn: de gebruiker vond dat lelijk.
  Geen snelkeuzes als "over een uur" of "morgen": die vond de gebruiker nutteloos.
  Van, Naar en het moment staan samen in één kaart (op beide tabbladen), en de instellingen van
  de kaart (`naar-huis`) achter een ronde knop rechts naast de pillen in de kop (`tabs.right` van
  `YellowHead`), zodat je ze terug aanzet als je ze verborg.
  De treinen komen van iRail (api.irail.be, open data van de NMBS), sinds 9 december 2026
  eerst via vtk.be (`/api/app/v1/treinen`, `lib/irail.ts` op de site: dertig seconden in de
  cache, en het laatste goede antwoord als iRail hapert) en anders rechtstreeks. Een tik
  op een trein opent de reis (`JourneySheet.tsx`): per trein het nummer en de
  richting, de tussenstops, de overstaptijd en de samenstelling (`/composition` van iRail,
  pas opgehaald bij het openklappen). De samenstelling is een pixeltekening zoals de stad
  (`src/pixel/trains.ts`): elk rijtuig naar foto's van zijn reeks getekend, met de naam
  eronder. Vooral de kop maakt ze herkenbaar (een vaste tekening per reeks, `*_CAB`): de
  Desiro geel met een zwarte ruit en een grijze boog, de AM96 met de zwarte balg, de Break
  met een gele schuine neus, de Duikbril geel rondom met één grote ruit, M6 en M7 als
  dubbeldekker met een verlaagd midden, de HLE18 met een blauwe band en de HLE13 met
  roosters. Eerste klas is een gele lijn. Een onbekende reeks wordt een gewoon rijtuig. In een lijst treinen staan vertrek en aankomst samen links ("11:34 → 13:24");
  de draaiwielen (`Wheel.tsx`, een `ScrollView` die vastklikt) zijn die van het blad met het
  moment.
- `src/bus.ts`, `src/components/BusTripCard.tsx`, `BusPlaceSheet.tsx` - de bus naar en van
  het station (december 2026, voorstel B en C uit https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg).
  De bus is geen schakelaar meer: geef je een adres thuis of in Leuven (één plek in Leuven,
  om te vertrekken en om naar terug te gaan; zonder adres stap je), dan wordt de treinkaart
  deur tot deur. Een
  adres en geen halte (9 december 2026): rond een kot liggen er vaak zes, dus elke halte tot
  twintig minuten stappen telt mee (een verre halte enkel met een lijn die geen dichtere heeft) (`WALK_REACH`), en per bus kiest de site de halte die het best
  uitkomt. **Hoever je wil stappen is geen instelling** (de gebruiker vond dat dom: 's avonds
  rijden er minder bussen en is verder stappen wel oké). In het advies weegt een minuut
  stappen dubbel (`WALK_WEIGHT`), zoals in een reisplanner. Adressen zoekt vtk.be bij Geopunt (`lib/delijn/addresses.ts`). De kaart toont per
  trein wanneer je weg moet, de rit als balk (stappen, bus, wachten, trein, bus, stappen) en
  wanneer je aankomt. Hele reis toont de reis als lijn; daar tik je op een bus om een andere te
  kiezen, ook een krappere dan je overstaptijd (standaard 4 min, instelbaar). Die keuze blijft
  per trein bewaard. Aangeraden is in Leuven de bus waarmee je het laatst weg moet en toch met
  die marge aan het station bent, thuis die waarmee je het vroegst binnen bent. "Melding"
  is een lokale melding vijf minuten voor je weg moet en schuift mee met je keuze en met de
  realtime. **Zonder bus** (9 december 2026) kan per kant (in Leuven en thuis): altijd, met
  de schakelaars onder De bus in `naar-huis` (`BusPrefs.skip`; het adres blijft), of voor
  deze rit, met het busje naast het vergrootglas in de kop van de kaart (`offUntil`: standaard
  aan, een tik zet de bus uit tot het venster sluit). Dat was eerst een keuze per trein in de
  reis zelf; de gebruiker wilde het liever zichtbaar op de kaart. Je stapt dan
  (in vogelvlucht, zoals de site rekent, met je overstaptijd als marge), of is het verder
  dan `WALK_WITHOUT_BUS` minuten, dan begint of eindigt de reis aan het station: dan word je
  opgehaald of fiets je. Elke rit draagt de kleuren van zijn lijn (`color`, van De Lijn,
  zoals op de bus: lijn 2 geel met zwart) en waar zijn haltes liggen (`fromAt`, `toAt`).
  **Hoe lang je naar een halte stapt, is de wandeling langs de straat** (10 december 2026):
  OSRM voor voetgangers op OpenStreetMap (routing.openstreetmap.de), met drie minuten marge
  (`WALK_SLACK`, eerst een; de gebruiker vroeg er twee bij), op
  de site (`streetWalks` in `lib/delijn`). In vogelvlucht was het rond Arenberg tot de helft te
  kort, en de gebruiker vergeleek elk getal met De Lijn en Apple Kaarten: hou het zo, of
  ruimer. **Een bus op de kaart** (`BusRide.tsx`, 10 december 2026, zoals de app van De Lijn):
  een tik op een busrij in Bussen, of op de halte of "Rit en haltes op de kaart" in de reis,
  toont de wandeling als stippellijn, de weg van de bus in de kleur van zijn lijn met elke
  halte, en eronder de rit als tijdlijn met de haltes ertussen om open te klappen
  (`/bus/rit?ref=`, `/bus/wandeling`). **Haltes in de buurt** (`bushaltes.tsx`, onder Van en
  Naar in Bussen): de haltes rond je kot of je locatie op een kaart en als lijst met hun
  lijnen en wandeltijd; een tik toont de vertrekken, live, en een tik op een bus de rit
  (`/bus/haltes`, `/bus/halte`). De weg van de bus komt per stuk tussen twee haltes uit de GTFS
  van De Lijn (`lib/delijn/shapes.json` op de site, gemaakt door `scripts/delijn-shapes.py`;
  draai dat opnieuw als een lijn omgelegd wordt). Een stuk dat daar niet in staat, volgt de
  straat (OSRM voor de auto, anders voor voetgangers), maar enkel waar dat niet veel langer is
  dan de rechte lijn; anders een rechte lijn. Eén autoroute langs alle haltes maakte in Leuven
  lussen, want de bus rijdt over busstroken door het centrum en tegen de rijrichting van auto's
  in; niet terugzetten. Zonder kaart in de build blijft de tijdlijn.
  **De bussen komen van De Lijn via vtk.be**
  (`/api/app/v1/bus/*`, `lib/delijn` op de site), want De Lijn vraagt een sleutel die niet in
  de app hoort. Zonder sleutel op de server toont de kaart enkel de treinen.
- `src/library.ts`, `src/components/LibraryCard.tsx`, `src/screens/bib.tsx` -
  de bibliotheken van KU Leuven (eind november 2026). Onder "Voor jou" op Home
  staat je favoriete bib (standaard de CBA) met hoe vol ze nu zit; een tik opent
  ze rechtstreeks in KURT, "Alle bibliotheken" toont de tien en daar kies je met
  de ster een andere. De favoriet staat op het toestel. De cijfers zijn de teller
  aan de deur van KU Leuven Bibliotheken; vtk.be leest ze (`lib/bib/` op de site,
  een minuut in de cache) en geeft ze door via `/api/app/v1/bib`. Een bezetting
  die niet vernieuwd raakte, toont de app niet.
  Twee lokale meldingen (`src/libraryReminders.ts`, standaard uit, onder
  Meldingen): om 18:00 reserveren en 25 minuten na je gewone uur inchecken. Je
  zaal per bib (`LIBRARY_ZONES` in `src/library.ts`) bepaalt waar KURT opent.
- `src/blokken/`, `src/components/studies/Blok*.tsx`, `src/screens/leuven.tsx`,
  `verzameling.tsx`, `blok-winkel.tsx` - de pixelstad (december 2026): je bouwt
  een gebouw uit Leuven door te studeren (timer, stopwatch of pomodoro) en verdient
  bakstenen voor avatars en thema's. De regels en prijzen staan op de site
  (`lib/app-api/studyRewards.ts`); wat bestaat, staat in het contract. **De
  tekeningen worden gemaakt, niet getekend**: `python3 scripts/blokken/maak.py`
  schrijft `src/blokken/sprites.json`, `src/blokken/plans.json` en `assets/blokken/`.
  **Er zijn 71 gebouwen** (23 december 2026): de 25 uit het canvas
  https://claude.ai/artifact/TQVPq7Kgc3N9Sqjj5D4foK (Lerkeveld tot De Waaiberg) en Thomas Morus
  (https://claude.ai/artifact/Df4TJAqGMnaQCGLYH1XeGY, 2u30) staan in
  `scripts/blokken/stad.py` en komen als laatste in `sprites.json`, zodat elk ouder beeld zijn
  kleurnummers houdt. De Nijl (6 uur, https://claude.ai/artifact/TWihQeCVy4Scw9K5kojvia, ronde 2
  versie 1 met de duim omhoog) is het standbeeld van Fathi van de kebabzaak, in `scripts/blokken/nijl.py`,
  en komt na de kraan; Fathi loopt ook als bezoeker over het eiland (`fathi`). Een kleur heet daar
  `nl...`, want `C` is gedeeld en een bestaande naam overschrijven kleurt een ander gebouw anders. Hij
  staat schuin in het raster (zijn voorkant op de diagonaal), want enkel zo wordt elk blokje van zijn
  gezicht een vol pixel; zijn naamplaatje staat wel recht, want schuin of plat lazen de letters niet.
  De zestien uit de binnenstad (23 december 2026, van de Janseniustoren en de Grote Spui tot de
  Sint-Geertruikerk en het Provinciehuis) staan in `scripts/blokken/binnenstad.py`, met kleuren
  `bs...`, `bt...` en `bu...`, en komen na al de rest in `sprites.json`. In het contract staan ze
  op bouwtijd tussen de rest: de site wil de lijst van kort naar lang.
  **Er is één verborgen gebouw, het Triflexkot** (23 december 2026, een easter egg; `scripts/blokken/triflexkot.py`,
  kleuren `tk...`, als allerlaatste in `sprites.json`; voorstel 1 uit https://claude.ai/artifact/2SzzvuQnXguT9FpEJHCZgz).
  Het staat in `STUDY_SECRET_BUILDINGS` en niet in `STUDY_BUILDINGS`, dus het telt nergens mee. Enkel het huidige
  praesidium en wie het bestuur aanduidt onder Admin › Website › App › Easter eggs krijgt het in `secretBuildings` van het
  overzicht; gebruik daarom `studyBuildingsFor(overview.secretBuildings)` waar je een gebouw kiest. Een ander krijgt van de
  server een gewoon gebouw in de plaats (`veilBuilding` op de site). Zijn duur is altijd in minuten, "67 min" en nooit
  "1u 07": toon de tijd van een gebouw dus met `buildingSpan` en niet met `formatSpan`. `maak.py` vraagt numpy, Pillow, networkx en scipy; een `uv venv` met die
  vier maakt alles byte voor byte opnieuw. Toen ging elke duur maal 4/3: de Universiteitshal duurt 8 uur en blijft het
  langste, net zo lang als de langste sessie (`STUDY_MAX_SECONDS`). Een gebouw dat voor die dag
  begon, houdt op de site zijn oude duur (`builtMinutes` in het contract, `StudyBuild.minutes`);
  verander je de tijden nog eens, dan doet `minutes` dat vanzelf. De bakstenen (`coins` in het contract) zijn geen
  bonnetjes van VTK en zijn niet te koop; houd namen en teksten nuchter.
  **Een werf die niet af raakte, is een ruïne** (12 december 2026, de schets op
  https://claude.ai/artifact/NF5anWVJfR1dfHTmPyCNWP): je stopte vroeger of je pauze duurde drie
  uur, en afmaken kan dan nooit meer. **Een lopende teller sluit na drie uur zonder de app niet
  meer** (20 december 2026, intake #44: wie 's morgens vier uur aan een stuk studeerde, stopte
  telkens op drie uur): de server telt dan tot de grens en wacht (`awaySince` op de sessie,
  `awaitsAnswer` op de site), en Blokken vraagt "Vergeten je timer af te zetten?"
  (`BlokVergeten.tsx`). Nee telt alles tot nu en de teller loopt door (`countAway`), ja stopt op
  het moment dat je kiest (`countAway` met `at`, dan stoppen met datzelfde `at`). Een levensteken
  doet tot dan niets, en komt er geen antwoord voor er acht uur bij zou komen (`STUDY_ASK_SECONDS`), dan sluit
  ze zoals vroeger op de grens. **Eén keer telt hoogstens twaalf uur netto** (`STUDY_MAX_SECONDS` in
  het contract, 23 december 2026; tot dan acht, en wie de hele dag dezelfde teller liet lopen, zag
  hem zonder uitleg stoppen). Daar stopt hij echt, met een melding (`capped` in `alarms.ts`). Haal die
  grens niet weg: een vergeten tabblad van Burgieclan stuurt de hele nacht levenstekens. Na drie uur komt de melding "Studeer je nog?"; een pauze van
  drie uur stort wel meteen in, zoals voordien. Elk gebouw op een eiland met `completed: false` staat er
  daarom ingestort (`ruinSprite`, `Plot.ruin`), getekend door `scripts/blokken/ruine.py` op twee
  hoogtes; de werf die nu gebouwd wordt, blijft een werf met kraan. Na het stoppen gaat de
  instorting (`BlokInstorting.tsx`) over in die ruïne. Op Mijn Leuven ruim je ze in de kaart van
  het perceel voor `STUDY_RUIN_CLEAR_PRICE` (10) bakstenen (`DELETE /studeren/ruines/:id`); de site
  zet dan `clearedAt` en laat ze weg uit elk eiland, maar je tijd, muntjes en cijfers blijven.
  **Dag en nacht lopen geleidelijk** (19 december 2026): `darkness` in `src/blokken/daylight.ts`
  geeft van 0 tot 1 hoe donker het is (de zon van +5 tot -7 graden, in 16 stappen), `useDarkness`
  volgt dat terwijl een scherm open staat, en een `Look` draagt het als `dusk` (`lookAt`). De
  stad kleurt eerst warm (`SCHEMER.tint`), rond zonsondergang gaan de ramen aan, en dan wordt het
  nacht (`duskPalette` in `sprites.ts`); de lucht achter het eiland en de werf gaat van papier of
  geel over een gloed en paars naar navy (`skyColor`). 's Morgens omgekeerd. Wat 's nachts brandt,
  is `LIT` in `maak.py`: een nieuw gebouw met eigen glas zet zijn raamkleur daar bij, anders blijft
  het donker (zo bleven de 25 gebouwen van `stad.py` tot die dag zonder licht, en het Bioscience Centre
  tot 20 december, want zijn `grijsraam` is een andere kleur dan `raamgrijs`). Een winkel, tegel
  of widget blijft dag (`night: false` zonder `dusk`).
  **De kraan bouwt echt** (20 december 2026, feedback #45): op de werf van Blokken (`BlokBezig`, met
  `working` op `BuildingImage`) haalt ze achteraan een pallet bakstenen, draait ze die boven je werf,
  laat ze hem op het dak zakken en draait ze leeg terug; pauzeer je, dan valt ze stil waar ze was.
  `scripts/blokken/kraan.py` tekent de stukken (mast, de giek per hoek, kat, kabel, haak, pallet) en
  per gebouw en werf waar de pallet landt (`craneWork` in `sprites.json`); `Kraan.tsx` legt ze samen.
  Wat hoger hangt dan elk blokje van de werf, staat er altijd voor, dus de giek en de haak liggen
  bovenop het gebouw en de mast eronder. De widget en elk ander scherm houden de vaste kraan.
  **Hoe lang je vandaag al zit, staat rond je avatar** (13 december 2026, richting A "Vuur" uit
  https://claude.ai/artifact/Wf2gjZaw2Gki7APkcq11Y9): in de ranglijst van een groep, enkel in de
  lopende periode, uit `todaySeconds`. Vijf treden op 2, 4, 6, 8 en 10 uur: concentratielijnen,
  opstijgende vonken, navy met vlammetjes langs de kant, vlammen erboven, en de tegel in brand
  (15 december 2026; tot dan zes tot 12 uur, met een vonkje op 2 uur, en de gebruiker vond 12 uur
  te ver; elk beeld schoof twee uur op en het vonkje viel weg. Het staat nog in `status.json`;
  `STUDY_STATUS_STEPS` in `status.ts` kiest welk beeld op welk uur). Wie een
  trede heeft, draagt die in plaats van de groene rand; het beweegt zolang hij bezig is en staat
  stil wie stopte. Wie in de lopende periode niet bezig is (pauze of helemaal niet), staat gedimd. `scripts/blokken/status.py` tekent wat voor elke avatar
  gelijk is in `src/blokken/status.json`; `src/blokken/status.ts` kleurt de tegel zelf (de
  hoekpixel is de achtergrond, een navy figuur krijgt een lichter vlak) en maakt er een PNG van in
  de wachtrij van de figuur. Rond een figuur of foto komt enkel de buitenkant. Het vuur blijft
  binnen 6 pixels boven de tegel (15 pt bij 52 pt), wat binnen de ruimte tussen twee rijen valt:
  maak het niet hoger, anders valt het over de naam van wie erboven staat. Een nieuwe avatar in
  `avatars/`: draai `status.py` opnieuw.
  **Burgieclan toont dit ook** (tab Blokken, december 2026, `frontend/src/components/blokken/`
  daar): een port van deze schermen op dezelfde routes van de site, met een kopie van
  het contract, `sprites.json`, `plans.json`, `feest.json`, `podium.json`, de avatars en de
  code van de figuur (`src/avatar/voxel.ts`, `png.ts`, `render.ts`, `drawing.ts`). Sinds 12
  december 2026 heeft ze alles van hier, ook bezoek, de vogels, de figuur, tekenen, het feest
  en de kerstman. Maak je hier nieuwe tekeningen, een avatar of iets aan die vier bestanden,
  draai dan daar `npm run blokken:sync`; een nieuw scherm, een nieuwe regel of iets in
  `src/avatar/catalog.ts` moet daar met de hand mee.
  Vijf grote bouwwerken (`STUDY_LANDMARKS`) bouw je met uren en niet met een timer.
  Het eiland zelf is `BlokEiland.tsx`: een stad met een ring, kromme straten en de Dijle
  (de plannen komen uit `kaart.py`, in `src/blokken/plans.json`), met verkeer en easter eggs die je kan
  aantikken (`src/blokken/visitors.ts`; enkel nagekeken feiten, want het zijn deels mensen
  die nog leven). Op de ranglijst van een groep, je statistieken en die van een groepsgenoot liggen de dagen
(of weken, maanden) als pagina's naast elkaar (`PeriodPager` in `BlokPeriode.tsx`, 10 december
2026): een horizontale `ScrollView` met paging, zoals de tabbladen van Studies en de dagen van
Alma, met vroeger, deze en later, en elke pagina haalt haar eigen periode op. De gebruiker vond
elke zelfgemaakte veeg niet vloeiend genoeg; maak er geen nieuwe. Mijn Leuven houdt `PeriodSwipe`
(een Pan van react-native-gesture-handler), omdat drie eilanden tegelijk tekenen te zwaar is;
daar blijven de vorige cijfers gedimd staan tot de nieuwe er zijn (`useKeptData`). Zet in zo'n
pagina geen horizontale lijst. Sinds iOS 26 veegt een stack over het hele scherm terug, dus
beide zetten `fullScreenGestureEnabled` uit: terug gaat dan enkel vanaf de rand. `blok-statistieken.tsx` is van jezelf: je tijd per vak met wanneer je examen is (en de vakken met een examen binnen vijf weken waar je nog niets voor deed, `courseRows`), je ritme, een tijdlijn, hoelang je zit,
  en elke keer apart, die je daar weggooit of een ander begin en einde geeft (13 december 2026,
  met draaiwielen; tot dan enkel korter met -15/-5/-1). Langer mag, op vertrouwen, maar **tijd
  erbij levert nooit bakstenen op**: de site zet ze als rij zonder slot, een werf raakt er niet
  mee af en het saldo gaat nooit omhoog; korter kost de bakstenen van die tijd (`BlokSessies.tsx`,
  `editStudySitting` in `lib/app-api/studySittings.ts` op de site). Sinds diezelfde dag bewaart
  de site wanneer elke pauze viel (`pauses` op `StudySession`, `NULL` bij een oudere rij): de
  tijdlijn toont ze als dunne lijn binnen een blok, Per uur legt geen tijd in een pauze, en
  "Langste stuk zonder pauze" is het langste stuk ertussen, ook over gebouwen heen: begin je
  binnen vier minuten na een keer aan de volgende, dan loopt het door (`longestFocus`,
  `STUDY_SWITCH_GRACE_MS`; niet na een pomodoro met pauzes). Van een keer van daarvoor is enkel
  de som bekend; die telt nog helemaal. Een groepsgenoot ziet een deel
  ervan met een tik op je naam in de ranglijst (`studiegenoot/[id]`, zoals in YeolPumTa); een tik op de avatar daar toont hem in het groot (`AvatarZoom`, 15 december 2026), met de
  apps die je openliet bij het slot (`allowedAppsReport` in `src/focus.ts`; op een iPhone enkel
  hoeveel). De ranglijst van een groep opent op vandaag en is per persoon een raster van vier
  per rij (december 2026, optie A uit https://claude.ai/artifact/9tbi1QQ8AxArFrvbrv5avN): wie
  dezelfde voornaam heeft, krijgt de eerste letter van de achternaam erbij (`shortNames`). De avatars per
  studierichting tekent `scripts/blokken/richtingen.py`; ze staan op de plank Burgie.
  De panda heeft drie tekeningen (12 december 2026): wie hem kocht, kiest in de winkel welke hij
  draagt (`STUDY_AVATAR_VARIANTS` in het contract, gedragen als `panda.bamboe`). Een nieuwe
  tekening van een avatar komt daar en in `AVATARS` bij, niet als eigen avatar in `STUDY_AVATARS`.
  Sinds 18 december 2026 hebben ook de eenden er zo: de badeend met een zonnebril, als piraat of
  als cowboy, en de woerd en het vrouwtje als heer, piloot of koning (`scripts/blokken/eenden.py`,
  gekozen uit vijftien voorstellen per eend). Draai daarna `status.py`, en vergroot ze zoals `maak.py`.
  Twaalf avatars van 21 december 2026 (negen dieren, en oscilloscoop, microscoop en zonnepaneel op
  Burgie, gekozen uit https://claude.ai/artifact/RcchUXF32TdtqLxqC4nq37) tekent `scripts/blokken/meer.py`,
  met een eigen palet: `dieren.py` en `eenden.py` zetten letters in het gedeelde `INK` anders.
  Angela, de camionette van VTK (`scripts/blokken/angela.py`, `vanSprite`), rijdt mee op de
  ring, even snel als de eerste auto en een halve baan erachter; de auto's zelf blijven wat ze
  waren. Werktuigkunde (`wtk`, Celestijnenlaan 300) is sinds december 2026 een gebouw van 3u40.
  Er zijn zes grote bouwwerken (bib, imec, Gasthuisberg, Oude Markt, kasteel, stadhuis); komt
  er een bij, zet dan ook dat aantal in `GROTE` in `kaart.py`, anders valt het laatste van het eiland.
  **Op kerstdag** (25 december in Brussel, `isChristmas` in `src/blokken/kerst.ts`) ligt elke stad
  in de sneeuw, ook zonder het thema Winter (`themeToday`), en vliegt de kerstman over het eiland
  van Mijn Leuven en de groep (`Kerstman.tsx`, de tekening in `scripts/blokken/kerst.py`). Dat is
  enkel een beeld: het thema dat je kocht blijft wat de server zegt, en de winkel
  (`blok-winkel.tsx`) toont elk thema zoals het is, dus gebruik daar geen `themeToday`. Testen
  doe je door de datum van het toestel op 25 december te zetten.
  Berichten tussen groepsgenoten hebben grenzen op de server (`studyNudges.ts`).
  **Op bezoek en de haan en de uil** (december 2026): een groepsgenoot laat op je eiland een
  bloem, tekening of briefje achter (`bezoek/[id]`, `BlokBezoek.tsx`, `studyNotes.ts` op de site),
  en wie vandaag als eerste begon en gisteren als laatste stopte, krijgt de haan of de uil
  (`BlokVogels.tsx`, `studyBirds.ts`). Op de groep staan de vogels in een kaart die standaard
  dicht is ("De rare vogels", 14 december 2026), en elke vogel heeft hetzelfde vlak (`TILE`). Blader je in de ranglijst terug naar een vorige dag, dan
  zijn de kaart, de namen en de daken die van die dag (22 december 2026, `birds` op
  `AppStudyGroupBoard`, enkel bij `periode=dag` en `terug` vanaf 1), met de uil van die dag zelf; op
  vandaag blijft het de uil van gisteren. Een vorige week of maand heeft er geen. Sinds 10 december 2026 kies je de bloem uit zestien
  (`BLOEMEN` in `bezoek.py`, de namen in `FLOWER_NAMES`; zet een nieuwe achteraan) en teken je
  de tekening zelf, op hetzelfde blad als je avatar (`DrawingBoard.tsx`); die tekening ziet
  iedereen die op bezoek komt (sinds 13 december 2026; daarvoor enkel wie ze maakte en wie ze
  kreeg), een briefje lezen nog altijd enkel die twee. Zolang dat blad op het scherm staat, is de iOS-veeg
  terug uit: een lijn van links naar rechts bracht je anders een scherm terug. Een studiedag loopt daar van 4:00 tot 4:00: het einde van
  een sessie die voor 4:00 begon, telt voor de avond ervoor. De figuren tekent
  `scripts/blokken/bezoek.py`; hun plek op een dak staat als `roofs` in `sprites.json`.
  Op bezoek gaan kan ook in de praesidiumgroep (december 2026). De melding van een bezoek
  volgt enkel `study.visit`, ook uit die groep (sinds 11 december 2026; `study.praesidium`
  geldt enkel voor pauze, aanmoedigen en porren), en komt in de taal van de app van wie ze
  krijgt: de app stuurt `locale` mee bij `/push/register`. Wie meer dan een vogel heeft, draagt ze
  naast elkaar op hetzelfde dak, en op Mijn Leuven elk op een eigen dak. Het eiland van
  de groep en dat op bezoek openen met een tik over het hele scherm (`EilandViewer.tsx`).
  **Het eiland van een groep is wat de groep bouwde** (14 december 2026): het volgt de dag, week,
  maand of blok die in de ranglijst open staat (`onPeriod` van `GroupBoard`), met elk gebouw dat
  af raakte, elke ruïne en de werven van wie nu bezig is (`GET /studeren/groepen/:id/eiland`,
  `studyGroupCity` op de site, hoogstens `STUDY_GROUP_CITY_MAX`). Tot dan stond er enkel wat
  iemand op dat moment bouwde, en verdween een gebouw zodra het af was; dat begreep niemand.
  **Die stad groeit mee tot 400 gebouwen** (21 december 2026; tot dan hoogstens 120, en de rest
  stond er niet op): de app vraagt `&alle=1` (tot `STUDY_GROUP_CITY_ALL`), `kaart.py` heeft er plannen
  van 200 en 400 bij (`GROOT_ZAAD`, zonder grote bouwwerken en op ware grootte, achteraan in
  `plans.json`), en boven 400 komt er een eiland bij, met pijltjes ("Eiland 2 van 3", `splitIslands`;
  het nieuwste opent, met de vogels, wie wandelt en het feest). Groter dan 400 niet: een plan wordt op
  de telefoon een beeld van tientallen MB. Een oudere app vraagt niets en krijgt er nog 120.
  Iedereen kiest zelf wat hij bouwt: er is geen gebouw van de groep.
  **Examens in je groep** (14 december 2026, op vraag van een lid): je examens vul je in onder
  Kalender › Planning › Blok (op Burgieclan), en vtk.be houdt er een kopie van bij telkens je
  planning langskomt (`StudyExam`, `mirrorExams` op de site; Home laadt die al voor je lessen).
  Je groepen zien standaard het vak, de dag en het uur (opt-out met de schakelaar in Blok,
  `ShareExams` in `BlokView.tsx`). Op de groep staat onder "Examens" (uitleg achter het
  info-icoon) een echte agenda (14 december 2026, nummers 1, 11 en 13 uit
  https://claude.ai/artifact/3kkSJ9QvqDKwiKHxFRUU77; de gebruiker vond elke vorm zonder agenda
  onoverzichtelijk, en dat is de enige eis). Een gewone groep kiest met twee pillen naast de kop,
  bewaard op het toestel: Maand (dezelfde kalender als je eigen blok, `MonthGrid` in
  `src/components/planning/`, met onder een dag het lijntje van een examen, gesplitst in de kleur
  van elke groepsgenoot die dan examen heeft, `COURSE_COLORS`, en eronder de gekozen dag met elk
  examen op zijn uur) of Week (een weekstrook met bolletjes en eronder de hele
  week als agenda; lege dagen na elkaar worden één regel; door de strook veeg je van week tot
  week). De kalender opent op de maand van de examenperiode (januari of juni, `examPeriodMonth`),
  niet op die van vandaag, met daarin de eerstvolgende dag met een examen. Naar je eigen examens
  gaat een klein rond potloodknopje naast de pillen, geen rij onder de kalender. Een rond klavertje (enkel het klavertje, `Clover`, sinds 15
  december 2026; op Home "Wens Marie succes" met het klavertje erachter) wenst in één tik succes, en een rond knopje ernaast stuurt een
  eigen berichtje; een navy ballon zegt de eerste keer wat de twee doen (`WishHintFor`). Ze staan bij elk examen
  (`BlokExamens.tsx`, `src/exams.ts`). Met een rond poppetje naast het potlood (of een tik op een naam in de legende) zie
  je enkel de examens van één persoon, in beide kalenders (15 december 2026, op vraag van de gebruiker; in het praesidium
  met een zoekveld, en dan met diens lijntjes en de dag eronder). Op de cijfers van een groepsgenoot (`studiegenoot/[id]`)
  staan zijn examens bovenaan (`MemberExams`), sinds 15 december 2026 in de vorm van je eigen
  examens (`CourseTimeline`): standaard dicht, open een tijdlijn, met het klavertje en het berichtje rechts. De praesidiumgroep (tachtig mensen) heeft
  enkel de maand (ook `MonthGrid`), met per dag hoeveel examens in plaats van het lijntje (geel,
  en donker vanaf vier), en Iedereen
  (standaard) of Mijn post in de kop; een tik opent een blad met die dag per post, je eigen post eerst. Bouw daar
  geen lijst, zoekveld of tweede weergave meer bij zonder dat het gevraagd is. Onder de maand in Planning › Blok staan je vakken als tijdlijn
  (`CourseTimeline` in `BlokView.tsx`): de dag groot links, een lijn in de kleur van het vak,
  standaard dichtgeklapt onder "Je examens", boven de kalender. Er staat geen "Nog 24 dagen tot je volgende examen"
  meer boven de kalender. De kaart van de dag toont je taken met één knop "Taak toevoegen" die het
  formulier opent, en onderaan Examen toevoegen en Vrije dag als twee pillen (14 december 2026). Je examens en taken staan ook bovenaan hun dag in Planning › Week, als chips in de kleur van het vak (`contentByDay` met `buildBlok`, december 2026, zoals de week van Burgieclan); een tik opent Blok op die dag. Blok heeft naast Maand ook een Lijst (`BlokList` in `BlokView.tsx`, 16 december 2026, zoals de lijst op Burgieclan): elke dag van vandaag tot je laatste examen onder elkaar, per taak het vak klein in zijn kleur met de titel eronder (meteen te typen) en rechts het vakje; de knop Maand/Lijst staat in de kop van de kalender of de lijst, geen regel apart, en de keuze blijft bewaard (`planning.blok.layout`). Een examen met een uur staat in de week in de uren, zo lang als het duurt (`duration`, drie uur tenzij ingevuld in het examenblad); zonder uur blijft het een chip bovenaan. "Je examens" staat dicht zo laag mogelijk, zodat de dag eronder zonder scrollen in beeld komt, en de strook boven de uren in de week telt enkel de dagen die je ziet. De vakkleuren (`COURSE_COLORS`) zijn dezelfde twaalf als `--color-course-1` tot `12` op Burgieclan, met `ON_COURSE` als tekstkleur erop. Home toont onder Voor jou enkel vandaag en morgen (`ExamsCard`, hoogstens drie
  groepsgenoten) en wie jou succes wenste. Blokken toont je volgende examen onder de tegels en
  boven je grote bouwwerk (`NextExamCard`), of de vraag om ze in te vullen. Een examendag telt als
  vrije dag (`freeDaysOf` op de site) en heet "examen" in je week op Mijn Leuven
  (`overview.examDays`). Succes wensen kan één keer per examen per persoon tot het begint; de
  melding volgt `study.luck`.
  **VTK-dagen op het eiland** (december 2026, https://claude.ai/artifact/Pgx5mTKoBWjqrZG66px5ck):
  op de dag van de jobfair, de 24 urenloop of het galabal staat dat evenement in elke stad, op het
  voorste vrije perceel (is er geen, dan wordt de stad een perceel groter), met wie erbij hoort op
  straat: lopers op de ring in plaats van auto's, supporters, pakken met een draagtas, gala. Welk
  evenement en wanneer, beslist de server: het bestuur kiest het in de admin bij het evenement
  (`islandScene`, enkel wie alle evenementen beheert), en `/studeren/feest` geeft het van middernacht
  op de eerste dag tot het einde. Een tik op de zaal opent het evenement. De tekeningen maakt
  `scripts/blokken/feest.py` in een eigen `feest.json` met een eigen kleurentabel; `src/blokken/feest.ts`
  zet ze neer en `BlokFeest.tsx` tekent de lasers, de confetti en de lampen. Enkel op Mijn Leuven,
  de groep en op bezoek, niet in de winkel.
  **Je figuur** (`src/avatar/`, `src/screens/figuur.tsx`, 9 december 2026, het canvas op
  https://claude.ai/artifact/BwEUzo64eDZkoNDLAwcCW1): jezelf als blokjesfiguur in de stijl van de stad, als avatar in
  plaats van je foto (`avatar: "figuur"`). Lichaam (man, vrouw, neutraal, lengte, postuur,
  spieren, huid) en gezicht zijn gratis; kapsels, kleuren, kleren, iets op je hoofd en extra's
  (veel per richting: labojas, fluohesje, soldeerbout, wafer, ...) koop je per stuk met
  bakstenen. Het praesidiumshirt, de praesidiumtrui en het lint zijn enkel voor wie ooit op
  een post stond (`praesidium` in de winkel, `wasPraesidium` op de site). Als easter egg krijgt de
  praeses van Farmaceutica, LBK en Industria het lint van zijn kring (`"kring"` in het contract,
  `LINTEN` in `voxel.ts`); wie dat is, duidt het bestuur aan onder Admin › Website › App ›
  Easter eggs (`StudyKringSash` op de site, per gebruiker: geen namen in de code), en de winkel
  geeft het als `granted`. Wat bestaat en wat het
  kost, staat in het contract (`STUDY_LOOK_ITEMS`, sleutels `look:<deel>.<naam>`); de namen en
  waar een extra zit (één per hand) staan in `src/avatar/catalog.ts`. **De figuur wordt op het
  toestel getekend**: `voxel.ts` bouwt ze uit blokjes, `png.ts` maakt er een PNG van, en
  `render.ts` doet dat in een wachtrij die de app laat ademen en alles bewaart. Hermes heeft
  geen JIT: een figuur kost er zo'n 20 ms, dus teken nooit tientallen tegelijk buiten die
  wachtrij. Elke groep heeft onder "Wat jullie nu bouwen" een **groepsfoto** van iedereen met
  een figuur voor het kasteel van Arenberg (`GroupPhotoCard` in `Figuur.tsx`, het kasteel getekend
  naar de foto in `castle` in `render.ts`), om in te zoomen. **Koppels** (13 december 2026, een
  easter egg; canvas https://claude.ai/artifact/X6EinFTQQgveC7kku1FdKz, variant D): wie het bestuur
  in diezelfde admin als koppel aanduidt (`StudyCouple`), krijgt in de praesidiumgroep
  `holdsHandWith`, en staat op de foto vooraan naast elkaar, 3 px verder uit elkaar, met de
  binnenste arm schuin naar beneden tot de handen elkaar raken (`Pose` in `voxel.ts`; wie kleiner
  is, heft de hand). Uit de handen stijgt om de twintig seconden een pixelhartje op (`RisingHearts`).
  Handen omhoog vond de gebruiker dom: handjes vasthouden doe je met de armen naar beneden, en
  achteraan zou de rij ervoor ze verbergen, dus een koppel staat altijd vooraan. Vanaf `WIDE_FROM` (19) mensen is ze een
  panorama in twee of drie rijen waar je in de kaart door veegt: het praesidium is met tachtig, en
  verkleind tot de kaart was niemand nog te herkennen;
  in de praesidiumgroep ook per post, in het blad van die post. Een rij staat 21 px hoger dan de rij ervoor, zodat elk gezicht met de schouders boven
  de haren vooraan uitkomt, en de grootsten staan achteraan (12 december 2026). Een neus is een
  schaduwpixel en geen blokje, lang haar hangt onder de schouder enkel achter de rug, en een
  fleece of hoodie (`los` in `TOPS`) heeft geen taille: anders vulde het logo van de praesidiumtrui
  de hele taille. Elk kort kapsel wordt na het tekenen afgerond (`ROND` en
  `afronden` in `voxel.ts`), anders werd het een helm of een pet; een kuif is een heuvel en geen
  doos, en een hanenkam een kam. Burgieclan toont de figuren
  ook (december 2026), met dezelfde code.
  **Je figuur wandelt mee** (20 december 2026): over je eiland op Mijn Leuven, en over dat van
  de groep (jij altijd, de anderen met een figuur enkel terwijl ze leren; samen hoogstens vijf,
  `people` van `Island`). Op straat is het een figuurtje zo groot als de andere wandelaars, in de
  kleuren van je grote figuur, met twee passen en vier richtingen (`src/avatar/mini.ts`, getekend in
  de wachtrij via `useMiniWalker`). Wie in het grote scherm (`EilandViewer`) de zaal van een VTK-dag
  aantikt, sluit dat eerst (`IslandViewerContext`). **Nakijken met het oog**:
  `node scripts/figuur/preview.mjs <deel|turn|mini|look|body> [map]` maakt contactbladen;
  `npm run contract:check` (deel van `npm run check`) kijkt ook na dat elk stuk uit het contract een naam
  heeft en ook echt getekend is (een naam die `voxel.ts` niet kent, wordt stil het gewone stuk), en
  dat niets buiten het raster valt. Komt er een stuk bij, draai dan beide.
  **Nieuwe stukken staan in `src/avatar/stukken/`** (20 december 2026), niet in `voxel.ts`: per
  deel een bestand (`haar`, `hoofd`, `bril`, `baard`, `top-shirts`, `top-truien`, `onder`,
  `schoenen`, `extra-gezicht`, `extra-hals`) met een register dat voorgaat op wat `voxel.ts` zelf
  tekent, en `NAMEN` met de naam in twee talen, de prijs en bij een extra de plaats. `catalog.ts`
  leest die namen; de prijs moet ook in het contract op de site, en `contract:check` kijkt na dat ze
  gelijk is. Zo kwamen er op die dag bijna 400 stukken bij uit de eerste versie van de figuur.
  De prijzen hebben vaste treden: 0, 40, 60, 120, 200 en 300 (en 90 en 150 van ervoor). Een extra
  heeft een plaats, en twee op dezelfde plaats kan niet (`toggleExtra`): de handen, hals, lint, rug,
  schouder, en in het gezicht ogen, oren, oorvorm, neus, neusvorm, mond en gezicht (verf). De kiezer
  (`figuur.tsx`) zet wat in het gezicht zit onder Gezicht, met het hoofd van voren als tegel, en de
  rest in groepen onder Extra's; een nieuwe plaats komt onder "Nog meer" tot je ze daar groepeert.
  Een hoofddeksel dat zelf haar weghaalt (een hoofddoek, een helm), gebruikt `k.isHaar` en niet de
  kleur van het haar: een rugzak of een kap kan dezelfde kleur hebben.
  **Je avatar tekenen** (`src/screens/tekenen.tsx`, `src/avatar/drawing.ts`, 9 december 2026):
  20 bij 20 pixels zoals de andere avatars, in de kleuren van `STUDY_DRAWING_PALETTE`, op drie
  plaatsen naast elkaar, als laatste tegel van Burgie in de winkel. Tekenen en bewaren is gratis, zodat je al tekent terwijl je spaart;
  een ervan dragen (`avatar: "tekening"` met `slot`) vraagt het tekenblad van 500 bakstenen.
  De server bewaart enkel kleurnummers, de app maakt er een PNG van (`DrawingImage`).
- `src/lessonsWidget.ts` - de widget met je lessen (december 2026), en je examens met een uur ertussen; zijn er
  geen lessen meer, dan staat er wanneer je volgende examen is: je volgende drie
  lessen als lijst, je dag als strook, en op een iPhone ook op het vergrendelscherm. De app
  zet een week aan fasen klaar uit de planning van Home; de widget beslist niets. Native in
  `targets/StudyWidget/LessonsWidget.swift` en `modules/vtk-focus/android`
  (`LessonsWidgetProvider.kt`, `DayWidgetProvider.kt`); zie `docs/blokken-slot.md`.
- `src/focus.ts`, `src/components/studies/FocusSheet.tsx` - de andere apps op slot
  zolang de teller van samen blokken loopt, en de widget. Het slot gaat altijd
  vanzelf open op `session.closesAt`, en pauzeren en stoppen halen het eraf ook zonder
  netwerk (`src/blokken/offline.ts`: de stap gebeurt meteen op het toestel en gaat later
  met zijn moment naar de server); houd dat zo. Zie `docs/blokken-slot.md`.
- `src/api/useResource.ts` - het patroon van elk scherm dat gegevens ophaalt:
  cache tonen, ophalen, en het zeggen wanneer die verversing niet lukte.
- `src/useKeepFresh.ts` - een scherm dat blijft staan, stil verversen bij het terugkomen of als de app weer
  opengaat (december 2026): meteen op een nieuwe dag, na een wijziging ergens in de app of na het inloggen,
  anders hoogstens één keer per minuut (geteld vanaf het laden, zodat Home ook klopt als een melding meteen Broodjes opende), tenzij er intussen een aanvraag zonder antwoord bleef (`lostSince`). **Geef een nieuw tabscherm of een scherm met gegevens die elders
  wijzigen deze hook**; tot dan zag wie 's morgens de app opende op Home nog gisteren.
  Een wijziging die niets aan een scherm verandert (een levensteken), krijgt `quiet` in `apiFetch`.
- `src/interest.ts` - de ster bij een evenement: meteen op het scherm, en mislukt ze, dan komt enkel die ster
  terug (`saveInterest`). Zet voor zoiets nooit een bewaarde kopie van de hele lijst terug, maar gebruik `update`
  van `useResource`: anders draai je ook terug wat er intussen bij kwam.
- `src/addToCalendar.ts` - "In agenda" voor een reis, je eigen shift en je uren aan de piano: de VTK-planning
  of de agenda van de telefoon, enkel op een tik. Het blijft een kopie.
- `src/format.ts` - datums, uren en geld, altijd in `Europe/Brussels`.
- `src/i18n.ts` - de taal (`LANG`, `IS_EN`) en `t(nl, en)`. Zie regel 7.
- `src/restart.ts` - herlaadt de app, voor wat bij de start vastligt (thema, taal).
- `src/updates.ts` - haalt een gepubliceerde update zelf op (bij de start en bij terugkomen)
  en laadt ze in na vijf minuten weg; een scherm met `useHoldUpdates` (inloggen, betalen,
  admin, scanner) houdt dat tegen. Onderaan Meer › Profiel staat welke commit en update je
  draait (`AppVersion`, de commit uit `metro.config.js`). Zie `docs/release.md`.
- `src/monthGrid.ts` - datumsleutels voor de kalender en de agenda. **Geen kopie van
  `calendarGrid.ts` op de site**: die rekent met de lokale tijd van de machine,
  en op een telefoon is dat niet noodzakelijk Brussel. Hier draait alles op
  datumsleutels (`YYYY-MM-DD`) en op UTC-middag, zodat geen tijdzone en geen
  zomertijdsprong een dag kan verschuiven.
- `src/navigation.ts` - de kaart van tabs en schermen, plus `useTabRouter`. De
  enige plek waar staat welk scherm in welke tab hoort.
- `src/screens/` - de schermen zelf (onder meer `lokalen.tsx` voor de
  lokalenzoeker en `peilingen.tsx` voor stemmen op actieve peilingen). Een
  bestand hier is een gewone component; het weet niet in welke tab het getekend
  wordt, en dat hoort ook niet.
- `src/nativeRoute.ts` - vertaalt een pad uit het CMS naar een scherm in de app.
  Het CMS kent de app niet en zet "Piano reserveren" als link naar `/piano`;
  zonder deze tabel zou dat in een browser openen terwijl er een scherm voor
  bestaat. **Komt er een native scherm bij, voeg hier dan een regel toe.**
- `src/push.ts` - pushberichten. Toestemming wordt **één keer vanzelf gevraagd
  zodra je ingelogd op Home staat** (`askPushOnce`, sinds november 2026), en
  niet vóór je ingelogd bent; op iOS krijg je maar één kans. Wie toen weigerde,
  zet ze later aan via Meer -> Meldingen.
- `src/screens/liederboek.tsx`, `src/screens/lied/[id].tsx`, `src/liederboek.ts` -
  Meer › Liederboek: de liedjes van codex.rondgezang.be (met toestemming), in
  de app zelf bewaard (`src/data/liederboek.json`). Zie `docs/liederboek.md`.
- `src/spel/`, `src/components/spel/`, `src/pixel/`, `src/screens/spelen.tsx`,
  `quiz.tsx`, `spel/[key].tsx` - Spelen (december 2026): het weetje van de dag,
  de quiz van de dag (tien vragen, sinds 12 december 2026 voor iedereen dezelfde) en
  eenendertig spelletjes met een ingenieurskant, als sectie op Home en als scherm.
  **Iedereen speelt dezelfde puzzels in dezelfde volgorde** (12 december 2026): ingelogd
  vraagt elke poging haar zaadje aan de site (`POST /spel/scores/:spel/start`), en je
  n-de poging in een periode is voor iedereen dezelfde. De teller gaat op bij het starten,
  zodat opnieuw beginnen de volgende puzzel geeft. De periode van de ranglijst is een beurt
  van de rotatie uit de admin, zonder rotatie een week (`boardPeriod` op de site). Een
  uitdaging telt niet voor de ranglijst. Zonder login of zonder antwoord van de site speel
  je met een eigen zaadje (`newSeed`). Welke
  spelletjes er zijn en hoe hun score telt, staat in het contract (`APP_GAMES`);
  welke er vandaag getoond worden (alles, of een rotatie), stelt het bestuur in
  onder Admin › Website › App › Spelletjes en komt mee als `lineup` (`lineupGames`
  in `src/spel/games.ts`). Een uitdaging voor een spel dat niet meer getoond wordt,
  speel je nog uit. Een spel moet te spelen zijn met redeneren, niet met iets dat
  niemand vanbuiten kent (daarom viel de kleurcode van weerstanden weg);
  de weetjes, de vragen en wat juist is staan op de site (`lib/spel/`). Een spel
  krijgt een zaadje (`src/spel/random.ts`) en is daarmee volledig bepaald: zo
  speelt een vriend bij een uitdaging exact hetzelfde spel. **Gebruik in een spel
  dus nooit `Math.random`**, enkel de `rng` uit dat zaadje. De tekeningen zijn
  pixelart als SVG (`src/pixel/`, kleuren in `PIXEL` in `tokens.ts`), in de stijl
  van de pixelstad, op een eigen pastel tegel zodat ze ook in het donker lezen.
  **Je kan de spelletjes een tijd uitzetten** (22 december 2026, intake #57): onder Spelen en onder
  Meer › Instellingen (`GameStop`), tot een dag en uur dat je zelf kiest, hoogstens zestig
  dagen. Tot dan zijn elk spel, de quiz, Almadle en je uitdagingen dicht en blijft enkel het weetje.
  Het kan bewust niet terug of korter (`src/spel/stop.ts`, op het toestel): voeg daar geen uitweg aan
  toe. Een nieuw scherm waar je speelt, hoort in `GamesGate`.
  **Almadle** (`almadle.tsx`, `src/spel/almadle.ts`, 9 december 2026) staat onder de quiz
  als tweede spel van de dag: raad het Alma-gerecht in zes beurten, hetzelfde gerecht als
  op almadle.be (repo `Almadle` naast deze, van Witse Panneels). Het gerecht en de lijst komen
  van `almadle.be/api/app/daily?date=` (met de datum in Brussel), de korrelige foto per beurt
  van `/api/image`, en een uitslag gaat naar hun telling (`/api/track`). Geen login; je beurten
  van vandaag staan op het toestel. De regels zijn die van de site: verandert er daar iets,
  trek `compareDish` mee.
  **Robotdokter** (`robotica`, december 2026) is anders dan de rest: een robot doet
  iets fout, je kiest een van vier ingrepen (PID, anti-windup, Kalmanfilter, IMU,
  visuele odometrie, encoder, stroommeting, poolplaatsing, bewegingsprofiel,
  feedforward, ...) en ziet ze uitgevoerd. Of het werkt, beslist een kleine
  simulatie (`src/spel/roboticaSim.ts`), geen lijst met antwoorden. Er zijn vijftien
  robots; een spel van acht rondes neemt er drie, met twee rondes waarin je zelf
  afstelt met schuifjes en het verloop meteen ziet (`src/spel/roboticaTuning.ts`: de
  PID van een arm, een lijnvolger, een slinger op een kar, en een dubbele slinger met
  LQR), en drie doe-rondes waarin je zelf de robot bent (`RoboticaPlay.tsx`, de
  tekeningen en de logica in `RoboticaPlayScenes.tsx`): een robot terugvinden in een
  gang met een Bayesfilter (`roboticaLocalize.ts`), met een arm met twee scharnieren
  een blok over een krat en een muur in een bak leggen, waarbij je de elleboog moet
  omklappen (`roboticaReach.ts`, inverse kinematica, 64 opgaven), en een slinger op
  een kar zelf rechthouden door windstoten, met daarna een LQR-regelaar als schim
  over je poging (`roboticaBalance.ts`). De eerste ronde is altijd een opgave, en
  nooit staan twee rondes van hetzelfde soort na elkaar.
  Elke keuze geeft een eigen beweging; een onderdeel dat natuurkundig niets
  verandert, staat in `IDLE` en verschijnt dan als lampje dat nooit gaat branden,
  want een beweging verzinnen zou liegen. `npm run spel:check` kijkt na dat per
  robot precies één ingreep slaagt, dat geen twee keuzes hetzelfde bewegen buiten
  `IDLE`, dat elke afstelling haalbaar is maar niet vanzelf lukt, dat elke opgave
  voor de arm kan maar enkel met omklappen, en dat de slinger haalbaar is voor een
  regelaar die 0,25 s te laat reageert. Stel je daar iets bij, draai dat dan.
- `src/screens/wegwijzer.tsx`, `src/floorplan/` - Meer › Wegwijzer: het
  grondplan van de VTK Jobfair, overgenomen uit vtk-floorplan-app (de onderdelen
  in `src/floorplan/` zijn bijna letterlijk die van daar, met `theme.ts` als
  vertaling naar onze tokens). Leest `/api/events/vtk-jobfair/floorplan` op
  career.vtk.be en bewaart het laatste plan voor in een beurshal zonder netwerk.
- `src/scanKind.ts` - welk soort code er gescand is in **Code scannen**
  (`scannen.tsx`): uitnodiging, pas of fakbar, en een ticket dat daar niet
  meetelt en naar Tickets scannen verwijst. De prefix zegt welke. Sinds eind
  november 2026 staat het niet meer onder Meer en niet meer op Home (het werd
  niet gebruikt); enkel "Uitnodiging scannen" bij Tickets scannen opent het nog.
- `src/screens/voorkeuren.tsx`, `src/components/SettingRow.tsx` - Meer › Instellingen
  (december 2026): alles wat je aan de app zelf kiest, in groepen, met rechts wat er nu
  staat. Thema, taal, wat er op Home staat, de ronde knop, je doelen en de timer van Samen blokken, je lessenrooster en de agenda van je planning (`/kalender?tab=planning&blad=instellingen|agenda`), meldingen, je station en bib,
  feedback en de server. Een schakelaar is overal `Toggle` (`src/components/Toggle.tsx`), nooit een losse `Switch`: die is
  in de browser groenblauw. Een nieuwe instelling krijgt hier een rij (`SettingRow` of
  `SettingSwitch` in een `SettingGroup`), ook als ze daarnaast bij haar onderdeel te vinden
  is; het blad om te kiezen bestaat maar één keer (`ForYouSheet`, `QuickLinksSheet`,
  `ShortcutSheet`, `ThemeSheet`, `LanguageSheet`). Het adres is `/voorkeuren`, want
  `/instellingen` is de servermodal. Alles over je account (uitloggen, verwijderen) staat
  onder je profiel.
- `src/screens/zoeken.tsx`, `src/appIndex.ts`, `src/recentSearches.ts` - Zoeken (december 2026)
  toont bovenaan wat de app zelf heeft (schermen, instellingen, liedjes en je vakken van Burgieclan uit de
  leescache; op het toestel, met trefwoorden in twee talen) en eronder wat de server op vtk.be vindt. **Komt er een scherm of
  een instelling bij, zet ze dan ook in `appIndex.ts`**, met waar ze staat; een blad onder
  Instellingen open je met `/voorkeuren?open=...`. De laatste zoektermen staan op het toestel en
  gaan weg bij het uitloggen.
- `src/components/HomeShortcut.tsx` - de ronde knop in de gele kop van Home:
  iedereen kiest zelf wat hij opent (lang drukken), bewaard op het toestel.
- `src/scanner/`, `src/components/scanner/`, `src/api/scanner.ts` - de scanner aan
  de deur (`deur.tsx` kiest het event, `scan/[eventId].tsx` scant). Zie
  `docs/scanner.md`.
- `src/deviceCalendar.ts` - een evenement in de agenda van de telefoon zetten.
  Deze module leest niets; ze maakt één afspraak wanneer je erom vraagt. Dat is
  iets anders dan de ICS-feed op de site, die je op alles abonneert.
- `src/phoneAgenda.ts`, `src/components/planning/PhoneSheets.tsx` - de agenda's van je
  gsm in de planning (16 december 2026, feedback 31 en 32, "zoals in Quiver"): onder
  Planning › Instellingen van de planning › Je planning en je agenda (het blad met de export) › Agenda's van je gsm kies je per agenda (gegroepeerd per
  account) wat meedoet, en die afspraken staan dan wit met een bolletje in de kleur van hun
  agenda in de week, een hele dag bovenaan. Een tik toont ze, enkel om te lezen, met "Open in
  je agenda". **Alles blijft op het toestel**: niets gaat naar vtk.be, Burgieclan of je
  vrienden, en ze staan niet op Home of in de export. De toestemming wordt enkel in dat blad
  gevraagd. Wat al in de planning staat (de geabonneerde export, een VTK-evenement via "In
  agenda") komt er niet dubbel bij (`addPhoneEvents` in `grid.ts`). De tekst van de
  systeemvraag (`calendarPermission` in `app.json`) zegt sindsdien dat er gelezen wordt; dat
  veranderde de fingerprint van productie.
- `src/planning/courseColors.ts` - een eigen kleur per vak in je lessenrooster (21
  december 2026, intake #50, "zoals in Quivr"): in het blad van een les kies je de kleur van de
  soort (standaard) of een van de zestien kleuren van het palet Pastel, als zacht vlak
  (`LESSON_COLORS` in de tokens; gekozen uit tien paletten op
  https://claude.ai/artifact/4tCsFTEyPGUEHM8p5rWqPJ). Het toestel bewaart het nummer: zet een
  nieuwe kleur achteraan. Ze geldt voor elke les van dat vak in de week en voor
  het lijntje bij je lessen op Home. Enkel op het toestel: de site en Burgieclan kennen ze niet.
- `src/markdown.ts` - Markdown naar platte tekst, voor waar opmaak niet past (de
  notitie bij een agenda-afspraak).
- `src/savePhoto.ts` - een foto bewaren in de fotobibliotheek of delen via het
  systeemvenster. Haalt het origineel op en niet wat er op het scherm staat.
- `src/storage.ts` - voorkeuren en de leescache. **Geen schrijfwachtrij**:
  bestellen vraagt netwerk. De enige wachtrij is die van de scanner, in een eigen
  databank (`src/scanner/storage.ts`), zodat de leescache leegmaken nooit een scan
  meeneemt.

## Wat bewust op de site blijft

Geen achterstand maar een beslissing: je gegevens wijzigen, verbonden apps,
privacygegevens, formulieren, lesbezoeken en het contactformulier. Ook de
schermen van de admin zelf (zie regel 3), uploaden en stemmen op Burgieclan, en
tweedehands en printen op cudi (een tijdslot om af te halen kies je sinds
november 2026 wel in de app, `cudi-tijdsloten.tsx`). Dat zijn
formulieren met eigen validatie en soms juridische gevolgen, en die op twee
plaatsen hebben is twee keer kunnen mislopen.

Drie schrijfwegen lopen ook bewust langs de bestaande routes van de site in plaats
van langs `/api/app/v1`: **afrekenen** (`/api/tickets/checkout`, dat het
order-toegangscookie zet) en **in- en uitschrijven op een shift**
(`/api/shift/register`, dat overlap, de 24-uursgrens en de cudi-sync bewaakt). Een
wrapper zou daar niets doen dan doorgeven, of erger, de helft vergeten.

## Gekopieerd uit vtk-website-new

Deze bestanden zijn bewust een kopie en geen import; wijzigt het origineel, dan
wijzigt dit mee. De eerste rij wordt byte voor byte vergeleken wanneer beide
repo's naast elkaar staan: hier door `npm run contract:check`, op de site door
`apps/web/test/appApiContract.test.ts`. **Het origineel is de bron**: pas het
contract aan in vtk-website-new en haal het met `npm run contract:sync`.

| Hier | Origineel |
|---|---|
| `src/api/contract.ts` | `apps/web/lib/app-api/contract.ts` |
| de prefixen in `src/scanKind.ts` | `apps/web/lib/ticketing/crypto.ts` + `apps/web/lib/app-api/tokens.ts` |
| `LIGHT` in `src/theme/tokens.ts` | `apps/web/app/design/vtk-base.css` (`:root`) |
| `TICKET_COLORS` en de oordeelkleuren in `SCANNER` (`src/theme/tokens.ts`) | `apps/web/app/design/vtk-ticket-colors.css` + `vtk-tickets.css` (`.scanner-*`) |
| `src/scanner/types.ts` | `apps/web/components/ticketing/scanner/types.ts` |
| `src/scanner/offline.ts` | `apps/web/components/ticketing/scanner/offline.ts` (de beslislogica) |
| `src/scanner/cardHash.ts` | `apps/web/lib/ticketing/cardHash.ts` (**letterlijk**; faalt stil) |

## Expo SDK 58

Tot september 2026 bewust gelijk aan **vtk-scanner-app** en **vtk-floorplan-app**:
één toolchain voor de drie VTK-apps, en die is al door de EAS-bouwproblemen heen
(de `react-dom`-pin, het wegvallen van `@react-native-cookies/cookies`,
`platforms: ["ios","android"]` voor `eas update`). In november 2026 ging deze app
naar SDK 58, omdat Expo Go in de stores enkel nog SDK 58 opent, en kwam de
scanner hierin. Enkel vtk-floorplan-app staat nog los; trek die mee wanneer daar
iets aan gebeurt. Upgraden blijft een eigen taak, niet en passant.

**Die keuze is niet vrijblijvend.** Expo Go in de App Store draait enkel de
nieuwste SDK, en zonder Apple Developer-account is Expo Go de enige weg naar een
iPhone; blijven we achter, dan kan niemand de app op iOS nog openen. Zie
`docs/architecture.md` onder `runtimeVersion`.

Wat er bij de sprong van 54 naar 57 uit de weg moest, voor de volgende keer:

- `privacy`, `splash` en `android.edgeToEdgeEnabled` bestaan niet meer in
  `app.json`. De splash is nu een `expo-splash-screen`-plugin, edge-to-edge is
  verplicht en dus geen instelling meer.
- `expo-status-bar` heeft geen `backgroundColor` meer, om diezelfde reden. Wie
  onder de statusbalk wil kleuren, doet dat zelf met de insets uit
  `react-native-safe-area-context`; `SafeAreaView` uit `react-native` is op
  Android geen echte safe area.
- `StyleSheet.absoluteFillObject` is weg, `StyleSheet.absoluteFill` is nu zelf een
  gewoon object en vervangt het één op één.
- `expo-calendar` heeft een herziene API; de oude functies werken nog (met een
  waarschuwing) maar het type `Calendar` wordt niet meer geëxporteerd.
- `eas update` eist sinds SDK 55 `--environment`.
- `eslint-config-expo` zet de React Compiler-regels aan. Zie `eslint.config.js`
  voor welke aan staan en waarom `immutability` uit moet zolang we Reanimated
  gebruiken.

En bij de sprong van 57 naar 58 (React Native 0.88, React 19.3):

- **`expo-calendar` en `expo-media-library` gooien een fout bij de oude
  functies** wanneer je ze uit het hoofdpakket haalt (`getCalendarsAsync`,
  `saveToLibraryAsync`, ...): die staan nu onder `expo-calendar/legacy` en
  `expo-media-library/legacy`. De typecheck ziet het niet, want de stubs hebben
  dezelfde types; `import/namespace` in eslint wel. Een import uit het hoofdpakket
  geeft dus pas op het toestel een fout, op de knop "In agenda" of "Bewaren".
- `ListEmptyComponent` van een `FlatList` aanvaardt geen `null` meer; geef
  `undefined`.
- `npx expo install --fix` liep vast op een peer-conflict rond het optionele
  `@expo/ui`. De verwachte versies met de hand in `package.json` zetten en de
  lockfile opnieuw oplossen (`rm -rf node_modules package-lock.json && npm install`)
  werkte wel.
- `react-native-gesture-handler` ging naar 3 en `react-native-webview` naar 14; de
  app gebruikt de eerste niet rechtstreeks en de tweede enkel in `WebFlow`.
