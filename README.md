# Lets Farm

An offline-first Android app that helps beginners, students, families and small farmers plan, grow, track and learn about crops.

- **App name:** Lets Farm
- **Package ID:** `com.letsfarm.app`
- **Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Capacitor 9, Dexie (IndexedDB)
- **Works fully offline.** No account, backend, cloud, ads, analytics or tracking. Everything stays on the phone.

---

## 1. Requirements

| Tool | Version |
| --- | --- |
| Node.js | **24 or newer** (the Capacitor 9 CLI refuses older versions) |
| Android Studio | A current stable release (with Android SDK Platform 37) |
| JDK | 21 (the one bundled with Android Studio is fine) |

## 2. First-time setup

```bash
npm install          # install dependencies
npm run dev          # optional: try the app in a browser at http://localhost:5173
npm test             # 35 unit tests (calculators, content checks, database logic)
npm run typecheck    # TypeScript check
```

## 3. Run on Android

```bash
npm run cap:sync     # builds the web app into dist/ and copies it into android/
npm run cap:open     # opens the android/ folder in Android Studio
```

In Android Studio, wait for Gradle sync to finish, pick a device or emulator and press **Run ▶**.

> Run `npm run cap:sync` again every time you change code under `src/`, before building in Android Studio.

## 4. Build a debug APK

From Android Studio: **Build → Generate App Bundles or APKs → Generate APKs**.

Or from a terminal:

```bash
npm run cap:sync
cd android
./gradlew assembleDebug          # Windows: gradlew.bat assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to a phone and install it (allow "install unknown apps" for your file manager).

## 5. Create a release signing key (once)

```bash
keytool -genkeypair -v -keystore lets-farm-release.jks -alias letsfarm \
  -keyalg RSA -keysize 2048 -validity 10000
```

Keep the `.jks` file and its passwords safe and backed up: you need the **same key for every future update**.

Then copy `android/keystore.properties.example` to `android/keystore.properties` and fill in the values. Both files are git-ignored. The `storeFile` path is relative to the `android/` folder (the example points to the project root).

## 6. Build a release APK

```bash
npm run cap:sync
cd android
./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk` (signed when `keystore.properties` exists; otherwise `app-release-unsigned.apk`).

Android Studio alternative: **Build → Generate Signed App Bundle or APK → APK**, then choose your keystore.

## 7. Build an Android App Bundle (AAB) for Google Play

```bash
npm run cap:sync
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`. Upload it in Play Console. Before each new upload, raise `versionCode` (and `versionName`) in `android/app/build.gradle`.

---

## Feature summary

**Home** — greeting with your name, a daily inspiration line, farm stats, today's tasks and overdue items, plants that need attention, recent activity, a featured crop, quick actions, small optional daily challenges and a "Your Farming Journey" level card.

**Explore** — 38 crops in 8 categories (vegetables, leafy greens, herbs & spices, root crops, fruits, rice & staples, flowers, other plants such as mushrooms and microgreens), with many Indonesian staples (cabai, kangkung, bayam, sawi, kemangi, singkong, padi, jagung, kedelai, telang…). Search, difficulty filter, favourites, recently viewed, detailed pages (sunlight, water, soil, spacing, days to harvest, season, steps, common problems, harvest tips), and your own custom crops.

**My Farm** — multiple projects (garden, balcony, field, hydroponic, school, community…), each with a dashboard: plantings, tasks, harvests, finance and journal entries for that project.

**Plant growth tracker** — 8 stages (seed → germination → seedling → vegetative → flowering → fruiting → harvesting → finished) adapted per crop (leafy crops skip flowering/fruiting), suggested stage by age with manual override, height, observations, health status, photos, plant losses, harvest records, full history and a visual timeline.

**Tasks** — today / upcoming / overdue / completed, 10 task types, priorities, repeat (daily, every 2 or 3 days, weekly), optional reminders through local notifications, a master switch in Settings.

**Learn** — 31 lessons in 6 categories, reading time, progress (not started / reading / completed), bookmarks.

**Challenges, achievements and levels** — XP comes only from real activity (with daily caps so it cannot be farmed), 13 badges, daily/weekly/milestone challenges. No streak penalties, no leaderboards.

**Journal** — notes, observations, problems, successes and weather, with photos, search, filters and a timeline.

**Finance** — expenses (start-up investments vs running costs) and revenue, IDR by default (currency can be changed), category breakdown, per-project summaries, a clear "how the net result is calculated" box, and CSV export. Recorded figures and estimates are always labelled differently.

**Harvests** — units kg, g, pieces, bunch, litre or custom; quality; quantity sold and price. Sales automatically create a linked revenue entry.

**Offline tools (7)** — seed quantity, plant spacing, harvest date, fertilizer, farming cost, profitability (e.g. Rp 500.000 investment + Rp 300.000 expenses, Rp 1.000.000 revenue → Rp 200.000 net) and a watering log. Each tool shows its assumptions.

**Inspiration** — practical tips and three short stories that are clearly labelled as fictional.

**Profile & Settings** — no registration; optional name. Light / dark / system theme, currency, reminders, JSON backup & restore (validated, merge or replace, with confirmation), CSV export, reset with typed confirmation, privacy notes.

## Privacy and permissions

| Permission | Why |
| --- | --- |
| `POST_NOTIFICATIONS` | Task reminders. Asked only when you turn on a reminder. |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` | Keep scheduled reminders after a phone restart (added by the notifications plugin). |
| `INTERNET` | Required by Capacitor's WebView bridge. The app loads only local files and makes no network requests; the Content-Security-Policy only allows connections to the app itself. |

