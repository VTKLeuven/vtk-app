# De VTK-app: de site als native app voor iOS en Android

## Context

Er moet een tweede Expo-app komen naast `vtk-scanner-app`, maar dan de grote:
**de volledige site als app**, met dezelfde inhoud en hetzelfde ontwerp, alleen
met de vorm van een app (tabbalk onderaan, schermen in plaats van pagina's).
De admin blijft op het web.

Dat is een ander soort werk dan de scanner. De scanner had één taak en praatte met
vijf endpoints die al bestonden. Hier zit vrijwel alle inhoud van de site vast in
server-components en server-actions: `HomeEditorial` doet negen queries in één
React-component, `placeOrderAction` heeft de hele besteltransactie in de action
zelf staan. Een native app kan daar niets mee. **Het echte werk van dit plan zit
dus niet in de app maar in de site: de inhoud en de logica losmaken van de
HTML-rendering, in een JSON-API die de app én de bestaande pagina's bedienen.**

Dat is meteen de reden om het te doen: elke keer dat een stuk logica uit een
action naar `lib/` verhuist, wordt het testbaar en herbruikbaar. De app is de
aanleiding, niet de enige begunstigde.

Keuzes die vastliggen na overleg: **gefaseerd, maar alles uiteindelijk native**
(geen WebView-schermen als eindtoestand); **de scanner-app blijft apart**;
**push wordt nu voorbereid en later verstuurd**; en de app is **publiek bruikbaar
zonder inloggen**, met een login op het moment dat een scherm er een nodig heeft.

---

## Deel A. De architectuur

### A1. Eén versie-API: `/api/app/v1/*`

Alles wat de app nodig heeft, komt uit één nieuwe boom in `apps/web/app/api/app/v1/`.
Bewust apart van de bestaande routes:

- De bestaande routes zijn per stuk gegroeid voor één beller (`/api/shift` voor
  de urenloop-app, `/api/tickets/...` voor de scanner). Ze mogen blijven zoals ze
  zijn; de app-API is een eigen contract met een eigen versie in het pad, zodat
  een oudere geïnstalleerde app niet breekt wanneer we iets hernoemen.
- **De app krijgt nooit een rauwe Prisma-rij.** Elke route geeft een expliciete
  vorm terug, met de teksten al gekozen (`?locale=nl|en`, via `pick()` uit
  `@vtk/i18n`) en met **absolute** media-URL's (`publicUrl()` uit `lib/storage.ts`
  geeft een pad; de app kan daar niets mee, dus de API zet er de basis-URL voor).
