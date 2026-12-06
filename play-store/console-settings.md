# Google Play Console Settings (Web-UI-Only Single Source of Truth)

Google Play Developer API v3 does not expose write endpoints for the policy and compliance sections below. Edit this file in git whenever declarations change, and mirror any edits manually in the Play Console Web UI under **Monitor and improve > Policy and programs > App content** (or the paths noted below).

- **Package name**: `be.vtk.app`
- **Organization account**: VTK IT (Vlaamse Technische Kring vzw)
- **Upload Key SHA-1**: stored in GitHub Repository Variable `ANDROID_UPLOAD_KEY_SHA1` (must match Play Console -> *Test and release > Setup > App signing > Upload key certificate*)
- **Countries / regions**: Belgium, Netherlands
- **App category**: Education (App, Free)

---

## 1. Privacy Policy

- **Play Console path**: `App content > Privacy policy`
- **URL**: `https://vtk.be/privacy` (HTTP 200 without auth/JS; English version at `https://vtk.be/en/privacy`; names Vlaamse Technische Kring, Studentenwijk Arenberg 6/1, 3001 Heverlee, Belgium, contact `it@vtk.be`)
- **Support URL**: `https://vtk.be/contact` (HTTP 200)
- **Account deletion URL**: `https://vtk.be/account#privacy` (also linked directly in-app under **More > Profile > Delete account**)

---

## 2. App Access

- **Play Console path**: `App content > App access`
- **Selection**: `All or some functionality in my app is restricted` -> **Add instructions**
- **Name**: `Demo account`
- **Username / email**: `demo@vtk.be`
- **Password**: `demo`
- **Any other information** (strictly <= 500 characters; validated automatically in CI):

<!-- APP_ACCESS_START -->
```text
VTK is the companion app for KU Leuven engineering students. Most students sign in with KU Leuven SSO (requires a university account and 2FA).

To review without a university account:
1. Choose English on launch.
2. Tap More (bottom right), then tap "Not logged in" at the top.
3. Under "Demo account", enter demo@vtk.be and password demo, then tap "Log in".

This opens an isolated sandbox with sample timetable, tickets, sandwiches, study tracker, courses, shifts, and profile.
```
<!-- APP_ACCESS_END -->

---

## 3. Ads & Advertising ID

- **Play Console path**: `App content > Ads`
  - Does your app contain ads? **No**
- **Play Console path**: `App content > Advertising ID`
  - Does your app use advertising ID? **No** (no ad SDKs; `com.google.android.gms.permission.AD_ID` is not declared)

---

## 4. Target Audience & Content

- **Play Console path**: `App content > Target audience and content`
- **Target age group**: **18 and over** (university engineering students only; never select under 13)
- **Store listing appeal to children**: **No**

---

## 5. Content Rating (IARC)

- **Play Console path**: `App content > Content rating`
- **Email address**: `it@vtk.be`
- **Category**: **All Other App Types** (Utility, Productivity, Communication, or Other)
- **Questionnaire answers**:
  - Violence, sexuality, profanity, fear/horror, gambling: **No**
  - Controlled substances / alcohol references: **Yes (infrequent/mild references)** (student association social events such as cantuses and the student bar `'t ElixIr` are listed on the calendar; no alcohol is sold in the app)
  - User interaction / UGC: **Yes** (students can join study groups by invite code, share timetables with friends, and see display names in group leaderboards; no public chat or photo uploads)
  - Shares user's current physical location with other users: **No** (foreground location stays on-device)
  - Allows users to purchase digital goods: **No** (tickets are for physical events paid via Mollie; sandwiches and course books are physical goods paid at pickup or web checkout)

---

## 6. Financial, Health, News, Government & Sensitive Declarations

- **Play Console path**: `App content > Financial features`
  - Selection: **My app doesn't provide any financial features**
- **Play Console path**: `App content > Health apps`
  - Selection: **My app does not have any health features**
- **Play Console path**: `App content > News apps`
  - Selection: **No**
- **Play Console path**: `App content > Government apps`
  - Selection: **No**

---

## 7. Location Permissions (Branch B: Foreground-Only)

