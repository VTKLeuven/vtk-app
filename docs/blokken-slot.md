# Blokken: de andere apps op slot, de widgets en het vergrendelscherm

Sinds december 2026. Zolang de teller van samen blokken loopt, kunnen de andere
apps op slot: alles behalve wat je toelaat, zoals Deep Focus in Forest. Op het
startscherm en het vergrendelscherm van een iPhone staan je stad en je werf.

## Wat waar staat

| Stuk | Waar |
|---|---|
| Beslissen of een sessie meetelt, knippen, `closesAt` | `lib/app-api/study.ts` op de site |
| De brug naar native, wie het slot beheert | `src/focus.ts` |
| Uitleg, toestemming, toegelaten apps | `src/components/studies/FocusSheet.tsx` |
| Android: service, overlay, widget | `modules/vtk-focus/android` |
| iOS: teller delen, Screen Time | `modules/vtk-focus/ios` |
| Android: de teller als vaste melding | `StudyNotification.kt` |
| iOS: de teller op het vergrendelscherm (Live Activity) | `StudyActivity.swift` in de module en `StudyLiveActivity.swift` in `targets/StudyWidget` |
| Meldingen bij het einde van een ronde of gebouw, ook in Expo Go | `src/blokken/alarms.ts` |
| iOS: widget, en de twee extensies van het slot | `targets/` (via `@bacons/apple-targets`) |
| De beelden en de tijdlijn van de widgets | `src/blokken/widget.ts` |
| iOS: de beelden samenstellen in de app group | `WidgetArt.swift` in de module |
| iOS: de widgets zelf | `targets/StudyWidget/` (`Shared.swift`, `StudyWidget.swift`, `CityWidget.swift`) |

De module is optioneel geladen, zoals `vtk-wallet`: in Expo Go en in een oudere
build is er geen slot en geen widget, en werkt Blokken zoals ervoor.

## De vraag om toestemming (App Review)

Versie 1.7.1 werd op 9 december 2026 door Apple geweigerd op richtlijn 5.1.1(iv).
De uitleg vóór de vraag om Schermtijd had een knop "Toestaan" en ernaast "Zonder
slot beginnen", en daarmee kon je de vraag van Apple uitstellen. Apple wil:

- op de knop van de uitleg "Doorgaan" of "Volgende", nooit "Toestaan";
- na de uitleg **altijd** de vraag zelf, zonder knop om eromheen te gaan.

Daarom toont `FocusContent` zolang een toestemming ontbreekt en nog niet gevraagd
is enkel de uitleg en "Doorgaan". Pas na het antwoord, ook een weigering, komen
"Zonder slot beginnen" en "Naar Instellingen". Android volgt dezelfde weg (regel 4);
ook Google wil een uitleg vóór gebruikstoegang en tonen over andere apps. Zet er
geen knop bij die de vraag overslaat.

## Regels van het slot

- **Lukt het slot niet, dan zeg je waarom** (16 december 2026, feedback 34: een iPhone
  met Schermtijd aan, en toch "Het slot kon niet aan"). `lockApps` vraagt op iOS eerst
  de toestemming opnieuw (zonder venster wanneer ze er is) en probeert nog een keer. Lukt
  het dan nog niet, dan staat de code in de melding en gaat ze als gebeurtenis
  `slot:<code>` naar de gebruiksteller (`AppAction` op de site). `FocusLock.swift` geeft
  sinds die dag de naam van de fout van Schermtijd mee (`SCHEDULE:excessiveActivities`), en
  ruimt bij te veel plannen alles op en probeert opnieuw; een oudere build geeft enkel een
  nummer (`monitoringerror-0`).
- **Het gaat altijd vanzelf open**, op `session.closesAt`. Op Android stopt de
  service dan, op iOS maakt het systeem `FocusMonitor` wakker. Kan iOS dat niet
  inplannen, dan komt er geen slot.