- Sessie werkt zoals bij de scanner: het gedeelde better-auth cookie. `requireSession`
  / `getCurrentSession` uit `lib/session.ts`, fouten via `authErrorResponse`.
  Publieke routes gebruiken `getCurrentSession()` en passen hun antwoord aan
  (doelgroepfilter, POC's, "jouw bestelling").
- `withCors` / `corsPreflight` uit `lib/cors.ts` erop, zodat een toekomstige
  webversie van hetzelfde scherm ook werkt.
- `export const runtime = "nodejs"` overal, zoals de rest.

### A2. Het contract staat in één bestand, en dat bestand wordt gekopieerd

`apps/web/lib/app-api/contract.ts` — **pure types en zod-schema's, nul
server-imports**, in de lijn van `lib/theokot.ts` en `lib/shift.ts`. Elke route
importeert zijn responsetype daaruit; de app kopieert dit ene bestand naar
`src/api/contract.ts` en zet het in de "Gekopieerd uit"-tabel van zijn `AGENTS.md`,
precies zoals `src/scanner/types.ts` dat vandaag doet.

Eén bestand, één kopie. Geen gedeeld npm-pakket: de app is een eigen repo en een
workspace-afhankelijkheid over twee repo's heen is een bouwprobleem dat we hier
niet nodig hebben. **Geen Prisma-types in dit bestand** (regel uit AGENTS.md).

### A3. Logica uit de actions, naar `lib/`

Het terugkerende patroon van het hele plan, met Theokot als het scherpste geval:

```
vandaag:  placeOrderAction (app/actions/theokot.ts, 60 regels transactie inline)
straks:   lib/theokot/orders.ts  ->  placeOrder(userId, sessionId, lines)
          app/actions/theokot.ts  ->  dunne action die placeOrder roept
          app/api/app/v1/theokot/order/route.ts  ->  dunne route die placeOrder roept
```

De regel: **de action behoudt wat action-eigen is** (`requireSession`,
`revalidatePath`, `SaveState`), de rest verhuist. Zo blijft de site precies doen
wat ze deed, wordt de logica testbaar zonder Next, en is de app per definitie niet
soepeler dan de website. Dat laatste is belangrijk bij Theokot: bans, vensters en
voorraad mogen niet twee implementaties krijgen.

### A4. De app: `mobile/`, een nieuwe repo

Zelfde opzet als `vtk-scanner-app` (dat is de huisstijl voor Expo hier):

| | |
|---|---|
| naam / slug | `VTK` / `vtk-app`, owner `vtk-it` |
| scheme | `vtk` |
| bundle / package | `be.vtk.app` |
| SDK | Expo 54, React Native 0.81.5, expo-router 6, TypeScript strict |
| `userInterfaceStyle` | `light` (de site is bewust light-mode; de scanner is de uitzondering) |
| `runtimeVersion` | `exposdk:54.0.0` |
| distributie | EAS internal distribution + `eas update`, drie kanalen zoals de scanner |
| taal | Nederlands in de UI, Engelse vakterminologie waar dat natuurlijker is, geen em-dashes, geen emoji, iconen uit `lucide-react-native` |

Afhankelijkheden bovenop de scanner-set: `expo-web-browser` (Mollie-checkout en
externe links), `expo-notifications` (fase 0 registreert enkel), `expo-image`
(lijsten met veel foto's), `react-native-markdown-display` (CMS-pagina's),
`@expo-google-fonts/instrument-serif` naast de Inter die er al is. Verder geldt
de scannerregel: **geen dependency die de SDK al dekt.**

### A5. Inloggen, onboarding en betalen

- **Inloggen** is de weblogin in een WebView, exact het patroon van
  `src/auth/session.ts` in de scanner: er wordt geen token bewaard, `fetch` deelt
  de cookie-opslag met de WebView, en KU Leuven-SSO werkt daardoor vanzelf.
- **De onboarding-gate is nieuw werk.** `proxy.ts` stuurt een niet-afgewerkt
  profiel naar `/onboarding` en een lid dat zijn studie nog niet bevestigde naar
  `/studie-bevestigen`, maar die gate staat op pagina's en niet op `/api`. De app
  moet dus zelf kijken naar `session.user.onboarded` en `studyConfirmedYear` en
  die twee schermen in de WebView tonen; anders zit een nieuw lid in een app die
  overal "niet toegelaten" zegt zonder te vertellen waarom.
- **Betalen** blijft Mollie en blijft de browser. `/api/tickets/checkout` geeft nu
  al een `checkoutUrl` terug: de app opent die met `expo-web-browser` en polst
  daarna `/api/tickets/orders/[orderId]/status`. Geen in-app-aankopen, want dit
  zijn fysieke goederen en evenementen; dat valt buiten de Apple-commissie.

### A6. Push voorbereiden

In fase 0, zodat er later geen nieuwe build voor iedereen nodig is:

- Nieuw model `AppPushDevice` (userId, expoPushToken uniek, platform, appVersion,
  lastSeenAt) plus migratie.
- `POST /api/app/v1/push/register` en `/push/unregister`.
- De app vraagt toestemming pas op het moment dat het ergens over gaat (na de
  eerste bestelling of het eerste ticket), niet bij de eerste start.
- Versturen komt in fase 4.

### A7. Wat de app níét doet

Expliciet, zodat het niet later alsnog binnensluipt:

- **geen admin** (dat was de opdracht), en dus ook geen `/admin`-achtige schermen
  voor wie toevallig rechten heeft;
- **geen scanner** (die app blijft apart; hoogstens een knop die `vtk-scanner://`
  opent voor wie mag scannen);
  > **Bijgesteld in fase 6.** De app scant nu wél, en dat is een bewuste
  > afwijking. Niet omdat de scanner-app tekortschoot, maar omdat de vraag een
  > andere was: een shifter die één avond komt bijspringen, gaat geen tweede app
  > installeren. `vtk-scanner-app` blijft wat ze is (offline manifest,
  > schrijfwachtrij, donker scherm, aan een deur in een kelder); wat hier
  > bijkwam is de lichte versie voor één avond met het netwerk dat er is.
  >
  > **Bijgesteld in november 2026.** Die lichte versie is vervangen door de
  > volledige scanner, en vtk-scanner-app is opgegaan in deze app. Eén app is
  > makkelijker uit te leggen aan wie komt helpen, en de scanknop staat er enkel
  > voor wie iets te scannen heeft. Zie `docs/scanner.md`.
- **geen offline-wachtrij.** De scanner heeft SQLite en een flush-lus omdat een
  deur in een kelder staat. Hier volstaat een leescache op schijf: laatst
  opgehaalde inhoud tonen met een "niet vernieuwd"-melding. Iets bestellen of
  kopen vraagt netwerk.

---

## Deel B. Het ontwerp

De opdracht is "hetzelfde ontwerp als de site, maar het moet aanvoelen als een
app". Concreet:

**Wat één op één overkomt.** `src/theme/tokens.ts` is een letterlijke port van de
`:root`-tokens in `apps/web/app/design/vtk-base.css` (`--paper #EFF2F8`,
`--paper-2 #E6ECF5`, `--surface #FFFFFF`, `--ink #0A0F1F`, `--navy #0E1A36`,
`--yellow #FFD23F`, `--muted #5C667F`, `--body #34405E`, `--on-dark-muted #B7C0DC`,
`--line`). Dat bestand komt in de "Gekopieerd uit"-tabel. Verder: Inter voor alles,
Instrument Serif enkel als spaarzaam cursief accent, kaarten wit met een dunne
navy-getinte rand en 16-22px hoeken, geel enkel als accent, geen gradiënten en
geen decoratie.

**Wat een app-vorm krijgt.**

- **Tabbalk onderaan**, vijf tabs: **Home**, **Kalender**, **Bestellen**,
  **Info**, **Profiel**. Papieren grond, dunne `--line` bovenrand, actief item in
  navy met het gele accent. Vijf en niet vier: Theokot verdient een eigen tab
  (het is de reden dat de meeste studenten de app openen), en zonder een eigen
  Info-tab moet de hele CMS-boom ergens anders in geduwd worden.
- **De donkere paginakop wordt de schermkop.** `.vtk-page-head` uit `vtk-base.css`
  (full-bleed navy, eigen uitsnede van `technisch-pattern.svg`, gele onderlijn,
  lichte titel, `--on-dark-muted` ondertitel) wordt `<PageHead>` in de app en
  opent elk scherm buiten Home. Dat is precies de bestaande regel "er is één
  soort pagina-opener".
- **De bandenritmiek wordt een verticale stapel.** De afwisseling navy /
  lichtblauw / papier van de homepage blijft, want ze is de reden dat de pagina
  ritme heeft; op een telefoonbreedte is elke band gewoon een sectie op volle
  breedte.
- **Lijsten worden lijsten, geen kaartroosters.** De categoriepagina's zijn op de
  site al brede rijen met een vierkante foto links; dat vertaalt rechtstreeks
  naar een `FlatList`.

Elk scherm wordt op smalle en op tablethoogte nagekeken, en essentiële
informatie mag wrappen maar niet achter truncatie verdwijnen (bestaande regel uit
CLAUDE.md, en de plek waar Logistiek eerder de mist inging).

---

## Deel C. De fases

Elke fase eindigt op iets dat het bestuur kan installeren en gebruiken:
`npm run verify` groen in de website-repo, `type-check` + `lint` groen in de
app-repo, en een `eas update --branch preview`.

### Fase 0 — Fundering (site + app, nog geen inhoud)

Site:
- `lib/app-api/contract.ts`, `lib/app-api/respond.ts` (json-helpers, foutcodes,
  locale- en paginatie-parsing), `lib/app-api/media.ts` (absolute media-URL).
- `GET /api/app/v1/bootstrap` — de enige route die de app bij elke start doet:
  wie ben ik (inclusief `onboarded` en `studyConfirmedYear`), de headertabs uit
  `getVisibleHeaderTabsForNav()`, de actieve aankondiging, en een
  `minimumAppVersion` zodat een te oude app zichzelf kan laten bijwerken.
- `AppPushDevice` + migratie + de twee registratieroutes.
- `docs/app-api.md`: het contract, de versieregel, en waarom de app geen
  Prisma-vormen ziet.

App:
- Nieuwe repo, `AGENTS.md` + `README.md` + `docs/architecture.md` in de stijl van
  de scanner, EAS-project onder `vtk-it`, drie kanalen.
- `src/api/client.ts` (port van de scanner, inclusief `ApiError` / `NetworkError`
  en de instelbare basis-URL voor het testen tegen een cloudflared-tunnel),
  `src/api/contract.ts` (kopie), `src/auth/session.ts` (WebView-login +
  onboarding-gate).
- `app/(tabs)/_layout.tsx` met de vijf tabs, `PageHead`, `Card`, `Button`,
  `Empty`, `ErrorState`, `Skeleton`, de leescache en `src/theme/tokens.ts`.

### Fase 1 — Home, Kalender, Bestellen

De eerste echt bruikbare release.

- `GET /api/app/v1/home` — de payload van `HomeEditorial`, opgebouwd uit de
  helpers die er al zijn: `readOpeningHoursSetting` / `entriesForService` /
  `openingHoursNote`, `getCursusdienstHours`, `readBarStatus` +
  `openingWindowPhase`, `getMediaContent` (aftermovies), de partners, en de komende events met dezelfde
  doelgroepfilter (`viewerAudiences` + `audienceFilter`) zodat de app geen
  eerstejaarsevent toont aan wie het op de site niet ziet. Jouw POC's enkel voor
  een ingelogd lid met studierichtingen.
- `GET /api/app/v1/kalender` (filters op categorie, doelgroep en periode) en
  `/kalender/[id]`, bovenop `loadCalendarCategory` / `loadCalendarEvent` uit
  `lib/pageQueries.ts`. Plus de abonneerlink uit `lib/calendar/feedToken.ts`.
- **Theokot**, het zwaarste stuk van de fase omdat hier de refactor van A3 gebeurt:
  `lib/theokot/orders.ts` met `listOrderableSessions`, `placeOrder`, `cancelOrder`
  en `myOrders`, hergebruikt door `placeOrderAction` / `cancelOrderAction` en door
  `GET/POST/DELETE /api/app/v1/theokot/...`. De regels blijven waar ze staan
  (`canOrderNow`, `canCancel`, `validateOrderLines`, `getTheokotConfig`,
  `activeBanFor`); enkel de transactie verhuist. Unit tests op de nieuwe
  `lib/theokot/orders.ts` horen bij deze fase, want dit is de eerste plek waar de
  site en de app dezelfde schrijfweg delen.

### Fase 2 — Tickets en Profiel

- `GET /api/app/v1/tickets/events`, `/tickets/events/[slug]`,
  `POST /api/app/v1/tickets/checkout` (dunne laag over `createTicketCheckout`),
  `GET /api/app/v1/tickets/mine`.
- Het ticket zelf: de QR native tonen met `react-native-qrcode-svg` (zit al in de
  scanner-set), plus de bestaande PDF- en wallet-routes achter een knop.
- Profieltab: gegevens, studie, mijn bestellingen, mijn tickets, mijn shiften,
  verbonden apps, taal wisselen, uitloggen. Wat een formulier met validatie is
  (profiel bewerken, privacy-export) mag hier naar de WebView totdat fase 4 het
  native maakt; dat wordt expliciet zo genoteerd en niet stilzwijgend gelaten.

### Fase 3 — Info: de inhoud van de site

- `GET /api/app/v1/tabs/[slug]` (categoriepagina) en `/pages/[slug]`, bovenop
  `loadHeaderTabWithPages` en `loadPageBySlug`. De pagina komt als **Markdown**
  binnen, met de kop-index uit `lib/pageOutline.ts` en de downloads erbij; de app
  rendert dat met `react-native-markdown-display` en een stylesheet die
  `prose-vtk` nadoet. Rauwe HTML blijft uit, net als op de site.
- Zoeken (`lib/search-server.ts`), praesidium, werkgroepen, POC's, bureau.
- Media: albums en foto's uit `lib/immich-gallery.ts`, de aftermovies en de
  magazines. Hier is `expo-image` met een lage-resolutie placeholder het verschil
  tussen een galerij en een wachtscherm.

### Fase 4 — De rest, en push

Shiften (`lib/shift/*`, de endpoints bestaan al grotendeels), piano
(`lib/piano-server.ts`), formulieren met uploads (`lib/forms/*`), lesbezoeken,
grocomeet, contact, de juridische pagina's. Daarna de resterende WebView-schermen
uit fase 2 native maken, en de verzendkant van push: een beheerscherm en de
automatische berichten (broodje ligt klaar, shift begint, tickets openen).

---

## Deel D. Bestanden

**Nieuw in `vtk-website-new`**

```
apps/web/lib/app-api/{contract.ts,respond.ts,media.ts}
apps/web/app/api/app/v1/**            (per fase)
apps/web/lib/theokot/orders.ts        (fase 1, uit app/actions/theokot.ts)
packages/db/prisma/schema.prisma      + model AppPushDevice
packages/db/prisma/migrations/<datum>_app_push_device/migration.sql
apps/web/test/appApi/*.test.ts        (contract + theokot/orders)
docs/app-api.md
```

**Gewijzigd**: `app/actions/theokot.ts` en later `tickets.ts` / de shift-actions
worden dunner; verder niets aan de bestaande pagina's, want die blijven dezelfde
`lib/`-functies gebruiken.

**Nieuwe repo `mobile/`** met de structuur uit A4/A5, `app/(tabs)/` per tab en
`src/{api,auth,theme,components,features}/`.

---

## Deel E. Verificatie

Per fase, niet één keer op het einde:

1. `npm run verify` in `vtk-website-new` (lockfile, typegen + tsc, eslint, de
   vitest-suites van `@vtk/web` en `@vtk/logistiek`). Verandert er een
   dependency, dan de lockfile **regenereren**, niet incrementeel bijwerken.
2. `npm run type-check` en `npm run lint` in `mobile/`.
3. **Een contracttest**: een vitest die `apps/web/lib/app-api/contract.ts` en de
   kopie in de app-repo byte-voor-byte vergelijkt wanneer die repo naast deze
   staat, en anders overslaat. Dat is de enige goedkope bescherming tegen de
   drift die een gekopieerd bestand nu eenmaal heeft.
4. **Met de hand op een toestel**, tegen een cloudflared-tunnel naar de lokale
   site (HTTPS is nodig voor de weblogin), met drie accounts: uitgelogd, een lid
   dat nog moet onboarden, en een gewoon lid. Per fase het bijhorende scherm:
   fase 1 een broodje bestellen en weer annuleren en controleren dat de website
   dezelfde bestelling toont; fase 2 een ticket kopen tot in Mollie's testmodus
   en het daarna in de app zien; fase 3 een CMS-pagina met koppen, een download
   en een foto.
5. `eas update --branch preview` als afsluiting van elke fase. Let op de bekende
   valstrik: een OTA-update wordt op de ene start gedownload en op de volgende
   pas toegepast, dus de app moet twee keer dicht en open voor je oordeelt.

---

## Wat ik hierbij wil zeggen

Dit is groot. Ter grootte-orde: fase 0 en 1 samen zijn ongeveer het werk dat de
volledige scanner-app gekost heeft, en fase 3 is er in aantal schermen nog eens
zoveel. Het is goed te doen, maar niet in één zitting, en de fasering hierboven
is er niet om het plan netjes te laten ogen: ze bestaat zodat er na fase 1 iets
in handen ligt dat mensen echt gebruiken, en zodat wat daarna komt gestuurd wordt
door wat zij zeggen.

Twee dingen die vooraf beslist moeten worden en die geld of een account vragen:
een **Apple Developer-account** voor de iOS-builds (de scanner heeft er vandaag
nog geen), en de keuze of deze app ooit **in de stores** komt of via interne
distributie blijft gaan. Dat tweede verandert niets aan de code, maar wel aan de
doorlooptijd: storebeoordeling, privacylabels en een privacyverklaring die naar
de app verwijst.

---

## Voortgang

Een regel per commit: wat er af is, en waar het staat. Commits die enkel
vtk-website-new raken, dragen de prefix `web:`. Dit is bewust een logboek in het
plan zelf en niet in de git-historiek: zo zie je aan één bestand hoever het staat.

### Fase 0 - Fundering

Site:

- [x] `lib/app-api/contract.ts`, `respond.ts`, `media.ts`, `version.ts`
- [x] `GET /api/app/v1/bootstrap`
- [x] `AppPushDevice` + migratie + `/push/register` en `/push/unregister`
- [x] `docs/app-api.md`
- [x] contract- en versietests (`apps/web/test/appApiContract.test.ts`)

App:

- [x] repo, `AGENTS.md`, `README.md`, `docs/architecture.md`, `docs/plan.md`
- [x] `src/api/client.ts`, `src/api/contract.ts` (kopie), `src/api/bootstrap.ts`
- [x] `src/auth/session.ts` met de twee poorten uit `proxy.ts`
- [x] `src/theme/tokens.ts`, `PageHead`, `Card`, `Button`, `Empty`, `ErrorState`,
      `Loading`, `StaleNotice`, `WebFlow`, `ComingSoon`
- [x] `src/storage.ts` (voorkeuren + leescache), `src/state/app.tsx`
- [x] de vijf tabs, `app/inloggen.tsx`, `app/poort.tsx`, `app/instellingen.tsx`
- [x] EAS-project onder `vtk-it` (`2858ac35-...`), kanaal `preview` aangemaakt
- [x] eerste Android-build (APK) klaar
- [x] eerste `eas update` op kanaal `preview`
- [ ] met de hand getest op een toestel tegen een cloudflared-tunnel
- [ ] pushroutes end-to-end nagekeken (zie noot hieronder)

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-23 | `web: App-API v1: contract, bootstrap en pushregistratie` | De serverkant van fase 0: het contract, de bootstrap-route, `AppPushDevice` met migratie, de twee pushroutes en `docs/app-api.md`. `npm run verify` groen (936 tests). |
| 2026-08-23 | `De schil: tabs, contract, weblogin en de twee poorten` | De app-repo staat er: Expo SDK 54, vijf tabs, de tokens van de site, de HTTP-laag met de gedeelde cookie, de weblogin en de onboarding-poorten, en de leescache. Info en Profiel tonen echte gegevens uit `bootstrap`; Kalender en Bestellen zijn nog `ComingSoon`. |
| 2026-08-24 | `web: Zod uit het gekopieerde contract, naar schemas.ts ernaast` | Het contract dat naar deze repo gekopieerd wordt, heeft geen dependencies meer. |
| 2026-08-24 | `EAS-project en de eerste Android-build` | Project `@vtk-it/vtk-app` aangemaakt, kanaal `preview`, keystore door Expo beheerd, eerste preview-build gestart. |
| 2026-08-24 | (geen commit) | Build klaar als APK, en `eas update --branch preview` gepubliceerd. Fase 0 staat op een toestel te wachten. |

**Nog open uit fase 0.** De twee pushroutes zijn niet end-to-end nagekeken tegen
een draaiende server: de dev-server die hier stond, was gestart voordat de
Prisma-client met `AppPushDevice` erin gegenereerd was, en gaf daarom 500. Het
model, de migratie en dezelfde upsert zijn wel rechtstreeks tegen de database
uitgevoerd en werkten. Na een herstart van de dev-server hoort dit gewoon te
lukken; kijk het na voor je erop bouwt.

### Fase 1 - Home, Kalender, Bestellen

- [x] `GET /api/app/v1/home`
- [x] `GET /api/app/v1/kalender` en `/kalender/[id]`
- [x] `lib/theokot-orders.ts` uit `app/actions/theokot.ts`, met unit tests
- [x] `POST/DELETE /api/app/v1/theokot/order` en `GET /api/app/v1/theokot`
- [x] de drie schermen native, `ComingSoon` verwijderd
- [ ] met de hand getest op een toestel

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-24 | `web: App-API: home, kalender en Theokot` | Bestellen en annuleren verhuisd naar `lib/theokot-orders.ts`; de Theokot-pagina op de site leest via dezelfde functie. Drie endpoints erbij, 20 nieuwe tests (956 in totaal). |
| 2026-08-24 | `Home, Kalender en Bestellen` | De drie schermen native, met `useResource` (cache + "niet vernieuwd"), `EventRow`, `Stepper` en de datum- en geldformattering in `Europe/Brussels`. |

### Fase 2 - Tickets en Profiel

- [x] `GET /api/app/v1/tickets` en `/tickets/[slug]`
- [x] `GET /api/app/v1/mijn/tickets` en `/mijn/profiel`
- [x] tickets: lijst, verkoopscherm met vragen, betalen via Mollie in de browser
- [x] mijn tickets met een native getekende QR
- [x] profiel: gegevens, shiften, doorstappen naar tickets en broodjes
- [ ] met de hand getest op een toestel, inclusief een echte Mollie-testbetaling

**Bewust op de site gebleven:** je gegevens wijzigen, verbonden apps en de
privacygegevens. Dat zijn formulieren met eigen validatie en juridische gevolgen;
die twee keer bouwen is twee keer kunnen mislopen. Afrekenen heeft ook geen eigen
app-route: de app post naar het bestaande `/api/tickets/checkout`, want een
wrapper zou daar niets doen dan doorgeven.

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-24 | `web: App-API: tickets, mijn tickets en profiel` | Vier endpoints bovenop de bestaande `queries.ts` van de webshop. Mijn tickets geeft het `credential`, niet een afbeelding. |
| 2026-08-24 | `Tickets kopen, mijn tickets en het profiel` | Het verkoopscherm met alle vijf de vraagtypes, betalen in de browser met een statuscontrole achteraf, en de QR native getekend zodat hij ook zonder netwerk werkt. |

### Fase 3 - Info: de inhoud van de site

- [x] `GET /api/app/v1/categorie/[slug]` en `/paginas/[slug]`, altijd Markdown
- [x] `GET /api/app/v1/zoeken`, `/media`, `/media/[slug]`, `/praesidium`
- [x] `Prose`: Markdown in de typografie van de site
- [x] categorie-, pagina-, zoek-, media-, album- en praesidiumschermen
- [x] werkgroepen en POC's als eigen scherm (in fase 4 gebouwd)
- [ ] met de hand getest op een toestel

**Bureau hoort hier niet.** Dat stond in dit plan tussen praesidium, werkgroepen
en POC's, maar het is geen ledenlijst: het is een bestelformulier voor één VTK
Bureau, dat je enkel bereikt via een link die Onderwijs deelt, bewust niet in de
navigatie en niet geïndexeerd. Het hoort bij grocomeet, en dat blijft op de site.

**Twee dingen die afwijken van het plan.** De kop-index van een contentpagina
wordt door de API meegestuurd maar door de app niet getoond: die rail is op de
site een register in de marge, en op een telefoon is er geen marge. Ze zou een
tweede lijst boven de tekst worden waar je doorheen moet scrollen. En de
Markdown-renderer tekent afbeeldingen met `expo-image` in plaats van met de
`react-native-fit-image` die `react-native-markdown-display` standaard gebruikt;
dat pakket is uit 2018 en leunt op `Image.propTypes`, dat React Native niet meer
heeft.

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-24 | `web: App-API: pagina's, categorieen, zoeken, media en praesidium` | Zes endpoints. `lib/app-api/pageContent.ts` zet oud tiptap-JSON om naar Markdown met dezelfde terugvalregels als `PageView`, met zeven tests erop. |
| 2026-08-24 | `De inhoud van de site: pagina's, zoeken, media en praesidium` | Zes schermen, plus `Prose` voor Markdown. Aankondigingen, evenementbeschrijvingen en ticketbeschrijvingen worden nu ook echt gerenderd in plaats van als platte tekst. |

### Fase 4 - De rest, en push

- [x] `GET /api/app/v1/shiften`; in- en uitschrijven via `/api/shift/register`
- [x] `GET /api/app/v1/werkgroepen` en `/pocs`
- [x] shiften-, werkgroepen- en POC-scherm
- [x] `lib/app-api/push.ts`: versturen over Expo, met opruimen van dode tokens
- [x] `src/push.ts` in de app: toestemming via Profiel, tik opent het juiste scherm
- [x] automatische berichten: broodje klaar, en de shift-herinnering bij de mail
- [x] beheerscherm om met de hand een bericht te sturen (recht `app.push`)
- [x] piano reserveren
- [ ] met de hand getest op een toestel

**Bewust niet gebouwd.** Formulieren, lesbezoeken, grocomeet, het
contactformulier en de accountformulieren blijven op de site. Dat zijn
formulieren met eigen validatie en soms juridische gevolgen; ze in de app
nabouwen betekent dezelfde regels op twee plaatsen. De app linkt ernaar.

**Push verstuurt nu wel.** Wanneer een bericht gerechtvaardigd is, staat als
kringkeuze in `docs/design-decisions.md` van vtk-website-new, sectie "Wanneer de
app een pushbericht stuurt". De korte versie: enkel wanneer je iets moet dóén en
het anders misloopt. Tickets die in verkoop gaan, halen die drempel bewust niet.

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-24 | `web: App-API: shiften, werkgroepen, POC's en pushberichten versturen` | Drie leesendpoints plus de verzendlaag voor push, met zeven tests (970 in totaal). |
| 2026-08-24 | `Shiften, werkgroepen, POC's en pushberichten` | Drie schermen erbij, de pushschakelaar in Profiel, en een tik op een bericht opent het juiste scherm. |

### Fase 5 - Push die verstuurt, en piano

- [x] `lib/app-api/notifications.ts`: broodje klaar + shift-herinnering, met claim
- [x] `POST /api/app/v1/push/maintenance` voor de worker
- [x] recht `app.push` + Admin -> Pushberichten
- [x] `lib/piano-reservations.ts` uit de action; `/api/app/v1/piano` en `/reservatie`
- [x] pianoscherm in de app
- [x] `app-push-worker` in `infra/docker-compose.yml`, plus de twee
      omgevingsvariabelen in `.env.example`
- [x] elk endpoint met de hand nagekeken tegen een draaiende server, inclusief de
      schrijfwegen van Theokot en piano (zie `docs/app-toevoegingen.md`, deel 8)
- [ ] de app zelf op een toestel getest

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-24 | `web: Pushberichten die vanzelf vertrekken, en piano in de app-API` | Broodje-klaar en de shift-herinnering, het beheerscherm, en piano-reservaties uit de action naar `lib/`. Vijf tests op de claim-volgorde (975 in totaal). |
| 2026-08-24 | `Piano` | Het pianoscherm: een dag is een rij tijdsloten, geel voor wat van jou is, met de naam erbij van wie een uur heeft. |

### Fase 6 - De app wordt een app

De aanleiding: de app was inhoudelijk compleet maar voelde als de site in een
tabbalk. De aftermovies, career en de partners stonden vooraan, en wat
je met een telefoon in je hand doet stond eronder. Deze fase draait dat om.

**De onderbalk werd Home · Kalender · Tickets · Broodjes · Meer.** Elk van die
vier eerste is een van de redenen waarom er een app is; Meer draagt de CMS-boom,
de mensen, de piano, de foto's en je profiel. Profiel was een tab en is nu één rij
bovenaan Meer: je opent het een paar keer per jaar, niet per dag. Tickets en
Broodjes hebben elk twee segmenten (Kopen/Mijne, Bestellen/Afhalen), want wat je
aan een balie toont hoort twee tikken ver te zijn.

**Home werd "vandaag".** Een compacte donkere kop met de datum, dan de drie
diensten met open of dicht en tot hoe laat, dan wat er op jou wacht, dan vier
snelkoppelingen en wat er deze week te doen is. Aftermovies, career en partners
zijn eruit; wie de site wil lezen, vindt alles onder Meer. `/api/app/v1/home`
blijft wel bestaan voor toestellen die nog op de vorige versie zitten.

Site:

- [x] `GET /api/app/v1/vandaag`, met `lib/app-api/serviceStatus.ts` (Brusselse
      klok, en een dag zonder sluitingsuur zoals de fakbar)
- [x] `CalendarEventInterest` en `CalendarCategoryFollow` + de ster- en
      volg-endpoints
- [x] `AppNotificationPreference` + `GET`/`PATCH /api/app/v1/mijn/meldingen`
- [x] `ShiftRewardRedemption` + recht `shift.rewardRedeem` + `/mijn/bonnetjes`,
      `/bonnetjes/pas` en `/bonnetjes/inwisselen`
- [x] `lib/app-api/tokens.ts`: de pas van een student en de code aan de fakbar
- [x] `/scan/events` en `/scan/uitnodiging`; scannen zelf blijft op de bestaande
      route van de webscanner
- [x] `POST /api/app/v1/fakbar/checkin` + de QR in /admin/fakscanner
- [x] `lib/theokot-pickup.ts` uit de action; de afhaalbalie herkent nu ook een pas
- [x] drie pushberichten erbij (broodjes open, nieuw in een gevolgde categorie,
      herinnering aan wat je aanduidde), alle vier achter een voorkeur
- [x] `docs/app-api.md` en `docs/design-decisions.md` bijgewerkt

App:

- [x] de nieuwe onderbalk en het nieuwe Home
- [x] terugknop in `PageHead` op elk doorklikscherm
- [x] `expo-camera` (de scanner) en `expo-calendar` ("In agenda")
- [x] ster, "Mijn lijst" en categorieën volgen in de kalender
- [x] bonnetjes met de pas, en de scanner die vier soorten code herkent
- [x] meldingenscherm met een schakelaar per soort bericht
- [ ] met de hand getest op een toestel

**Nieuwe build nodig, en de runtimeVersion mee.** `expo-camera` en
`expo-calendar` zijn native; een `eas update` volstaat niet.

Wat daarbij bovenkwam en erger was dan het bouwen zelf: `runtimeVersion` stond op
`exposdk:54.0.0`, en dat is dezelfde waarde voor élke SDK 54-build. EAS kon een
oude APK dus niet onderscheiden van een nieuwe en bood elke update aan iedereen
aan; een toestel zonder `expo-calendar` kreeg JS die het importeert, en dat is
geen knop die niets doet maar een rood scherm op het evenementenscherm. Dezelfde
val lag al open onder de commit ervoor, die `expo-media-library` toevoegde.

Stond daarna even op `{ "policy": "fingerprint" }`, en dat bleek een slechtere
ruil: Expo Go laadt enkel een `exposdk`-runtime, en Expo Go is de enige manier
waarop deze app op een iPhone draait zolang er geen Apple Developer-account is.
Die wijziging legde dus de hele iOS-kant stil. Staat terug op `"exposdk:54.0.0"`;
de oude val wordt opgevangen door bij elke native wijziging te vragen de APK te
vervangen. Zie `docs/architecture.md` voor wanneer fingerprint wel de juiste
keuze wordt.

**Nagekeken tegen een draaiende server**, met een lokale beheerder: de pas
opzoeken en afboeken (inclusief verlopen, vervalst, te veel, en bij jezelf), de
fakbar-check-in met de bar open en dicht en twee keer op dezelfde bardag, de ster
aan en uit en de lijst erachter, de meldingsvoorkeuren, en de vier pushberichten
via `/push/maintenance` (claim gezet, tweede beurt doet niets).

| Datum | Commit | Wat |
|---|---|---|
| 2026-08-25 | `web: De app-API voor een app in plaats van een site` | Vandaag-endpoint, interesse en gevolgde categorieën, meldingsvoorkeuren, bonnetjes aan de toog, de twee QR-tokens, scannen en de fakbar-check-in. Drie pushberichten erbij. |
| 2026-08-25 | `De app wordt een app` | Nieuwe onderbalk, nieuw Home, terugknop overal, camera en agenda. |
| 2026-08-25 | `Tickets in de huisstijl` | VTK-QR in de app, Mijn tickets vooraan en standaard. |
| 2026-08-25 | `Samen blokken` | Studietijd meten, blokgroepen met een code, de skyline. |
| 2026-08-25 | `App: elke tab een eigen stack, zodat terugvegen werkt` | Schermen naar `src/screens/`, routes gemaakt uit `TAB_ROUTES`, `useTabRouter`, `routes:check`, oude adressen in `app/(oud)`. |
| 2026-08-25 | `App: elke tab draagt nu alles wat je er kan openen` | Studeren opgenomen in dezelfde stackopsplitsing (zesde tab, `studiegroep/*`); `routes:check` loopt sindsdien elke tab af en eist dat wat een scherm opent ook in diezelfde tab bestaat. |
| 2026-11-18 | `feat(app): de scanner aan de deur zit in de app` | De volledige scanner van vtk-scanner-app (offline, wachtrij, namen, kaartlezer, scannerspaneel) als volledig scherm, Aan de deur als keuzescherm, `scanTickets` volgt echte scanrechten. Drie native modules erbij, dus een nieuwe APK. |

**Drie afwijkingen van het oorspronkelijke plan.**

- **A7 zei "geen scanner".** De app scant nu wel. De reden staat bij A7 zelf: een
  shifter die één avond komt bijspringen, installeert geen tweede app. In
  november 2026 ging dat een stap verder: de volledige scanner van
  vtk-scanner-app (offline manifest, wachtrij, namenlijst, kaartlezer,
  scannerspaneel) zit nu in de app, enkel zichtbaar voor wie iets te scannen
  heeft, en die repo staat als archief. Zie `docs/scanner.md`.
- **De aftermovies en de partners blijven op de site** en komen niet elders in de
  app terug. Ze zijn er om een voorpagina te vullen, en dat doet Home niet meer.
- **De fakbar-QR verloopt niet.** Dat is met opzet: hij hangt maanden aan een
  muur. Wat hem buiten de bar waardeloos maakt, staat in
  `docs/design-decisions.md` en zit niet in het token.

### Fase 7 - Bijgehaald met de site (20 september tot 18 november 2026)

De site liep twee maanden voor op de app. Wat de app raakte, is bijgewerkt:

- **Kalender**: evenementen met losse momenten (een loopweek) staan op hun
  eerstvolgende moment, met "Nog 4 keer, telkens 18:00" onder de titel, een stip
  op elke dag in het maandrooster en de dagen op de eventpagina. "In agenda" zet
  de eerstvolgende keer in je agenda, niet de hele reeks. Home toont een reeks
  die al loopt.
- **Shiften**: per week een kop zoals op /shift. Een student ziet de plaats van
  een vervangbaar praesidiumlid als vrij; een praesidiumlid kan aanduiden dat een
  student zijn plaats mag innemen.
- **Broodjes**: een reservatie aanpassen, na de deadline vrijgeven in plaats van
  annuleren, en vrijgekomen broodjes overnemen. De voorraad staat er enkel nog
  wanneer ze laag is.
- **Tickets**: een erelid op een event met één ticket per erelid krijgt dat te
  horen, en de nieuwe weigeringen van de checkout hebben een zin.
- **Peilingen**: de vragen van je RiVers beantwoorden, vanuit een taak op Home of
  onder Meer.
- **Openingsuren**: de cursusdienst 's avonds staat niet meer als gesloten (de
  API las enkel het eerste venster), en elke dienst heeft een dunne tijdlijn van
  vandaag met een gele nu-lijn, zonder statusbolletjes, zoals op de homepage.
