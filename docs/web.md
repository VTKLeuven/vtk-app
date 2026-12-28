# De webversie (app.vtk.be)

Sinds december 2026 draait de app ook in de browser, op **app.vtk.be**: dezelfde
code, via react-native-web, als statische site. Alles wat de app doet, staat erin,
behalve wat enkel een telefoon kan: pushberichten en lokale meldingen, het slot op
andere apps, de widgets, Apple Wallet en de camera van de scanner. Op een breed
scherm (vanaf 768 punten) krijgt ze een eigen vorm: de tabs als zijbalk links en de
inhoud als kolom in het midden. Dat is ook de vorm voor een tablet (zie onderaan).

## Draaien en bouwen

```
node scripts/web.mjs          # Metro voor het web plus een proxy op http://localhost:8090
node scripts/web.mjs build    # een statische build in dist/web/
```

**Bewust geen npm-scripts en geen `web` in `app.json`.** Beide zitten in de
fingerprint van de native builds (`packageJson:scripts` en `expoConfig`). Een
`web`-sleutel of een script `web` gaf iOS en Android een andere runtime dan de
builds in de stores, en dan komt geen enkele productie-update nog aan. Daarom zet
`VTK_WEB=1` het platform `web` aan in `app.config.ts`, en zet het script ook
`EXPO_NO_WEB_SETUP=1`, omdat de CLI anders rechtstreeks in `app.json` kijkt. De
map `public/`, `metro.config.js` en een JS-dependency (`react-native-web`) zitten
niet in de fingerprint. Na een wijziging hier: meet de fingerprint opnieuw
(`APP_VARIANT=production VTK_FAMILY_CONTROLS=1 npx expo-updates runtimeversion:resolve --platform ios`
en `android`) en vergelijk met `main`.

Lokaal gaat `/api` naar https://vtk.be (of `VTK_API_URL`). Met een echt account
inloggen lukt zo niet, want het cookie hoort bij `.vtk.be`; gebruik het
demo-account (`demo@vtk.be` / `demo`) of een lokale site.

## Hoe het met de site praat

**Eén origin.** Caddy serveert op app.vtk.be de map `dist/web` en zet `/api/*`
door naar de container van vtk-website-new. Zo is elke aanvraag same-origin: geen
CORS, geen preflight. `apiOrigin()` in `src/api/client.ts` is op het web daarom
`''`.

**Inloggen** gaat naar `vtk.be/inloggen?next=https://app.vtk.be/`. Het cookie van
better-auth staat op `.vtk.be` (`crossSubDomainCookies`), dus het reist mee naar
app.vtk.be; `isSafeRedirectUrl` laat een `next` op `*.vtk.be` toe en
`trustedOrigins` bevat `https://*.vtk.be` (nodig voor afmelden, een POST naar
`/api/auth/better/sign-out`). Het toegangscookie van een ticketbestelling krijgt
`.vtk.be` als domein op een subdomein (`orderAccessCookieDomain`).

**Betalen en de poorten** (onboarding) openen in een nieuw tabblad
(`WebFlow.web.tsx`); komt het tabblad van de app terug in beeld, dan gaat de flow
verder. Een onderdeel van de admin (`web.tsx`) opent ook in een nieuw tabblad.

**Bronnen zonder CORS.** almadle.be en career.vtk.be (de Wegwijzer) laten geen
aanvraag vanuit een andere origin toe. Op het web gaan die via app.vtk.be zelf:
`/ext/almadle` en `/ext/career` (`externalOrigin` in `src/layout.ts`). iRail laat
CORS toe; De Lijn en de Alma lopen al via vtk.be.

## Wat er anders is op het web

Metro kiest op het web vanzelf een bestand `x.web.ts(x)` naast `x.ts(x)`. Voor een
pakket zet `metro.config.js` een eigen module in de plaats (`WEB_SHIMS`, enkel op
het web).

| Bestand | Wat |
|---|---|
| `src/storage.web.ts`, `src/scanner/storage.web.ts` | voorkeuren, leescache en de wachtrij van de scanner in `localStorage` (`vtk:pref:`, `vtk:cache:`), want `expo-sqlite` heeft op het web een wasm-module die de export niet haalt |
| `src/web/root.web.tsx` | `Alert.alert` als venster (react-native-web doet daar niets mee), in een `Modal` zodat het ook boven een ander volledig scherm ligt, en `Share.share` via `navigator.share` of het klembord; de rand rond het vlak waarin je typt (geef een `TextInput` dus zelf geen `outline`) |
| `src/web/notifications.ts` | `expo-notifications`: toestemming altijd geweigerd, niets gepland |
| `src/web/webBrowser.ts` | `expo-web-browser`: een nieuw tabblad |
| `src/deviceCalendar.web.ts` | "In agenda" wordt een `.ics`-bestand met een herinnering |
| `src/savePhoto.web.ts` | een foto downloaden, of delen met `navigator.share` |
| `src/components/WebFlow.web.tsx` | betalen en de poorten in een nieuw tabblad |
| `src/screens/web.web.tsx`, `pdf.web.tsx` | een adminpagina in een nieuw tabblad, een document van Burgieclan in een `<iframe>` |