- **Bij een pomodoro gaat het slot eraf in de pauze en vanzelf weer aan**, ook met
  de app dicht. De app geeft de rondes mee als `windows`; leeg is altijd op slot. Op
  Android kijkt de service naar de klok, op iOS is er een plan per ronde (niet per
  pauze: iOS weigert een plan korter dan een kwartier). Dat plan kan een halve
  minuut afwijken. In de pauze zegt `lockState` nog altijd `locked`.
- **Pauzeren, hervatten en stoppen werken ook zonder netwerk** (december 2026; tot dan
  enkel het slot bij stoppen, en de teller bleef staan): het slot gaat eraf of weer aan
  voor de server antwoordt, de teller en de widget volgen meteen, en de stap gaat in een
  wachtrij op het toestel (`src/blokken/offline.ts`). Zodra er weer netwerk is, vertrekt
  hij met het moment waarop hij gebeurde en het gebouw; de server legt dat moment tussen
  het laatste levensteken en nu, en laat een ander gebouw staan (`actionMoment` en
  `actionApplies` in `lib/app-api/study.ts`). Beginnen vraagt netwerk.
- **Pauze haalt het slot eraf** en telt volledig als pauze.
- **Valt het slot weg** (toestemming ingetrokken, service gestopt), dan knipt de
  server de sessie op dat moment; de rest loopt verder zonder slot.
- **Enkel het toestel dat het slot zette**, meldt er iets over. Dat toestel onthoudt het
  gebouw (`focus.owner`, `ownerKey` in `src/focus.ts`), niet de sessie: van vak wisselen
  knipt de sessie in twee met een nieuw id, en tot 16 december 2026 ging het slot daardoor
  stil open en bij hervatten niet terug aan (feedback 33).
- **Zegt de server "op slot" en staat het slot op dit toestel niet echt aan** (`isLockedHere` is
  onwaar: eigendom weg, systeem gooide het eraf of gezet op een ander toestel), dan toont
  de werf het open slot en "Op dit toestel staan je apps niet op slot", met een tik om het
  terug aan te zetten (feedback 36, 17 december 2026). Bij pauze gaat het slot meteen af,
  wordt het tijdens de pauze niet bij elk levensteken opnieuw gewist (op iOS kan asynchrone
  `clearAllSettings()` anders het nieuwe slot bij hervatten wegdrukken), en werkt de cache
  voor `keepAlive.ts` meteen bij zodat terugkeer uit een andere app geen oud `paused: false`
  als weggevallen slot meldt.
- **Valt het scherm van Schermtijd weg terwijl het slot er hoort** (intake #54, 21 december
  2026: na pauzeren en hervatten bleven de apps open op een iPhone), dan zet de app het
  terug zodra ze ernaar kijkt (`relockOnIos` in `src/focus.ts`), en telt dat als
  `slot:hersteld`. Enkel voor een slot dat deze run van de app zette. Sinds de build van
  1.7.4 doet `FocusLock.swift` dat zelf: ontgrendelen wist enkel `lockUntil` en het scherm
  (geen `stopMonitoring` en geen `clearAllSettings` meer, die allebei later nog in een ander
  proces nawerkten), `isLocked` zet een weggevallen scherm terug, en een minuut na elk slot
  wekt `blokken.controle` de extensie nog eens, ook met de app dicht.
- **Weigert Schermtijd het plan met `invalidDateComponents`** (21 december 2026, een lid kon
  zijn apps nooit op slot zetten), dan probeert `monitor` in `FocusLock.swift` andere vormen:
  de gregoriaanse kalender, enkel het uur, en als laatste enkel het uur tot 23:59. Welke
  lukte, telt als `slot:poging-N`; zie je daar vooral 3, dan ligt het aan middernacht.
- **Antwoord je "Nee, laat alles meetellen" op een verlopen sessie (`awaySince`)** (23
  december 2026), dan meldt `keepAway` eerst eerlijk dat het slot op `closesAt` open ging
  (zodat de server het stuk zonder slot apart knipt) en zet dit toestel het slot daarna
  meteen terug aan voor het vervolg, als het het slot zelf beheerde.

## De widgets op een iPhone

Twee widgets, sinds december 2026 (`targets/StudyWidget/`):