`SCHEDULE_EXACT_ALARM` is removed on purpose. Photos are picked through the system photo picker, so **no camera or storage permission** is requested. Android cloud backup of app data is disabled (only device-to-device transfer is allowed); use **Settings → Backup & restore** to move data.

## Project structure

```
src/
  App.tsx            routing, Android back button, start-up
  db/                Dexie schema, types, data operations (repo.ts), seeding
  content/           crops, lessons, inspiration (offline content)
  lib/               dates, settings, progress/XP, notifications, finance, calculators, backup, files, photos, theme
  components/        UI kit, sheets, toasts, crop art, photo picker, bottom nav
  forms/             task, project, planting, growth, harvest, finance, journal, custom crop forms
  screens/           one file per screen
tests/               unit tests (vitest + fake-indexeddb)
android/             native Android project (icons, splash, manifest, signing)
```

## Testing scenarios (manual)

1. Fresh install: onboarding shows 3 screens, Skip works, name is optional.
2. Create a project → add a planting (e.g. chili) → update stage, add an observation with a photo, record a loss.
3. Add a repeating watering task with a reminder; allow notifications; set the time 2 minutes ahead and lock the phone. Mark done and check the next occurrence appears.
4. Record a harvest with a sale → check Harvests stats, Finance revenue and the planting stage.
5. Add expenses (one marked as start-up investment) → check the net result and breakdown; export CSV.
6. Complete a lesson, favourite crops, write a journal entry → check XP, challenges and badges.
7. Settings → export backup; reset the app; import the backup (replace) → all data returns.
8. Switch dark mode; rotate/resize; open the keyboard on forms (fields stay visible).
9. Android back button: closes sheets first, then goes back, then exits from Home.
10. Airplane mode: everything still works.

## Known limitations

- **Reminders are inexact**: Android may deliver them a few minutes late to save battery (exact alarms would need an extra special permission). Some phone makers' battery savers can delay them further.
- **No cloud sync or multi-device use.** Data lives in the app's IndexedDB. Uninstalling the app or clearing its data deletes everything, so export backups regularly.
- **Photos are stored in the app's database** (compressed to max 1280 px). Many photos make backups larger.
- **Crop and lesson information is general guidance** for tropical/Indonesian conditions; local varieties, soil and weather differ. Check with local extension officers (penyuluh pertanian) for specific advice. Calculator results are estimates.
- **English only** for now.
- Android Lint in AGP 9.4.1 crashes with an internal error on this project (`Index 44 out of bounds`); this is a lint tool issue and does not affect `assembleDebug`, `assembleRelease` or `bundleRelease`.

## Regenerating icons

Launcher icons, adaptive icon layers and splash images under `android/app/src/main/res` were generated from `public/icon.svg`. To replace them, use Android Studio's **Image Asset** tool (right-click `res` → New → Image Asset) or `npx @capacitor/assets generate --android`.