**Het einde van een veeg komt in de browser niet**: `onMomentumScrollEnd` en
`onScrollBeginDrag` zwijgen daar. Kiest een rij iets door te vegen, geef dan ook
`useWebScrollRest` (`src/webScroll.ts`) mee aan `onScroll`.

**`Alert.alert` gewoon blijven gebruiken**: op het web wordt het vanzelf een venster
in de stijl van de app.

## Breed scherm

`src/layout.ts`:

- `useWide()`: vanaf `WIDE_MIN` (768) punten breed. Dan staan de tabs als zijbalk
  links (`SideBar` in `TabBar.tsx`, een los navy paneel met Zoeken, de tabs, je
  snelkoppelingen van Home en je profiel; met tekst vanaf 1100), en is de inhoud een
  kolom van hoogstens `CONTENT_MAX` (1120) in het midden (`sceneStyle` in
  `app/(tabs)/_layout.tsx`).
- **`useScreenSize()` en niet `useWindowDimensions()`** voor alles wat zich naar de
  breedte schikt: het geeft de breedte van de kolom, niet die van het venster. Een
  modal over het hele scherm (de fotoviewer, het eiland in het groot) houdt
  `useWindowDimensions`.
- **De kop is er navy en nooit geel** (`BIG_SCREEN` in `src/theme/mode.ts`): naast de navy
  zijbalk vloekte geel. Je kiest er tussen navy en donker; op een telefoon blijft geel de standaard.
- `useHeadFrame()`: breed is de gele kop een afgeronde kaart met wat lucht rond,
  in plaats van een vlak tot tegen de rand.
- Een blad (`SlideSheet`) is breed een venster in het midden, hoogstens 560 breed,
  en Escape sluit het.
- Home heeft vanaf `TWO_COLUMNS_MIN` (880) twee kolommen: links je lessen, Voor jou
  en de aankondiging, rechts de Alma, Spelen en Snel naar.
  In de gele kop staan de dagen dan links en het evenement rechts.
- Tabbladen, segmenten en de grote knop van Blokken worden breed hoogstens 480 punten:
  uitgerekt over de hele kolom lazen ze als banners en niet als knoppen.

## Uitrollen

`.github/workflows/web.yml` bouwt bij elke push naar `main` en zet `dist/web` met
rsync op Liv, in `/srv/app.vtk.be` (enkel als het geheim `WEB_SSH_KEY` bestaat).
Caddy op Liv:

```
app.vtk.be {
	encode zstd gzip

	# De site: same-origin, dus geen CORS en het cookie van .vtk.be reist mee.
	handle /api/* {
		reverse_proxy 127.0.0.1:3011
	}
	# Bronnen die geen CORS toelaten (externalOrigin in src/layout.ts).
	handle_path /ext/almadle/* {
		reverse_proxy https://almadle.be {
			header_up Host almadle.be
			header_up -Origin
			header_up -Cookie
		}
	}
	handle_path /ext/career/* {
		reverse_proxy https://www.career.vtk.be {
			header_up Host www.career.vtk.be
			header_up -Origin
			header_up -Cookie
		}
	}

	handle {
		root * /srv/app.vtk.be
		# Een bestand met een hash in de naam verandert nooit.
		@hashed path /_expo/static/*
		header @hashed Cache-Control "public, max-age=31536000, immutable"
		@html path / /index.html
		header @html Cache-Control "no-cache"
		# Elk ander pad is een scherm van de app (expo-router).
		try_files {path} /index.html
		file_server
	}
}
```

`127.0.0.1:3011` is de poort van de container `web` (`infra/docker-compose.yml` op
de site); draait Caddy zelf in een container, gebruik dan hetzelfde adres als in
het blok van vtk.be. De bundel is groot (zo'n 4,8 MB gzip, vooral de tekeningen van
de pixelstad en het liederboek), maar met een hash in de naam laadt een browser hem
één keer per versie.

## Tablet

De brede vorm werkt op elke breedte vanaf 768, dus ook op een tablet. Op Android
komt ze met een gewone EAS Update, maar de oriëntatie staat vast op portrait. Op
een iPad draait de app vandaag als iPhone-app (`supportsTablet` staat uit). Dat
aanzetten, en liggend toelaten, verandert `app.json` en dus de fingerprint: dat
vraagt een nieuwe store-build, schermafbeeldingen voor de iPad in de App Store, en
een bewuste keuze. Niet en passant doen.