- **Je werf** (soort `StudyWidget`, zoals de eerste widget met enkel de teller, zodat
  wie die al had hem houdt): het gebouw waaraan je werkt met de kraan erachter, de
  klok en een balk die vanzelf voller loopt. Klein en middelgroot op het startscherm,
  en rond, rechthoekig en als regel op het vergrendelscherm. Zonder sessie het laatste
  gebouw van je week en je uren.
- **Mijn Leuven** (soort `CityWidget`): je stad van deze week, middelgroot en groot.
  Terwijl je blokt, staat je werf erin. Maandag om middernacht wordt het eiland leeg.

Een widget draait geen JavaScript en de app is meestal dicht. Daarom **tekent de app
alles vooraf** (`src/blokken/widget.ts`): de stad en de werf bij elke stap van het
gebouw, overdag en 's nachts, als PNG in de app group (`art/<set>/`, samengesteld door
`WidgetArt.swift`). Daarbij hoort een tijdlijn van fasen (`widget.state`): vanaf
wanneer welk beeld, welke klok, welke balk en welke tekst, al vertaald. De widget speelt
die af en kiest zelf dag of nacht (`Daylight` in `Shared.swift`, dezelfde formule als
`daylight.ts`). Zo groeit de werf op het startscherm ook met de app dicht, en gaan de
lichten aan bij zonsondergang.

- **De widget beslist niets.** Wat een fase is, rekent `clock.ts`; de widget kiest enkel
  de laatste fase die al begon. Komt er een regel bij, zet ze dan in `widget.ts`.
- **Tekenen gebeurt enkel als de beelden veranderen**: de naam van de set is een hash
  van wat erop staat. Bij elke start van de app wordt de set één keer opnieuw getekend,
  zodat een nieuwe tekening uit `maak.py` er meteen staat.
- **Houd de beelden klein.** WidgetKit tekent geen beeld dat veel groter is dan de
  widget, en een Live Activity start niet met een beeld groter dan haar plaats. De stad
  krijgt één pixel per blokje (hoogstens 700 000 pixels), de werf twee.
- De widgets en de module kijken bij een EAS Update of ze `drawArt` en `setWidget`
  hebben (`widgetBridge` in `src/focus.ts`); een oudere build houdt de oude widget.
- Op het vergrendelscherm en op een getint startscherm maakt iOS de tekening grijs of
  wit; dat is zo bedoeld (`accentedArt` in `Shared.swift`).

## De widget met je lessen

Sinds december 2026, voorstellen A, C en D uit
https://claude.ai/artifact/85uQSc2drRK41cZCuFX8Mr. Geen deel van samen blokken, maar
hij woont in dezelfde module en extensie, omdat die er al waren.

- **Je lessen** (soort `LessonsWidget`): je volgende drie lessen met het uur, het vak en
  het lokaal. Klein, middel en groot op het startscherm; op het vergrendelscherm een regel
  boven de klok ("Nog 3 lessen, vrij om 17:30"), een ring die vol loopt in het laatste uur
  voor je les, en je drie lessen als rechthoek.
- **Je dag** (soort `DayWidget`): je dag als strook met een rode lijn voor nu, middel en groot.
- Op Android allebei op het startscherm (`LessonsWidgetProvider.kt`, `DayWidgetProvider.kt`).
  Android heeft geen widgets op het vergrendelscherm, en telt de minuten tot je les niet af:
  dat vraagt elke minuut een alarm. Het uur staat er wel, en "Nu" bij wat bezig is.

Zoals de werf beslist de widget niets: `src/lessonsWidget.ts` zet een week aan fasen klaar
(middernacht, en het begin en einde van elke les), al vertaald, met `setLessons`. De widget
toont de laatste fase die al begon; enkel de minuten tot je les en de plek van de lijn rekent
hij uit de klok. De lessen zijn die van Home (`useUpcomingLessons`): wat de app ophaalt,
gaat meteen naar de widget. Verschuift een les in je rooster, dan ziet de widget dat pas als
je de app weer opent; na een week zonder openen is hij leeg.