- **Markdown**: een enkele enter is een regeleinde, en tabellen staan in een
  witte kaart.

### Fase 8 - Het ontwerp van de site (18 november 2026)

De app zag er niet uit als de site. Per scherm is een patroon van de site
overgenomen (ontwerpbord: https://claude.ai/artifact/Nn9fxsQCeMZcZ35hQ4XwY8):

- **Overal**: de paginakop met het technische patroon en de gele onderlijn van
  5 px (`PageHead`, `PatternBand`), tabbladen als pillen in die kop, koppen met
  de gele lijn eronder (`SectionHeading`), registers met haarlijnen in plaats van
  een witte kaart per regel.
- **Home** (voorstel A): de openingsuren als tijdlijn in de navy kop, "Voor jou"
  als register, de evenementen als eventtegels op een lichtblauwe band, "Snel
  naar" als de kaarten van "Wat we doen" met een foto.
- **Kalender**: de eventtegel van /kalender (`EventTile`, lager dan op de site),
  per week een kop, de thema's als chips, "Mijn lijst" als tabblad.
- **Evenement**: zoals de eventpagina van de site: kop, affiche als plaat zonder
  waas, de feiten als gelabelde rijen, "Over dit event".
- **Tickets**: kaarten met de banner (nieuw veld `imageUrl` in de API), de
  datumpin en de prijs.
- **Broodjes**: zoals /theokot: één dag tegelijk via datumpinnen, het broodje van
  de week uitgelicht, het aanbod als register, het totaal vast onderaan.
- **Shiften**: de agenda van /shift: per week een kop, per dag een kaart, de
  shiften als compacte rijen die openklappen.
- **Meer**: je profiel als donker glas in de kop, de links als het register in de
  marge van de site, de onderdelen als de tegels van een categoriepagina.
- **Praesidium** bleef zoals het was: de muur van gezichten was op een telefoon
  geen verbetering.

## November 2026: een eigen repo

De app verhuisde uit `mobile/` in vtk-website-new naar deze repo, `vtk-app`, met
de volledige historiek van die map (`git subtree split`). Wat daarvoor veranderde:
`metro.config.js` blokkeert geen `node_modules` van een verdieping erboven meer,
het contract wordt vergeleken met `npm run contract:check` (en aan de kant van de
site enkel nog wanneer deze repo ernaast staat), de checks en `npm audit` draaien
in `.github/workflows/checks.yml`, en Renovate heeft hier zijn eigen
`renovate.json`. De handleiding staat in `docs/ontwikkelen.md`.

Kort ervoor kwam het tabblad **Planning** onder Kalender: de planner van
Burgieclan (lessenrooster, deadlines, VTK-evenementen erin) als drie dagen naast
elkaar. Zie `docs/burgieclan-planning.md` in vtk-website-new.

## November 2026: tien puntjes na een week gebruik

- **De app opende op de POC's.** expo-router 58 kiest zonder anker het eerste
  scherm van een stack door te sorteren (groepen eerst, dan de kortste naam):
  `(oud)` won van `(tabs)`, en daarin `pocs` van de rest. `app/_layout.tsx` zet nu
  `unstable_settings.anchor` op `(tabs)`.
- **Laden** is een spinner in het midden zonder tekst; het label blijft voor
  VoiceOver en TalkBack.
- **Verversen zonder trekken** (`reload` in `useResource`) zet de
  `RefreshControl` niet meer aan. Op iOS liet dat een lege strook boven
  Studeren staan tot je scrolde.
- **Bonnetjes** volgt /shift/history: je titel en de ladder, je saldo met wat
  er ooit verdiend en al gebruikt is, en wat er recent afging en bijkwam.
  **Shiften** tonen wat ze opleveren en wie er al op staat (`roster`, `shiftYear`,
  `earned` en `used` in het contract, allemaal optioneel).
- **Broodjes** zonder lege fotovakjes; **een evenement** zet de link van de
  redacteur (registratie) meteen onder "Ik ga misschien".
- **Home** toont je volgende drie lessen (`useUpcomingLessons`) voor wie een
  lessenrooster koppelde, onder "Voor jou": vandaag, of anders de eerstvolgende
  dag met lessen. Staat er niets tussen de kop en de aankomende evenementen, dan
  sluit die band zonder witte strook aan op de kop.
- **Kalender** opent op Planning voor wie die heeft. Maand is geen tabblad meer
  maar een weergave onder Agenda (Lijst/Maand), en de kop is lager
  (`PageHead compact`), zonder ondertitel, zodat de planning meer uren toont.
- **Een les in de planning** opent een rustiger blad: afvinken, verplicht en
  verbergen als drie knoppen met hun stand, de wekelijkse regels achter "Elke
  week op dit uur".
- **Evenement**: "In de agenda van je telefoon" en "In je planning" staan als
  twee regels onder elkaar, elk met een zin over wat ze doen.
- **Tickets**: een tik op een ticket vergroot de QR tot over het hele scherm;
  tickets van een evenement dat al meer dan een dag begonnen is, staan achter
  "Voorbije evenementen tonen".
- **Broodjes** heeft geen tabblad Afhalen meer: aan het Theokot scant men je
  studentenkaart, geen QR.
- **Aan de deur** heet nu **Tickets scannen**.
- **Werkgroepen**: de beschrijving gaat door `Prose` (Markdown), de kicker "Mee
  bouwen" is weg.

## November 2026: Studies, Beheer en Transport

Vier dingen die de app nog miste, allemaal in één ronde (site, cudi, Burgieclan
en de app samen):

- **Studeren heet Studies** en heeft drie tabbladen in de kop: Blokken (samen
  blokken, zoals het was), **Cursusdienst** en **Burgieclan**. `/studeren` en
  alles eronder verwijst door (`app/(oud)/studeren/`), want een pushbericht en
  een oudere server dragen dat pad nog.
- **Cursusdienst** is cudi.vtk.be als native scherm: de uren van deze week, wat
  er voor je klaarligt en tot wanneer, de cursussen van je vakken met een
  stapper en een vaste balk, en reserveren met een bevestigingsblad (betalen bij
  het afhalen, of meteen online wanneer cudi dat vraagt). Al je bestellingen en
  annuleren staan op `/cudi-bestellingen`. vtk.be spreekt ondertekend met cudi
  (`lib/cudi/` op de site, `lib/vtk-app/` en `app/api/integrations/vtk-app/` bij
  cudi), en cudi reserveert met **dezelfde functie als zijn webshop**
  (`placeOrderForUser`, daarvoor uit de server action naar `lib/` verhuisd). De
  voorwaarden aanvaarden en je vakken aanduiden gebeurt één keer op cudi zelf, in
  `web.tsx`.
- **Burgieclan** zijn de documenten van je vakken: je vakken (de ster is "Mijn
  vakken" op Burgieclan), zoeken op naam of code, en per vak de documenten per
  soort, als pdf te openen. Burgieclan kreeg daarvoor `VtkAppController`
  (`/api/vtk_app/*`), naast de planner de enige plek waar de ondertekende
  VTK-toegang geldt; uploaden, stemmen en moderatie blijven er buiten.
- **Beheer** onder Meer, voor wie rechten heeft: de tegels van het dashboard
  (met hun eigen pictogram en kleur), de deur op afstand, wat je post nog naar
  het BO moet brengen, en de zijbalk van /admin als lijst. Een onderdeel opent
  als de pagina van de site zonder haar kop (`data-vtk-app`). Regel 3 in
  AGENTS.md is daarvoor herschreven.
- **Transport** onder Meer, enkel voor het praesidium, werkgroepen,
  jaarwerkingen en Logistiek: de ritten van logistiek.vtk.be per week en per dag,
  per voertuig te filteren, met chauffeur, bijrijders en de post. Dezelfde laag
  als `transportWeekForPraesidium` in apps/logistiek, zonder nummers, adressen of
  nota's.

## November 2026: na de eerste ronde Studies

Zeven opmerkingen na het eerste gebruik, in één ronde (site, cudi, Burgieclan en
de app):

- **Cudi**: wat klaarligt staat bovenaan, met tot wanneer en de knop **Tijdslot
  reserveren**. Een tijdslot kiezen en vrijgeven gebeurt nu in de app
  (`cudi-tijdsloten.tsx`), met dezelfde regels als cudi (`lib/student-timeslots.ts`
  daar, uit de server action gehaald). Zoeken op vak, code, titel of auteur
  (`?q=` op de catalogus; zonder vakken op je profiel zoekt het in het hele
  aanbod). "Voor iedereen" is dichtgeklapt, de pil "Verplicht" is weg, en de
  pillen hebben de kleuren van de shiften op de site (groen in orde, oker
  wachten, rood op, geel van jou). De kop zegt "De cursusdienst is open".
- **Kalender**: Agenda heet **Evenementen**, Mijn lijst **Mijn evenementen**, en
  de filter op categorie is weg; enkel Lijst en Maand staan nog bovenaan.
- **Burgieclan**: een vak heeft twee pillen, Documenten en **Evaluaties**: de
  sterren per rubriek (recent en alle jaren, met het minimum van Burgieclan) en
  de opmerkingen.
- **Transport** is de telefoonweergave van logistiek.vtk.be: één dag over de
  volle breedte, de dagstrip met stippen, vegen naar de dag ernaast, de blokken
  in de kleur van de chauffeur met de arcering van het voertuig.
- **Beheer** is /admin op een telefoon: de deurkaart, de BO-kaart met de gele
  rand, en de snelkoppelingen in hun banen met de tegels onder elkaar.
- **Home**: Cursusdienst opent het tabblad Cudi en geen browser meer.
- **De scanner** heeft de navy kop en het lichte ontwerp van de rest van de app;
  enkel het camerabeeld en de feedback na een scan zijn nog een gekleurd vlak.

## November 2026: laatste ronde voor de stores

Acht punten voor de release naar Apple en Google (site en app):

- **Planner**: naast de week ook **Per vak**, **Semester** en **Blok**, zoals de
  planner op Burgieclan. Geen tweede rij pillen: de titel in de werkbalk ("Week"
  met een pijltje) is de keuze, en opent een blad met de vier weergaven
  (`ViewPicker.tsx`). Per vak klapt open met de lessen om af te vinken, Semester
  is het raster dat opzij schuift, Blok is de maandkalender met examens, taken
  en vrije dagen, met een kaart naar KURT (bibplaatsen) en naar Samen blokken.
  De blokkalender komt van Burgieclan via de site (`AppPlanning.block` en de
  blokoperaties); zonder lessenrooster werkt Blok ook. **Eigen privé items**:
  lang drukken in de week zet een blok neer zoals in Agenda op iOS; slepen gaat
  naar elk kwartier en elke dag, en tegen de rand schuift de week of de dag mee.
  Loslaten opent het blad (`PersonalSheet.tsx`): titel, locatie, hele dag, begin
  en einde met een draaiwiel (`Wheel.tsx`, in JavaScript) en een notitie. Zo'n
  item hoort bij geen vak en geen VTK-evenement; vtk.be bewaart het
  (`PlanningPersonalItem`), want Burgieclan kent enkel items bij een vak. Een
  eigen item verplaats je op dezelfde manier, en een tik opent het om te wijzigen.
- **Gebruik meten** (`src/usage.ts`, `docs/app-gebruik.md` op de site): een
  willekeurige installatie-id, sessies, schermen per dag en tikken op een
  pushbericht. Elke aanvraag draagt `X-VTK-Client` en `X-VTK-Install`, zodat de
  site een bestelling uit de app herkent. De cijfers staan onder Admin › Website
  › App.
- **Home**: "Voor jou" staat tussen je lessen en de Alma's, met altijd een kaart
  naar KURT. "Kalender" bij de evenementen opent het tabblad Evenementen.
- **Cursusdienst**: elke bestelling heeft een band in de kleur van haar stand,
  pillen per cursus en het totaal; bovenaan drie tegels.
- **Shiften** heeft een eigen foto op Home.
- **Zoeken** opent pagina's, albums en menu-items in de app; enkel een andere
  site gaat nog naar de browser.
- **Foto's**: traploos zoomen rond je vingers, ingezoomd slepen met uitbollen tot
  de rand, en dubbeltikken op een plek. Omhoog of omlaag vegen of naast de foto
  tikken brengt je terug naar het album.

## November 2026: Bakske en Ir.Reëel lezen in de app

Een nummer aantikken gaf de pdf aan de browser. Dat liep twee keer mis:

- **De link was een 404.** De app kreeg `publicUrl(storageKey)`, dus
  `/api/media/publications/<hash>.pdf`. Dat adres valt onder de route van de
  plank op de site (`publications/[publicationId]`, één segment) en niet onder
  `[...key]`, en die kent geen editie met die naam. De site geeft nu hetzelfde
  adres als haar eigen plank, `/api/media/publications/<id>`; dat werkt meteen
  voor elke geïnstalleerde app.
- **Chrome op Android downloadt een pdf** in plaats van hem te tonen.

Nu tekent de site elke bladzijde als JPEG van 1600 pixels breed, net zoals ze
de kaft al tekende (`lib/magazineCover.ts`): na het uploaden, en voor de oudere
nummers twee per ronde van de onderhoudstaak. Ze staan in `pages` in het
contract, en de app toont ze in de fotoviewer (`MagazineReader` in
`media.tsx`): vegen, knijpen, dubbeltikken, omlaag vegen om te sluiten. De
viewer kreeg daarvoor `ViewerPhoto` in plaats van `AppPhoto`. Een nummer zonder
`pages` (net geüpload, of een oudere server) opent nog als pdf. Links in een
nummer werken in de lezer niet; op de site wel.

## November 2026: Home in het geel (voorstel G.1)

Na vier ronden ontwerpen op een canvas werd voorstel G.1 gekozen: een Home die
navy en geel meer laat zien. Wat er veranderde:

- **Bovenaan een geel vlak** (`WeekHero`) in plaats van de foto die om de zeven
  seconden doorschoof (`HomeHero`, nu weg). Links het logo in navy met "Dag
  <naam>" ernaast, rechts je bonnetjes als de muntjes van de site. Daaronder
  "Deze week bij VTK", een strook met de komende zeven dagen als vierkante
  dagjes (bolletjes voor het aantal evenementen) en de evenementen van de
  gekozen dag als kaarten die je opzij veegt. Vandaag staat open. De week komt
  uit `/kalender` met `tot`, want `/vandaag` geeft er maar tien.
- **De openingsuren** zijn drie witte tegels met het logo van de plek erin
  (`assets/openingsuren/`, ingekleurd uit de witte logo's van de site). De naam
  staat er enkel in het Engels onder: een international weet niet dat cudi de
  course shop is.
- **Vaste volgorde**: hero, openingsuren, lessen, Voor jou, Alma, Ook binnenkort,
  Snel naar. Broodjes en shiften staan nooit tussen je lessen.
- **Ook binnenkort** is een schuiflijst die bij morgen begint; wat vandaag
  gebeurt, staat al in de kop.
- De koppen op Home (`HomeSection`) zijn een korte titel in navy in plaats van
  een klein woord in kapitalen, en `RewardCoins` kreeg het VTK-stempel op de
  munt, zoals op de site.

Geel als vlak is een uitzondering voor Home, geen nieuwe regel; zie regel 8 in
`AGENTS.md`.

## November 2026: Kalender in het geel

Kalender kreeg dezelfde taal als Home, na een canvas met vijf schermen:

- **Een gele kop** (`YellowHead`) met "Kalender", de bel in navy en de
  tabbladen als pillen. Daarin staat wat bij het tabblad hoort.
- **Planning, week**: de dagen die je ziet ("Week 49 · 30 nov - 2 dec") met
  bladeren en Vandaag staan in het geel; de weergaven Week, Per vak, Semester en
  Blok zijn een witte balk eronder (`ModeBar`) in plaats van een titel die een
  blad opende. Een VTK-evenement is lichtgeel met een gele rand en het logo
  (voorstel B), een eigen item papier met een stippelrand; de gele rail aan één
  kant is weg.
- **Per vak en Semester**: de vier tegels met cijfers zijn één balk in de kop
  (voorstel P1): hoeveel lessen je afvinkte, in te halen in roze.
- **Evenementen**: Lijst toont per dag, elk evenement even groot (`EventRow`).
  Maand werd **Agenda**: vier weken als vierkantjes (één terug, twee verder,
  `AgendaGrid`), bladeren per vier weken. `MonthView` en `EventTile` zijn weg.
- **Mijn lijst**: groter, met hoe lang het nog duurt op de foto en een knop naar
  de tickets (`MyEventCard`).

## November 2026: Studies in het geel

Studies kreeg dezelfde gele kop als Kalender (`YellowHead`, tot dan
`KalenderHead`), na een canvas met vijf schermen:

- **Blokken**: in het geel wie er nu zit. **Je groepen staan niet meer als
  pillen onder de tabbladen**: die lazen als nog een rij tabbladen. De naam van
  de groep is nu de kop boven de zaal, met een pijltje dat een blad met je
  groepen opent (`GroupSheet`), en daar maak je ook een nieuwe groep.
- **Cursusdienst** (de pil heette Cudi): in het geel het logo met wanneer ze
  open is, en **altijd de knop naar de tijdsloten** wanneer cudi ermee werkt,
  met je tijdslot erin als je er een hebt. Rechtsboven al je bestellingen.
- **Burgieclan**: het zoekveld staat in het geel. Een vak opent met dezelfde
  kop, een terugknop en de ster rechtsboven.
- De koppen van een deel zijn op deze schermen een titel in navy, zoals op Home.

## November 2026: Tickets in het geel

Tickets kreeg dezelfde gele kop als Kalender en Studies, na een canvas met zes
schermen (voorstel B voor Mijn tickets):

- **De kop**: "Tickets", de scanknop in navy voor wie mag scannen, en de pillen
  Mijn tickets (eerst, met het aantal als bolletje; `YellowHead` kent nu `badge`)
  en Kopen.
- **Mijn tickets**: elke bestelling is nog altijd een ticket met de affiche, de
  datumpin en een scheurlijn, maar elk ticket eronder is een compacte strook: de
  QR links, het type, de naam en de code ernaast, en twee kleine knoppen Wallet
  en PDF in plaats van "PDF en wallet" om open te klappen. Zo past een bestelling
  voor twee op één scherm. Het bestelnummer staat er niet meer op.
- **Groot**: een tik op de QR opent de bestelling over het hele scherm, en wie
  voor een groep kocht, veegt naar het volgende ticket. Het gele datumblokje
  boven de titel is weg; de datum en de plaats staan er als regel onder.
- **Kopen**: de gele lijn onder de titel is weg, de knop is navy met gele
  letters, en een event zonder tickets meer staat als "Uitverkocht".
- **Ticket kopen**: wanneer en waar in één kaart, de types in één lijst, "nog 3"
  als chip wanneer er tien of minder zijn.
- **Bestellen**: een gele kop met terugknop en je bestelling erin. **Je kiest de
  betaalwijze in de app**: de site stuurt `paymentMethods` mee met een
  ticketevent (dezelfde keuze als `paymentMethodChoice` op de bestelpagina), de
  app duidt Bancontact aan in het Nederlands en Mollie in het Engels, en start
  na de checkout de betaling zelf via `POST /api/tickets/orders/<id>/pay`. Lukt
  betalen niet, dan blijft de bestelling klaarstaan en betaal je opnieuw. Een
  server zonder `paymentMethods` of een betaalwijze die intussen uit staat,
  valt terug op de bestelpagina van de site.

## November 2026: Meer in het geel

Meer kreeg de gele kop (`YellowHead`) en verder niets. Twee voorstellen die Doen
en Mensen in witte kaarten staken en Alles van VTK als tegels toonden, werden
afgewezen: de twee kolommen registers met de gele lijn in de marge, zonder kaart
erom, zijn overzichtelijker. In de kop staan je profiel, Feedback App en Zoeken
zoals voordien; hun bolletjes en je initialen zijn navy met geel, want een geel
rondje verdwijnt tegen de gele kop.

## November 2026: Alma en Broodjes in het geel, en de gele pil

Na een canvas met vier opties voor elk scherm:

- **Alma (optie 4)**: de gele kop met de status als ondertitel, de restaurants
  als pillen die opzij scrollen (`scroll` op de tabs van `YellowHead`) en de dagen
  als vierkantjes zoals de week op Home; een dag zonder menu staat gedempt. Elke
  dag opent met de openingsuren van de hele week als één tabel (een kolom per
  soort, de bekeken dag in het vet): onderaan vond niemand ze. De zin over de
  prijzen is weg, een categorie zonder gerechten ook, en achter een foto met een
  doorzichtige achtergrond (Alma's PNG's) staat geen grijs vlak meer.
- **Broodjes (optie 1 en 3)**: de foto van de ploeg maakte plaats voor de gele
  kop met de verkoopdagen als datumpinnen. Heb je voor die dag al besteld, dan
  staat je bestelling als witte kaart in het geel, met het afhaaluur en
  Aanpassen, Annuleren of Vrijgeven.
- **De tabbalk**: de actieve tab staat op een gele pil met een vet label, zoals
  in de ontwerpen van Home. Tot nu stond die enkel in de mockups.

## November 2026: elke kop geel, en evenement en tickets op één pagina

- **`PageHead` is geel**, zoals `YellowHead`: zo kreeg elk scherm (Shiften,
  Foto's, Piano, Praesidium, ...) de gele kop zonder elk scherm te herschrijven.
- **Een evenement met een gekoppelde ticketverkoop is één pagina**, zoals op de
  site: de tickets met hun stappers staan op de evenementpagina
  (`components/TicketShop.tsx`), en de ticketpagina van die verkoop toont het
  evenement. Dat evenement zoekt de app in de kalender van die dag op
  `ticketSlug`; een verkoop zonder evenement blijft de ticketpagina.
- **Foto's en Media zijn twee schermen**: Foto's zijn de albums (`albums.tsx`),
  Media is eerst 't Bakske en Ir.Reëel en daaronder de aftermovies. Onder "Voor
  jou" op Home staan nu ook de broodjes (niet meer onder "Snel naar") en het
  nieuwste Bakske, dat met één tik opent in de lezer.
- **Alma**: de openingsuren zijn dichtgeklapt (dicht zie je de uren van de dag),
  open één regel per dag; de foto's van de gerechten zijn groter, en de
  fotoviewer sluit meteen in plaats van eerst uit te vagen.
- **Kalender › Planning › Week**: de rij met "Week 48 · nov 2026" en de pijlen
  is weg; je veegt door de dagen en die hoogte gaat naar de agenda.
- **Cudi**: de knop naar de tijdsloten staat niet meer ook in de kop, "je vorige
  bestellingen" is weg (rechtsboven staan al je bestellingen), en de
  tijdsloten zijn per dag een witte kaart met de momenten als rijen.

## Eind november 2026: een donker thema

- **Richting D ("OLED zwart")** uit de vijf darkmode-ontwerpen: echt zwart als
  grond, kaarten een tint erboven, geen geel kopvlak maar een gele titel, de
  gekozen dag en de actieve tab vol geel met zwart erop. De andere vier (geel
  blijft, gedimd geel, navy nacht, amber gloed) vielen af.
- **Te kiezen onder Meer**, in de rij van Feedback App: die rij is nu twee
  kolommen, links feedback en rechts Licht of Donker. Standaard licht, en niet
  de instelling van het toestel.
- **Gekozen bij de start, wisselen herstart de app** (`src/theme/mode.ts`,
  `Updates.reloadAsync`). De honderd stijlbladen omschrijven naar hooks om dat
  zonder herstart te kunnen, was het niet waard.
- **`COLORS` kreeg rollen** naast de kleuren van de site (`strong`, `onYellow`,
  `selected`, `band`, ...): in het licht precies wat er stond, in het donker
  iets anders. Navy deed vier dingen tegelijk (tekst, knop, band, tekst op
  geel), en in het donker kan één kleur dat niet. Zie regel 8 in AGENTS.md.
- **Wat licht blijft**: een QR-code (donker op wit, voor de scanner), de
  vulkleuren van de ritten in Transport (die komen van logistiek; de tekst erop
  blijft navy), en de pagina's van de site in een WebView. De logo's van de
  diensten worden in het donker eentonig. Het toetsenbord en de systeemvensters
  volgen het thema nog niet (`userInterfaceStyle` staat op `light`).

## Eind november 2026: de app in het Engels

- **Elke tekst van de app zelf staat er in beide talen**, naast elkaar:
  `t('Terug', 'Back')` (`src/i18n.ts`). Geen library en geen catalogus met
  sleutels: wie een zin wijzigt, ziet de andere taal er meteen naast staan. Ook
  toegankelijkheidslabels, meldingen en foutmeldingen. Dag- en maandnamen die de
  app zelf opbouwt (planning, blok, samen blokken) volgen mee.
- **Bij de eerste start kies je de taal** (`LanguageChoice`, over de app heen),
  met Nederlands al aangeduid. Ook wie de app al had, krijgt die vraag één keer.
  Later wissel je onder Meer › je naam › Taal.
- **De taal ligt vast bij de start**, zoals het thema; wisselen herstart de app
  (`src/restart.ts`, gedeeld met het thema). Daardoor kan `t` ook in constanten
  die bij het laden van een bestand al opgebouwd worden.
- Wat de server stuurt (evenementen, pagina's, menu's, openingsuren), kwam al in
  de gekozen taal via `?locale=`. De openingsuren van Alma en de cursusdienst
  lezen de Engelse woorden van de server nu ook, zoals `ServiceList` al deed.

## Eind november 2026: de bezetting van de bibs

- **Onder "Voor jou" staat je favoriete bib** in plaats van "Een bibplaats
  nodig?": de naam, open of niet, en hoeveel plaatsen er nu bezet zijn als balk.
  Een tik opent die bib rechtstreeks in KURT (`/locations/<nr>`), niet de
  startpagina. Standaard de CBA.
- **Bibliotheken** (`src/screens/bib.tsx`, vanaf de kaart): de tien bibs van
  Leuven met hun bezetting; de ster maakt er je favoriet van. Enkel in de stack
  van Home, want enkel Home opent het.
- **De bron** is de JSON-API achter "Blokken in Leuven" van KU Leuven
  Bibliotheken, dezelfde als de balk op bib.kuleuven.be/agora en wat Quivr toont.
  De site leest ze (`/api/app/v1/bib`); zonder antwoord blijft de oude kaart.
- De kaart naar KURT in Blok (Kalender) opent nu ook bij je favoriete bib.

## Eind november 2026: kleine punten na de navy-ronde

- **Bibliotheken**: elke bib klapt open met haar uren voor twee weken (`days` in
  het contract) en een knop naar KURT; op Home staat een foto van de bib in
  plaats van het boek (`imageUrl`, van bib.kuleuven.be; EBIB heeft er geen).
- **Meldingen**: een schakelaar voor "De ticketverkoop start", voor een
  evenement waar je een ster bij zette (`calendar.ticketSales` op de site).
- **Praesidium en POC's**: het mailadres staat naast de naam van de post of de
  POC, en schuift eronder als het niet past (`MailLink.tsx`). "De ploeg" is weg.
- **Werkgroepen**: elke werkgroep is een uitklapper die dicht begint, met het
  aantal leden eronder.
- **Bonnetjes**: de ondertitel "Eén per begonnen uur shift" is weg.
- **Tickets scannen** volgt de app: de ingang is een pil op de kop, de camera
  staat in een afgeronde lijst op papier, de knoppen zijn witte tegels met de
  zachte schaduw en de tellers staan in één witte kaart. De kop blijft vast, want
  de camera heeft geen scroll.
- **Bibliotheken, tweede ronde**: onder elke bib staat meteen "Reserveer een
  plaats in KURT", zonder eerst open te klappen. Opengeklapt zie je enkel deze
  week; opzij vegen of de pijltjes tonen de volgende. Op Home staat de foto van
  de bib over de volle hoogte van de kaart, zoals bij het broodje en 't Bakske.
- **Shiften**: een opengeklapte shift is geen witte kaart meer die uit het
  register springt. Ze blijft in de lijst, en de uitleg staat eronder in een
  getint vlak (`COLORS.wash`) met afgeronde hoeken.
- **Bibliotheken**: KURT is een ronde knop met een stoel, links van de ster,
  in plaats van een regel tekst onder elke bib.
- **Taal en thema wisselen werkt weer in Expo Go**: `Updates.reloadAsync` weigert
  daar, en de terugval `DevSettings.reload` deed in een gepubliceerde update
  niets. `src/restart.ts` valt nu terug op `reloadAppAsync` uit `expo`.
- **Server instellen** staat onder je profiel enkel nog voor wie in het beheer
  mag (`abilities.admin`), of voor wie al een andere server instelde.
- **Planning**: "Per course" heet in het Engels "Course"; het paste niet.
- De taken op Home (je broodje, je ticket, de deur, ...) komen van de site nu
  in het Engels voor wie de app in het Engels heeft.

## Eind november 2026: twee bibmeldingen en je zaal in KURT

- **Bibplaats reserveren** (standaard uit): elke dag om 18:00, wanneer KURT de
  plaatsen voor over acht dagen openzet. Een tik opent KURT bij je favoriete
  bib, in je favoriete zaal als je er een koos.
- **Inchecken** (standaard uit): 25 minuten na het uur waarop je reservatie
  meestal begint (per halfuur in te stellen), want na 30 minuten vervalt ze.
- Allebei **lokale meldingen** (`src/libraryReminders.ts`): bib, zaal en uur
  staan op het toestel, dus de site moet ze niet kennen en ze werken ook zonder
  account of pushtoken. Er staan telkens twee weken klaar, per dag; een dag
  waarop de bib zeker dicht is, slaan ze over. Home plant ze opnieuw telkens
  het de bibs ophaalt. Een tik volgt geen URL uit de melding: de app berekent
  het adres zelf (`libraryReminderTarget`).
- **Je zaal**: de zalen van elke bib in KURT staan in `LIBRARY_ZONES`
  (`src/library.ts`); opengeklapt kies je er een. De stoel, de kaart op Home en
  de melding openen dan `/zone/<nr>`. Maurits Sabbe heeft één zaal en opent
  die altijd; Wijsbegeerte heeft er geen.
- **Openingsuren** tonen de komende zeven dagen vanaf vandaag, en opzij vegen
  de zeven erna (geen kalenderweek meer: op zondag bleef er enkel zondag over).
- Elke bib in de lijst heeft links een kleine foto.
- **Thema wisselen** vraagt niet meer eerst om te herstarten: het herlaadt
  meteen, zoals de taal. Zonder herladen zou betekenen dat de ongeveer honderd
  stijlbladen hun kleuren via een hook nemen; dat blijft een eigen taak.
- **Het broodje onder "Voor jou"** heeft een pijltje, zoals 't Bakske: zonder
  las het als een mededeling, terwijl het naar de broodjes leidt. De site zegt
  nu "Je broodje voor morgen" met wat en hoe laat, in plaats van "Je broodje is
  besteld".
- **Bibmeldingen, laatste ronde**: de melding van 18:00 heeft een eigen
  voorkeurslocatie (een bib en een zaal uit alle bibs, in een blad onder
  Meldingen), los van de bib op Home. De schakelaars heten "Melding om
  bibplaats te reserveren" en "Melding om in te checken", Bibliotheek staat boven
  Categorieën volgen, en je zaal staat op het bibscherm onder de openingsuren.
- **1.3.1** naar de stores (de "What's New" staat in `docs/store.md`).

## December 2026: vrienden in de planning, en de ledenprijs

- **Vrienden** (`kalender/vrienden`, knop linksboven in de week): QR-code tonen of
  scannen, elkaars lessen zien over je eigen rooster heen of in de plaats ervan, en
  een les van een vriend één keer of elke week overnemen. Heb je die week zelf een
  les van dezelfde soort voor dat vak, dan vraagt de app of die verborgen mag.
  Wacht op: de site met migratie `20261202180000_planning_friends`. Zonder
  `friendLessons` in de planning toont de app er niets van.
- **Nog niet**: overgenomen lessen in de geëxporteerde agenda en op burgieclan.be;
  die maakt Burgieclan.
- **Tickets**: een type met een ledenprijs toont een regel per prijs (`prices`), en
  in de voorverkoop staan je naam en adres vast.

## December 2026: de andere apps op slot bij samen blokken

- **Het slot en de widget** (`modules/vtk-focus`, `targets/`): alles op slot
  behalve wat je toelaat zolang de teller loopt, en de teller op je startscherm.
  Hoe het werkt en wat Apple en Google vragen, staat in `docs/blokken-slot.md`.
- **Wacht op**: de site met migratie `20261203100000_study_session_locked`, een
  nieuwe build in beide stores. Daarna pas `STUDY_LOCK_REQUIRED_FROM`. Apple keurde
  Family Controls goed op 3 december 2026; de vlag staat aan in `production`.
- **Nog niet getest op een toestel.** De Kotlin is gecompileerd; de Swift kon
  zonder Xcode enkel deels nagekeken worden.

## December 2026: kleine punten naast Blokken

- **Tabbladen in één balk** op Kalender, Studies en Tickets (`YellowHead`), in
  plaats van losse pillen.
- **Lessenrooster koppelen**: de stappen zijn die van Burgieclan, via KU Loket ›
  Agenda › Agenda Sync, en niet meer via de website van TimeEdit.
- **Eerste start**: het scherm kleurt meteen mee met het thema dat je aantikt
  (`THEME_COLORS`). De app zelf herstart nog altijd pas bij Verder.

## December 2026: Blokken als pixelstad, en de vriendenlink

- **Bouwen**: negentien gebouwen van Leuven en Arenberg, met timer, stopwatch of
  pomodoro. Stop je vroeger, dan blijft de werf staan; na de timer telt je tijd door.
- **Bakstenen** (`coins` in het contract, getekend door `munt.py`): enkel met je apps op slot, niet na 8 uur per dag en
  niet tussen 1 en 6 uur. Voor avatars, thema's en een vrije dag.
- **Schermen**: `leuven` (dag, week, maand, jaar), `verzameling` (gebouwen met een
  weetje, prestaties), `blok-winkel`. Dagdoel en weekdoel in een blad.
- **In de groep**: avatar in plaats van foto, wie wat bouwt, pauze vragen,
  aanmoedigen en porren. Drie meldingen, elk uit te zetten onder Meldingen.
- **Verder**: taken per sessie, je vakken uit de planning, dag en nacht, de teller
  op je vergrendelscherm.
- **Vriendenlink**: een link voor in een groepschat, veertien dagen geldig.
- **Niet goedgekeurd, dus niet gebouwd**: samen een gebouw, aftellen naar examens,
  deelbare weekkaart, achtergrondgeluid, blok-edities.
- **Wacht op**: de site met migratie `20261203110000_study_city`. Een oudere site
  stuurt geen `coins` en geen `build`; dan toont de app enkel de gewone teller.
- **Nog niet getest op een toestel.** Kotlin compileert; Swift is getypecheckt tegen
  de Catalyst-SDK, zonder Xcode.

## December 2026: Spelen

- **Op Home**, tussen "Ook binnenkort" en "Snel naar": het weetje van de dag, de
  quiz van de dag en de spelletjes als schuiflijst. Een uitdaging die op je wacht,
  schuift vooraan. Alles staat ook op een eigen scherm (`/spelen`).
- **De quiz**: tien vragen, twintig seconden per vraag, dezelfde voor jou en je
  vrienden en elke dag andere; daarna de ranglijst van je vrienden.
- **Zestien spelletjes**: negen snelle (een minuut, vier knoppen: hoofdrekenen,
  eenheden, kleurcode, logica, binair, elementen, grafieken, tandwielen,
  hefboom), drie arcade (torenkraan, sorteerband, hoger of lager), een
  reactietest (relais) en drie puzzels op tijd (leidingen, zekeringkast,
  magazijn). Een ranglijst per week met je vrienden, en een vriend uitdagen om
  exact hetzelfde spel te spelen.
- Wacht op: de site met migratie `20261203130000_spelen`. Zonder de routes onder
  `/api/app/v1/spel` valt de sectie op Home gewoon weg.

## December 2026: Spelen, dertig spelletjes en een rotatie

- **Weg**: de kleurcode (niemand kent de kleuren van weerstanden vanbuiten).
- **Beter**: Logica is een schakeling van drie poorten, vanaf de zesde opgave vier
  (met NOT). De torenkraan heeft een echte kraan (giek, loopkat, mast, cabine), de
  stad op de achtergrond, verdiepingen met ramen en stukken die eraf tuimelen.
  Hoger of lager heeft tien soorten en meer dan tweehonderd nagekeken waarden; hoe
  langer je reeks, hoe dichter de twee bij elkaar liggen (Usain Bolt tegen een TGV
  enkel nog in het begin), en een jaartal is "later" of "eerder".
- **Vijftien erbij**: acht snelle (vervangweerstand, afgeleiden, determinant,
  complexe getallen, wat komt erna, reacties kloppend maken, takel, draaien met
  vormen als antwoord) en zeven andere (geheugenchip, blijde, binaire puzzel,
  laser met spiegels, robot die pas aan een muur stopt, SI-eenheden als memory,
  stopwatch blind stoppen).
- **Wat getoond wordt**, stelt het bestuur in onder Admin › Website › App ›
  Spelletjes: alles, of een rotatie (zoveel spelletjes om de zoveel dagen), per
  spel uit, aan of altijd. Onder Spelen staat dan wanneer er nieuwe komen. Daar
  staan ook de weetjes en de quizvragen om na te lezen.
- Wacht op: de site met `lineup` in `GET /spel`. Zonder toont de app alles.

## December 2026: Blokken rustiger

- **Eén gebouw** (voorstel A): Blokken past op één scherm, met het gebouw, de tijd,
  je vak en Beginnen. Daaronder twee tegels: je groep en Mijn Leuven.
- **Instellingen** (timer, stopwatch, pomodoro, slot) achter de ronde knop; vak en
  taken in één blad achter de pil; alle gebouwen met een tik op het gebouw.
- **De groep heeft een eigen scherm**: het eiland, samen deze week met het doel, wie
  nu zit en hoelang, berichten, en de ranglijst met balken en je plaats (boven de acht
  leden de top drie en jijzelf). Onderaan de code, het doel, de leden en je andere groepen.
- **Mijn Leuven** draagt alles over jou: eiland, verzameling en winkel, je week met
  reeks en doelen, per vak, en wat je bouwde. Een eerste versie stak te veel daarvan
  achter bladen; dat las als verdwenen.
- **Verzameling en Winkel** staan ook op Blokken, als twee lage tegels.
- **Aan de rand van de gebouwen** veeg je niet meer door naar Cursusdienst
  (`usePagerLock` in `TabPager.tsx`).
- **Bezig**: de klok, één regel, de knoppen, je taken dichtgeklapt, en je groep.
- **Waaraan werk je?** toont je favoriete vakken bovenaan en de rest per semester:
  van 20 september tot 5 februari staat het eerste open, tot 5 juli het tweede, in de
  zomer geen van beide. Het semester komt uit de datums van je lessen.

## December 2026: grote bouwwerken, Fonske en Sint-Michiel

- **Achtentwintig gewone gebouwen**, van het park (10 minuten) tot de Universiteitshal (6
  uur). Fonske en de Sint-Michielskerk zijn nieuw; tot en met de CBA (45 minuten) bleef
  de tijd gelijk.
- **Vijf grote bouwwerken zijn een doel en geen timer**: universiteitsbibliotheek 50
  uur, imec 100, Gasthuisberg 150, kasteel 200, stadhuis 300. Je kiest er één, en elke sessie daarna telt
  mee naast haar gewone gebouw. Ze staan op twee bij twee percelen, met eigen tekeningen
  (`scripts/blokken/groot.py`) en acht stappen in de werf. Kiezen doe je op Mijn Leuven
  of bovenaan "Wat bouw je?" (`BlokGroot.tsx`); op Blokken zelf kwam er niets bij.
- **Eerst de site, dan de app**: de server kent een nieuw gebouw pas na zijn deploy, en
  er is een migratie (`20261203150000_study_landmarks`).
- **Een lang gebouw**: de server sluit een sessie drie uur na het laatste teken van de
  app. Haalt je gebouw dat niet, dan vraagt een melding je om de app even te openen
  (`src/blokken/alarms.ts`).
- **Meldingen**: de berichten van Samen blokken staan in een eigen lijst, en uit de
  praesidiumgroep komen ze pas aan wanneer je dat zelf aanzet.
- **Statistieken** (`blok-statistieken.tsx`, vanaf Mijn Leuven): per dag, week, maand en
  academiejaar, met terugbladeren: per uur, weekdag en vak, je langste keer, beste dag en
  reeks. Enkel voor jezelf.
  Sinds 29 december 2026 je uren bovenaan en de rest achter zes tegels (`statistiek/[deel]`).
- **De ranglijst van een groep** gaat per week en per maand, ook terug in de tijd, tot de
  groep gemaakt is.
- **"Stuur een bericht" heet nu Porren.**
- **Het eiland is een stad zoals Leuven en geen raster** (`BlokEiland.tsx`). `scripts/blokken/kaart.py`
  maakt 28 stadsplannen (6 tot 120 gebouwen, met 0, 2, 4 of 5 grote percelen) met een ring,
  kromme straten, steegjes en de Dijle, en schrijft ze met `maak.py` naar `src/blokken/plans.json`.
  De app kiest het kleinste plan waar alles op past. Het oudste gebouw staat in het midden;
  groeit de stad naar een groter plan, dan verhuist alles één keer. De zaadjes staan in `ZAAD`;
  `python3 scripts/blokken/kaart.py` zoekt ze opnieuw (enkele minuten).
- **De gebouwen staan meer op ware grootte** (`scripts/blokken/maten.py`): Fonske is een beeldje op
  een plein en de koten, het begijnhof, de Alma en de molen zijn kleiner dan het station. De vijf
  grote bouwwerken staan op een eigen plein met een goudgele rand en lantaarns.
- **Elf gebouwen erbij** (`scripts/blokken/campus.py`): Computerwetenschappen, Elektrotechniek,
  Bouwkunde, Quadrivium, Studentenwijk Arenberg, Landbouwinstituut, het stadion van OHL, Kruidtuin,
  Keizersberg, KBC en de gevangenis, en Gasthuisberg als vijfde groot bouwwerk (150 uur). De
  Waaiberg is bewust overgeslagen: er was geen foto om van te tekenen.
- **De ring heeft lichte bochten naar binnen** waar geen perceel ligt (`ringweg` in `kaart.py`).
- **Verkeer** (figuren in `straat.py`) volgt de bochten; een wagen kijkt in acht richtingen.
  Op Mijn Leuven en in je groep rijden er auto's, een bus en fietsers en wandelen er mensen;
  op Blokken en in de winkel staat het stil. Alles volgt één klok, die stopt zodra je het
  scherm verlaat of op je toestel "verminder beweging" aanstaat.
- **Easter eggs**: elke dag lopen er twee van de twaalf figuren over je eiland
  (`src/blokken/visitors.ts`, met een nagekeken feit). Aantikken geeft vijf bakstenen de eerste
  keer en daarna één, hoogstens één keer per dag; de server beslist. Verzameling heeft er een
  tabblad Figuren voor.
- **Het groepsscherm volgt de mockups "Je groep" en "Grote groep"**: een kleine groep opent
  met de tijd samen, een grote met wie er zit. "Per persoon" en "Deze week" openen een blad,
  en met de pijltjes blader je terug. Het eiland, de code en de instellingen staan eronder.
- Nog niet op een toestel gezien: enkel gerenderd via react-native-web buiten de repo.

## December 2026: op bezoek, en de haan en de uil

Uit de mockup https://claude.ai/artifact/LurVWnMc1qKQRfMePtadGo (ideeën 4 en 7). De
stad-upgrades en de kat staan er ook in, maar zijn nog niet gebouwd.

- **Op bezoek** (`src/screens/bezoek/[id].tsx`, knop "Op bezoek" bij een groepsgenoot): je ziet
  het eiland van iemand uit een gewone groep die jullie delen, niet uit de praesidiumgroep, en je
  laat er één ding per dag achter: een bloem (drie dagen), een tekening op een muurtje of een
  briefje van hoogstens 80 tekens (een week). Het komt voor zijn nieuwste gebouw op de stoep. Wie
  het krijgt, ziet het op Mijn Leuven onder "Op bezoek geweest", kan het weghalen en gaat met
  "Terug op bezoek" naar het eiland van de ander. De tekst van een briefje ziet enkel wie het
  schreef en wie het kreeg. Melding: `study.visit` (standaard aan). Op de site:
  `lib/app-api/studyNotes.ts`, model `StudyNote`.
- **De haan en de uil** (`BlokVogels.tsx`, `lib/app-api/studyBirds.ts` op de site): de haan is van
  wie vandaag vanaf 6:00 als eerste begon, de uil van wie gisteren als laatste stopte. Een
  studiedag loopt van 4:00 tot 4:00, dus wie om 2:00 nog begint en om 4:50 stopt, is met 4:50 de
  uil van de avond ervoor. Een sessie die het slot in stukken knipte, telt als één keer zitten,
  en een kwartier is het minimum. Enkel in een groep met meer dan één lid en met wat in de
  ranglijst telt. Ze staan in een kaart op het groepsscherm, als badge in het raster en op het dak
  van wie ze draagt; op Mijn Leuven staat de haan of de uil op je nieuwste gebouw met een kaart
  erbij ("Je begon vandaag om 7:42, als eerste van ...").
- **Figuren op het eiland**: `Island` kreeg `figures` (op het dak of op de stoep). De plek op het
  dak rekent `maak.py` per gebouw en per fase vooraf uit (`roofs` in `sprites.json`), want de app
  kan niet in de pixels kijken. De tekeningen staan in `scripts/blokken/bezoek.py`; hun kleuren
  beginnen met `bz_` zodat geen palet van een ander model verschuift.
- Burgieclan toont dit nog niet: daar moet `npm run blokken:sync` en een port van de schermen.

## December 2026: VTK-dagen op het eiland

Uit idee 5, met de mockup https://claude.ai/artifact/Pgx5mTKoBWjqrZG66px5ck.

- **Wat**: op de dag van de jobfair, de 24 urenloop of het galabal staat dat evenement als zaal in
  elke stad (Mijn Leuven, de groep, op bezoek), op het voorste vrije perceel. De jobfair is een hal
  zonder dak met standen en de blauwe loper, de urenloop een tribune met een zeil en ballonnen, het
  galabal een zaal met de spaceshuttle op het podium en trussringen. Op straat: bij de urenloop
  lopen vier lopers per ring in plaats van de auto's (de eerste in het fluogeel van VTK), en de helft
  van wie wandelt is een supporter, iemand in pak met een draagtas of een gast in gala. 's Nachts
  branden de lampen van de tribune en draaien de lasers boven de dansvloer; om de negen seconden
  valt er goud confetti. Een tik op de zaal opent het evenement.
- **Wie beslist**: de server. Een evenement heeft `islandScene` (`jobfair`, `urenloop`, `galabal`),
  te kiezen in de admin onder Locatie door wie alle evenementen beheert, want het staat bij
  iedereen. `GET /api/app/v1/studeren/feest` (zonder login, `lib/app-api/studyFestivity.ts`) geeft
  het gepubliceerde evenement dat nu loopt, van middernacht in Brussel op zijn eerste dag tot zijn
  einde. Een scène die de app niet kent, slaat ze over.
- **Tekeningen**: `python3 scripts/blokken/feest.py` schrijft `src/blokken/feest.json`, met een eigen
  kleurentabel en een palet `binnen` waarin de zaal van het galabal 's nachts verlicht blijft.
  `sprites.json` verandert er niet door.
- Op een toestel nog niet gezien; de tekeningen en het verkeer zijn getest in de mockup.
- Burgieclan toont dit nog niet: daar moeten `feest.json`, `feest.ts` en de wijziging aan het eiland mee.

## December 2026: de widget met je lessen

Voorstellen A (lijst), C (tijdlijn) en D (vergrendelscherm) uit
https://claude.ai/artifact/85uQSc2drRK41cZCuFX8Mr; B en E niet.

- iOS: `LessonsWidget` (klein, middel, groot, en rond, rechthoekig en als regel op het
  vergrendelscherm) en `DayWidget` (middel en groot), in `targets/StudyWidget/LessonsWidget.swift`.
- Android: dezelfde twee op het startscherm. Geen vergrendelscherm en geen aftellen in minuten.
- De app zet de fasen klaar (`src/lessonsWidget.ts`) telkens Home de planning ophaalt, en
  vergeet ze bij uitloggen.
- **Vraagt een nieuwe build** (iOS en Android): `setLessons` is native. Een EAS Update alleen
  doet niets, en valt ook niet om op een oudere build.
- Nog op geen toestel gezien. De Swift is getypecheckt tegen de macOS-SDK (zonder de stukken die
  enkel op iOS bestaan); de Kotlin is niet gecompileerd, want hier is geen Android-SDK.

## 24 december 2026: elk spelletje een eigen wereld

Voorstel op https://claude.ai/artifact/77kazfM3GYs8jGoqCzYDG1 (voor en na, elk spel), goedgekeurd.

- **Wat**: de 31 spelletjes, de quiz en Almadle spelen over het hele scherm, elk rond een echt
  voorwerp. De regels, de rondes, de zaadjes, de tijden en de scores bleven wat ze waren: in
  `src/spel/` vielen enkel de velden voor de oude pixeltekeningen weg.
- **Waar**: `src/components/spel/wereld/` (`Stage`, `Hud`, `Key`, `Measure`, `scenes/`), kleuren in
  `WORLDS` en `PLAY`. Zie AGENTS.md onder Spelen.
- **Stoppen**: de gele knop in de speelbalk brengt je terug naar de uitleg van het spel; vroeger
  ging de terugknop meteen naar de lijst.
- **Omslagen**: 33 beelden in `assets/spel/` (samen 510 KB), gemaakt uit de SVG's in
  `scripts/spel/omslagen/`. `src/pixel/sprites.ts` is daarmee weg; `PixelSprite` blijft voor de treinen.
- **Getest** in een browser met de echte schermen (react-native-web) op 390x844, 375x667 en 1100x700,
  in het Nederlands en het Engels; op een toestel nog niet gezien.

## 24 december 2026: je gebouw kiezen in kerstsfeer

- **Wat**: in de kerstperiode staat ook het kiesscherm van Blokken in de sneeuw, met de
  heuvel met twee sparren en de gebouwen in het beeld van Winter. Voorstel 2 uit
  https://claude.ai/artifact/6nW67zw9mGpDzZCXzDaP6z; de lucht volgt de zon, zoals op de werf.
  De slinger van het voorstel ging er dezelfde dag weer af: te druk.
- **Waar**: `BlokStart` met `kerst`, en `keuzeLucht` en `KerstSparren` in `BlokWerfKerst.tsx`.
- **Getest** in een browser met de echte schermen (react-native-web): overdag, bij zonsondergang en
  's nachts, in de drie thema's, op 320 tot 1000 breed, en in februari (dan verandert er niets).

## 24 december 2026: Blokken met kerst, maar rustiger

- **Wat**: "Witte winter", voorstel 2 uit https://claude.ai/artifact/W8EVuxWpUJrugZ2La1o9eZ, op de werf
  en bij het kiezen van je gebouw. Weg zijn het inpakpapier in de kop, de slinger, de sparren, de
  pakjes aan de kraan, de mutsjes en de lucht die de zon volgde; de vallende sneeuw bleef.
- **Het hele jaar**: de regel onder Timer, Stopwatch en Pomodoro ("Het gebouw bepaalt de tijd") is weg.
- **Waar**: `BlokWerfKerst.tsx`, de kleuren in `KERST.winter`.
- **Getest** in een browser met de echte schermen (react-native-web): kiezen en bezig, in de drie
  thema's, van 375 tot 1180 breed, en in februari (dan is er niets van kerst). Op een toestel nog niet gezien.

## 26 december 2026: een groep met al je vrienden, en je eigen Alma's op Home

- **Vrienden als groep**: wie vrienden heeft in de app, heeft op Blokken vanzelf een groep met hen
  allemaal. Voor iedereen een andere, dus zonder code, doel of pauze vragen; je kan eruit stappen en
  terugkomen. De site stelt ze samen (`friendsGroupFor`), zoals de praesidiumgroep.
- **Alma's**: onder "Alma vandaag" op Home kies je met "Aanpassen" welke van de zeven er staan en in
  welke volgorde, op het toestel (`useHomeAlmas`). Standaard de vier op campus Arenberg.
- **Waar**: `BlokGroep.tsx`, `studiegroep/[id].tsx`, `studiegroep-instellingen/[id].tsx`,
  `AlmaToday.tsx`, `homeLayout.ts`.
- **Demo-account**: heeft nu ook de groep Vrienden, en de ranglijst, het eiland en de cijfers van een
  groepsgenoot werken er; tot dan viel het scherm van een groep daar om.
- **Getest** in een browser met de echte schermen (react-native-web, demo-account) op 390x844: Home met het
  blad van de Alma's, de groep Vrienden, een gewone groep en de instellingen. Op een toestel nog niet gezien.

## 26 december 2026: Mijn Leuven terwijl je teller loopt

- **Wat**: onder de werf staat nu ook een rij Mijn Leuven, onder die van je groep. Tot dan kon je er
  enkel heen zonder lopende teller. Op burgieclan stond de tegel er al altijd.
- **Waar**: `footer` van `BlokBezig` in `BlokkenView.tsx`.

## 28 december 2026: vuurwerk op oudejaarsnacht

- **Wat**: een halfuur vuurwerk vanaf middernacht boven elk eiland en boven de werf, met aftellen, het jaar
  in vonken en licht op de daken. Wie minder beweging vraagt, krijgt een stil beeld. Wie om middernacht
  blokte, krijgt de vuurwerkhoed voor zijn figuur en zet hem met één tik op; wie nog geen figuur had, heeft
  er dan een.
- **Waar**: `vuurwerk.ts`, `middernacht.ts`, `Middernacht.tsx`, `BlokNieuwjaar.tsx`, `BlokEiland.tsx`,
  `BlokBezig.tsx`, de hoed in `src/avatar/stukken/hoofd.ts`. Enkel JavaScript en assets.
- **Volgorde**: eerst de site, want die geeft de hoed; het vuurwerk zelf heeft de site niet nodig.
- **Getest** in een browser met de echte schermen en de echte routes van de site (react-native-web): over
  middernacht op een open scherm, in drie tijdzones, met een klok die een uur achter, twintig minuten voor of
  drie jaar fout staat, het einde om 00:30, 273 gebouwen, de drie thema's en minder beweging. Op een toestel
  nog niet gezien.

## 28 december 2026: "Wat vroegen ze?"

- **Wat**: een uur na je examen vraagt de app welke vragen je nog weet. Je typt ze in, ze komen bij de
  examenvragen van dat vak op Burgieclan, en je krijgt een keer per examen 12 bakstenen.
- **Waar**: `src/screens/examenvragen/[id].tsx`, `src/examRecall.ts`, `ExamRecallCard.tsx` (Home),
  `BakstenenStapel.tsx`; de regels in `studyExamRecall.ts` op de site, het toevoegen in de levende
  reconstructie op Burgieclan (`ExamRecall`, en `/append` op de collab-server).
- **Volgorde**: Burgieclan, dan de site (met migratie), dan de app. Een app zonder deze update kent het scherm
  achter de melding niet, dus publiceer ze voor de eerste examens.
- **Getest** in een browser met de echte schermen (react-native-web), in de drie thema's, in beide talen, van
  375 tot 1180 breed. Op een toestel nog niet gezien.

## 28 december 2026: Blok Wrapped

- **Wat**: na je laatste examen je blok als verhaal over het hele scherm, met een beeld (1080 op 1920)
  en een filmpje (576 op 1024, een kwart minuut) om te delen. Op Home tot je de laatste kaart zag, en zes weken op
  Mijn Leuven. Geen melding en niets op Blokken.
- **Geen GIF**: Instagram neemt die niet uit je foto's. De app schrijft daarom zelf een MP4, in
  JavaScript en zonder native module; hetzelfde bestand op een telefoon, app.vtk.be en Burgieclan.
- **Waar**: `src/blokken/wrapped/`, `BlokWrapped.tsx`, `ExamsCard.tsx`, `leuven.tsx`. Op de site
  `studyWrapped.ts` en `studyWrappedReady.ts`; op Burgieclan `WrappedStory.tsx`.
- **Getest** in Chrome met de echte schermen (react-native-web, demo-account), elke kaart midden in haar
  beweging, van 1 tot 400 gebouwen, in de drie thema's en twee talen. Het filmpje speelt in ffmpeg,
  QuickTime (AVFoundation) en VideoToolbox. **Nog niet op een toestel**: hoelang het maken duurt op een
  oudere telefoon, en delen naar Instagram en WhatsApp.
- **Na een onafhankelijke test**: terug op de eerste kaart begint opnieuw, omlaag vegen sluit, bewaarde
  cijfers van een vorige blok komen niet in beeld, en delen kan maar een keer tegelijk. Het filmpje werd
  kleiner (was 720 op 1280), begint met je volle beeld, heeft om de twee seconden een sleutelbeeld en
  vraagt zonder JIT ongeveer de helft van het werk; het wordt al gemaakt terwijl het verhaal loopt.

## 29 december 2026: Spelen, een straf per spel en een grotere geheugenchip

- **Straf per spel**: in elk spel van een minuut kostte een fout drie seconden. Bij Logica (twee knoppen) haalde
  blind tikken daarmee vijftien juiste, meer dan wie nadacht: 52 van de 146 scores die week waren hoger dan twaalf.
  Nu gaat het van 3 seconden (Elementen, Grafieken) tot 10 (Reacties) en 20 (Logica), geijkt op de mediaan per spel.
  De uitleg en de speelbalk tonen het juiste aantal, en `spel:check` speelt elk spel blind.
- **Geheugenchip**: na 22 rondes wordt de chip zes op zes in plaats van vol; het einde is nu ronde 33.

## 29 december 2026: een uitgelicht spel onder Almadle

- **Wat**: één kaart voor een spel op een eigen adres, op Home en onder Spelen; als eerste Angela Unleashed.
- **Waar**: `FeaturedCard` in `SpelCards.tsx`, `featured` in `GET /spel`. Aan of uit en alles wat erop staat:
  Admin › Website › App › Spelletjes. Een volgend spel vraagt geen update van de app.
- **Volgorde**: eerst de site, dan de app. Zonder `featured` in het antwoord staat er niets.

## 29 december 2026: gepord, en dan de kat

- **Wat**: wie op de melding van een por tikt, ziet eerst "Lock in bro" over het hele scherm (`LockIn.tsx`), en na een
  tik Blokken. Enkel bij een por, niet bij aanmoedigen of een vraag om pauze.
- **Hoe**: vtk.be zet `por=1` in het pad van de melding (`nudgeMessage`), `app/_layout.tsx` leest dat. Een oudere app
  negeert het. Burgieclan en app.vtk.be krijgen geen meldingen, dus daar verandert niets.

## 29 december 2026: negentien nieuwe spelletjes, en alles in blokjes

De gebruiker koos uit 22 voorstellen (https://claude.ai/artifact/Xfjc2eLfuhg32Ge8qDtZ2o) en keurde alle
bestaande in de nieuwe vorm goed (https://claude.ai/artifact/3einfq6J37uSTS6KMK8d2K).

- **Nieuw**: Douanecontrole, Puzzelstuk, Vlaggenverf, Op een rij, Echt of zever, Een pintje, Pixelvlag, Duim
  omhoog, Zo ver mogelijk, Volle lift, Land zoekt lief, Diepboren, Stad land pint, De top 10, Kliekjes,
  Kroegentocht, Eerlijk delen, De buitenwipper en Natte vinger. Allemaal in de rotatie, geen enkel elke dag.
- **Niet gekozen**: Belgies, het papieren vliegtuig en de brug. Niet opnieuw voorstellen.
- **Alles in blokjes**: de 31 bestaande spelletjes, de quiz en Almadle hebben dezelfde regels, zaadjes en
  scores, maar voorwerpen en decors uit de voxels van Blokken. Alle 52 omslagen zijn nieuw.
- **Quiz**: een fout zegt nu duidelijk dat het fout is. **Almadle**: rustig, met de foto groot en zonder
  achtergrond in pixels.
- **Duim omhoog**: per rit is er een land dicht dat op de kortste weg ligt, dus je moet errond.
- **Rotatie**: hoogstens een rekenspel per beurt (op de site, `lib/spel/lineup.ts`).
- **Bronnen**: BACI (uitvoer), Wereldbank, Natural Earth, GeoNames, OpenStreetMap (Leuven), flag-icons.

## 29 december 2026: elke melding naar het juiste scherm, de bib in een sluitingsweek, een potlood bij de Alma

- **Meldingen**: puin opent dat gebouw op je eiland met de karren die er nog liggen, een bezoekje het blad met de
  bezoekjes, een uitdaging dat spel, een broodje of shift die dag, een succeswens en de bus "Voor jou" op Home. De
  vraag om pauze ging al naar haar eigen scherm (wie komt er al, en "Ik kom eraan!", een halfuur lang), maar de tekst
  klonk alsof de tik zelf het antwoord was; nu staat er "Kijk wie er allemaal komt." De paden staan op de site.
- **Bib**: tussen kerst en nieuw geeft KU Leuven geen uren, en de app noemde de eerste dag die ze wel kende "Vandaag".
  Nu lopen de dagen vanaf vandaag, met "gesloten" waar niets staat, en zegt de regel "Gesloten tot ma 4 jan 08:00".
- **Alma op Home**: een potlood in plaats van het woord "Aanpassen".
- **Burgieclan** krijgt geen meldingen, dus daar verandert niets.

## 2 januari 2027: Heel Leuven

- **Een eiland van iedereen**, elke dag opnieuw: elk gebouw dat vandaag ergens bij VTK gebouwd wordt, met enkel
  initialen. Een rij op Blokken opent het; over het hele scherm zoom je in tot op een gebouw. Het bestuur zet het
  tijdelijk aan in de admin, en het staat standaard uit. Het ontwerp staat in
  `docs/superpowers/specs/2027-01-02-heel-leuven-design.md`.
- **Nooit gesplitst**: er zijn plannen van 800 en 1600 percelen bij. Nagekeken op het web met 0, 143, 400, 800 en 1600
  gebouwen; op een echte telefoon moet het nog bekeken worden.
- **Burgieclan** heeft hetzelfde eiland op `/blokken/heel-leuven`.