- **Manifest permissions**: `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` only (`ACCESS_BACKGROUND_LOCATION` is explicitly stripped via `tools:node="remove"` / `android.blockedPermissions`; no `android.hardware.location*` required feature).
- **Play Console path**: `App content > Sensitive permissions and APIs > Location permissions`
  - **Precise location (`ACCESS_FINE_LOCATION`) feature**: **Navigation** (on-campus pedestrian walking routes in `Lokalen` from "From here" to densely packed KU Leuven Arenberg Campus buildings 20 to 150 m apart, computed 100% on-device against a cached campus footpath graph; `ACCESS_COARSE_LOCATION`'s 1 to 3 km radius is larger than the entire campus).
  - **Background location**: Not declared and not required.
  - **Prominent disclosure & just-in-time request**: Location is never requested at launch or login. In **Rooms** (`Lokalen`), tapping *"From here"* checks device Location services first, displays a plain-language in-app disclosure explaining that foreground location is used solely on-device to draw a walking route on Arenberg campus and is never stored or sent to a server, and only then requests OS foreground permission.
  - **Graceful degradation when Location is OFF or denied**: Shows a non-blocking inline notice with a shortcut to Android Location Settings (`ACTION_LOCATION_SOURCE_SETTINGS`) and a Retry button, while keeping the bus-stop walking route and external Maps handoff fully usable.

---

## 8. Foreground Service Permissions (`FocusService` in `modules/vtk-focus`)

- **Play Console path**: `App content > Foreground service permissions`
- **Declared type**: `specialUse` (`android.permission.FOREGROUND_SERVICE_SPECIAL_USE`)
- **Task selection**: **Other**
- **Subtype property in manifest**: `Study timer started by the user: keeps other apps locked until the user pauses or stops the timer.`
- **Explanation for Play Console**:
  - Used strictly when a student opts into the focus lock during an active Study Together (`Blokken`) timer session.
  - Keeps a persistent notification visible showing the running study timer, checks foreground app every 1 s (5 s screen off) via `UsageStatsManager` to show the focus shield overlay immediately on blocked apps (WorkManager/JobScheduler 15-minute deferrable jobs cannot enforce a live app lock), and stops automatically when the user pauses/stops the timer or when `closesAt` is reached.
  - Uses `PACKAGE_USAGE_STATS` and `SYSTEM_ALERT_WINDOW` (both explicitly granted by the user in Android Settings); does **not** use AccessibilityService and does **not** declare `QUERY_ALL_PACKAGES`.
  - **Demo video**: Required by Play Console for `FOREGROUND_SERVICE_SPECIAL_USE`; record starting a Study Together session with App Lock enabled, pulling down the shade to show the persistent notification, opening a blocked app to trigger the VTK shield overlay, returning to VTK, and stopping the timer to dismiss the service.

---

## 9. Existing Upload Keystore & Upload Key Reset Workflow

Play Console expects the Upload Key certificate SHA-1 shown under **Test and release > Setup > App signing > Upload key certificate** (store that value in GitHub Repository Variable `ANDROID_UPLOAD_KEY_SHA1` so CI enforces an exact match before uploading).

### Option A: Export existing upload keystore from EAS (preferred, zero downtime)

Because previous builds (`1.2.0` .. `1.3.1`, versionCode up to 14) were built with EAS, EAS likely holds the existing upload keystore:

1. Run `npx eas-cli@latest credentials --platform android` -> select `production` -> **Keystore: Manage everything needed to build your project** -> **Download existing keystore** (also note the Keystore password, Key alias, and Key password shown in EAS).
2. Verify the downloaded keystore SHA-1 matches Play Console before adding it to GitHub Secrets:
   ```sh
   keytool -list -v -keystore upload.keystore -alias "<ALIAS>" | grep SHA1
   ```
   It MUST match the Upload key certificate SHA-1 shown in Play Console.
3. Base64-encode (`base64 -i upload.keystore | tr -d '\n'`) and store in GitHub Repository Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`), then securely delete the local keystore file.

### Option B: If the existing upload keystore cannot be recovered (Upload Key Reset)

Never create a new package ID (`be.vtk.app` stays permanent because Play App Signing holds the production signing key). Instead, reset the upload key in Play Console:

1. Generate a fresh upload keystore locally (never commit it):
   ```sh
   keytool -genkeypair -v -storetype PKCS12 -keystore vtk-upload.keystore \
     -alias vtk-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Export its PEM public certificate:
   ```sh
   keytool -export -rfc -keystore vtk-upload.keystore -alias vtk-upload -file upload_certificate.pem
   ```
3. In Google Play Console (**Account owner**): go to **Test and release > Setup > App signing > Upload key certificate > Request upload key reset**.
4. Select the reason (e.g. *I lost my upload key* or *Migrating away from managed CI keystore*), upload `upload_certificate.pem`, and submit.
5. Google approves the reset (usually within 48 hours and activates on the stated date). Update GitHub Secrets (`ANDROID_KEYSTORE_*`) and Repository Variable `ANDROID_UPLOAD_KEY_SHA1` to the new SHA-1, then run `Android Release (Google Play)`.