`setLessons` bestaat pas vanaf de build van december 2026 (`lessonsWidgetBridge` in
`src/focus.ts`). Een oudere build en Expo Go slaan het over.

## Het vergrendelscherm

Op iOS een Live Activity, op Android een vaste melding; allebei ook zonder slot. Het
systeem laat de klok lopen. De Live Activity toont je werf in kleur en de balk uit de
fase van de widgets. De app kan niets bijwerken zolang ze dicht is: is de ronde of het
gebouw voorbij, dan staat er op een iPhone "Kijk in de app", en het beeld blijft de stap
van de laatste keer (de widget op het vergrendelscherm groeit wel mee). Een Live
Activity starten kan enkel met de app vooraan. `StudyActivityAttributes` staat in
twee bestanden en moet gelijk blijven.

**Wie de pauze van een pomodoro zelf neemt**, ziet hier hetzelfde als in Blokken: aftellen
tot je pauze, en daarna hoelang je al langer doorwerkt ("langer dan je werkblok"). Tot 22
december 2026 (intake #56) telde dit af tot het hele gebouw af was. `showTimer` in
`src/focus.ts` geeft daarvoor een ander `target` en andere labels mee, zonder iets native.
Met de app dicht kan een Live Activity niet zelf van aftellen naar optellen gaan: ze blijft
op 0:00 staan met "Tijd voor een pauze. Je tijd telt door." tot je de app opent. De widget
kan het wel, want die heeft een tijdlijn (`breakDueAt` in `widget.ts`), en Android telt
onder nul verder.

## De ranglijst

`STUDY_LOCK_REQUIRED_FROM` (omgevingsvariabele op de site, een ISO-moment) zet de
regel aan dat enkel tijd met slot telt. Leeg: alles telt. Wat voor dat moment
begon, blijft tellen. **Zet ze pas wanneer Apple goedkeurde en de build met het slot
in beide stores staat**; anders staat elke iPhone op nul.

Dit houdt eerlijke mensen eerlijk en is geen bewijs. De server gelooft de app op
haar woord, wie een tweede toestel heeft, kan daar op, en op iOS laat `.all` een
aantal systeemapps (Berichten, en volgens meldingen ook Safari) open. Websites
blokkeren we niet: je hebt Toledo nodig.

## Apple: Family Controls

**Goedgekeurd op 3 december 2026** voor `be.vtk.app`, `be.vtk.app.FocusMonitor` en
`be.vtk.app.FocusShield`: **Family Controls (Distribution)** staat op Assigned, met
App Store Connect erbij (Identifiers › het App ID › Capability Requests). Komt er
een extensie bij die Screen Time gebruikt, vraag het dan ook daarvoor aan.

1. `VTK_FAMILY_CONTROLS` staat op `"1"` in het profiel `production` van `eas.json`
   én in de EAS-omgeving `production`, zoals `APP_VARIANT`. Houd ze gelijk: anders
   verschilt de fingerprint en komt een update nergens aan.
2. Bouw iOS **interactief**, zodat EAS de profielen van de extensies kan maken.
3. Test op een echte iPhone via TestFlight: toegelaten apps blijven open, het slot
   gaat eraf bij pauze, stop en met de app dicht op `closesAt`.

Zonder de vlag zit er geen Screen Time-code in de build. De widget
(`be.vtk.app.StudyWidget`) en de app group `group.be.vtk.app` zitten er altijd in:
ook de eerstvolgende gewone iOS-build moet dus één keer interactief.

## Google Play

De build vraagt gebruikstoegang (`PACKAGE_USAGE_STATS`), tonen over andere apps
(`SYSTEM_ALERT_WINDOW`) en een foreground service van het type `specialUse`. Reken
in de Play Console op een verklaring bij **App content** voor die service, met een
filmpje van het slot. Werk Data safety bij: welke apps je hebt of gebruikt,
verlaat het toestel niet. Er is bewust geen AccessibilityService en geen
`QUERY_ALL_PACKAGES`; voeg ze niet toe.
