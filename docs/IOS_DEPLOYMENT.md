# iOS Deployment — Dev Build → TestFlight

Step-by-step path from local testing to TestFlight, matching this project's actual current setup:

- Bundle identifier: `com.mjconroy03.timelinetunes` (set in `app.json`)
- EAS project already linked (`extra.eas.projectId` in `app.json`)
- `eas.json` already has `development` / `preview` / `production` build profiles
- Apple Developer Program: already enrolled ($99/yr, paid)
- A development build has already been created for iOS

## 0. One-time setup (mostly already done)

- [x] Apple Developer Program membership
- [x] `eas-cli` installed and logged in (`npx eas whoami` should print your account)
- [x] `app.json` has a real `ios.bundleIdentifier`
- [x] `eas.json` build profiles exist

If `npx eas whoami` ever fails, run `npx eas login`.

## 1. Development build (local testing, no App Store involved)

This is what you already built. It replaces Expo Go entirely for this project — once it's installed on your phone, you never need Expo Go again here.

```
npx eas build --platform ios --profile development
```

- Installs like a normal app (via the QR code / link EAS gives you at the end, using Apple's ad hoc distribution under the hood).
- To use it: run `npx expo start` and open **your dev build app** on the phone (not Expo Go) — it connects to the same Metro server.
- Rebuild only when you change **native** config (new native module, `app.json` native settings, icons, permissions). Pure JS/TS changes just hot-reload like normal — no rebuild needed.
- New devices need their UDID registered before they can install an internal-distribution build:
  ```
  npx eas device:create
  ```
  (EAS gives you a link to open on the *new* device to register it, then you rebuild once so that device is included in the provisioning profile.)

## 2. Preview build (optional — wider internal testing, still no App Store)

Same idea as development, but a release-configured build (no dev menu, no Metro connection needed) for handing to testers who just want to *play the game*, not develop against it.

```
npx eas build --platform ios --profile preview
```

Distributed the same way (internal distribution / registered devices) — good for a quick "try this build" with Will before you bother with TestFlight.

## 3. Register the app in App Store Connect (one-time, needed before TestFlight)

1. **Register the Bundle ID** (skip if already done): [Apple Developer → Certificates, IDs & Profiles → Identifiers](https://developer.apple.com/account/resources/identifiers/list) → "+" → App IDs → enter `com.mjconroy03.timelinetunes`. EAS can also do this automatically during `eas build`/`eas submit` if it's missing — it'll prompt you.
2. **Create the App Store Connect record**: [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → My Apps → "+" → New App.
   - Platform: iOS
   - Name: "Timeline Tunes" (must be globally unique on the App Store — if taken, pick a variant)
   - Primary language: English
   - Bundle ID: select `com.mjconroy03.timelinetunes` from the dropdown (must already be registered per step above)
   - **SKU**: an arbitrary unique string *you* choose — not looked up anywhere, never shown to users, just Apple's internal reference for sales reports. Use `com.mjconroy03.timelinetunes` again, or `TIMELINETUNES001` — anything unique to your account.
   - User Access: Full Access (default, fine for a solo/small team)
3. Note the app's **Apple ID** shown on the App Information page (a numeric ID, e.g. `1234567890`) — this is `ascAppId`, needed for `eas submit` in step 5. Don't confuse it with the SKU; they're different fields.

## 4. Bump the version, then build

**Before every production build**, bump `"version"` in `app.json` (the `expo.version` field — this is what becomes the App Store–visible version / `CFBundleShortVersionString`). It's a manual step; nothing enforces it automatically, so it's easy to forget and end up with several TestFlight builds all labeled the same version.

The iOS **build number** (`CFBundleVersion`) is separate and *is* automatic — `eas.json` has `appVersionSource: "remote"` and the `production` profile has `autoIncrement: true`, so EAS bumps it on every production build without touching any file (you'll see `Incrementing buildNumber from N to N+1` in the build log). No action needed there.

`package.json`'s `version` field is never read by Expo/EAS/Apple — it's purely cosmetic. Keep it in sync with `app.json` anyway so the two files don't drift and mislead whoever's reading them next.

**Bump-size convention** (adjust to taste, but pick *something* before shipping):

- **Patch** (`1.0.1` → `1.0.2`): bug fixes, copy/UX tweaks, no new feature surface — the common case.
- **Minor** (`1.0.x` → `1.1.0`): new user-facing features (e.g. a new game mode, a new screen).
- **Major** (`1.x.x` → `2.0.0`): reserved for a genuinely breaking change or full redesign — rare, don't overthink this one until it's actually relevant.

```
npx eas build --platform ios --profile production
```

This produces a real App Store–signed `.ipa`. EAS handles the distribution certificate and provisioning profile automatically (it'll offer to generate them the first time — let it).

## 5. Submit to App Store Connect / TestFlight

```
npx eas submit --platform ios --profile production
```

First run will prompt for submission credentials. Two options:

- **Interactive Apple ID login** (simplest): EAS asks for your Apple ID email + an app-specific password (generate one at [appleid.apple.com](https://appleid.apple.com) → Sign-In and Security → App-Specific Passwords).
- **App Store Connect API Key** (recommended if you'll do this repeatedly / want non-interactive submits): App Store Connect → Users and Access → Integrations → App Store Connect API → "+" to generate a key, download the `.p8`, note the Key ID and Issuer ID. Then fill in `eas.json`:

  ```json
  "submit": {
    "production": {
      "ios": {
        "ascApiKeyPath": "./path/to/AuthKey_XXXXXXXXXX.p8",
        "ascApiKeyId": "XXXXXXXXXX",
        "ascApiKeyIssuerId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
      }
    }
  }
  ```
  (Don't commit the `.p8` file — add it to `.gitignore`.)

Once submitted, the build appears in App Store Connect under **TestFlight** after Apple finishes processing it (usually a few minutes to ~an hour) and passing automated compliance checks.

## 6. TestFlight testing

1. App Store Connect → your app → **TestFlight** tab.
2. Once the build shows as "Ready to Test", fill in **"What to Test"** notes.
3. **Internal testing** (fastest — no Apple review): add testers by Apple ID email under Internal Testing → up to 100 people, must be added as Users with a role on your App Store Connect team first (Users and Access → "+"). They get an email/TestFlight notification once you add the build.
4. **External testing** (optional, for testers outside your Apple team, up to 10,000) — this is the option for sharing with friends without adding each one individually or publishing to the App Store. Still TestFlight-only; the app never appears in App Store search/browsing.

   1. App Store Connect → your app → TestFlight → **External Testing** → create a new group (e.g. "Friends & Family") — separate from Internal Testing.
   2. Add your latest production build to that group.
   3. Fill in the group's **Test Information** — external groups require a beta app description and a feedback email (internal groups don't).
   4. Submit the group for **Beta App Review** (button on the group's page).
   5. Once approved, open the group's settings and toggle on **Public Link** — this generates a shareable URL. Anyone who opens it can install TestFlight (if needed) and self-enroll as a tester, with no per-person invite from you.

   **Review timing:** Apple doesn't publish an official turnaround SLA. Per their own docs, review is required for the *first* build added to a group; "subsequent builds may not require a full review," so later updates to an already-approved external group are typically much faster (often near-instant) — it's really only that first approval you're waiting on. ([TestFlight overview — App Store Connect Help](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/))

   **Build expiry:** each build (internal or external) expires from TestFlight 90 days after upload, so a public link will eventually need a fresh build pushed to keep working for long-running testing.

## 7. After the first release — OTA updates for JS-only changes

Once the app is out (TestFlight or full release), most day-to-day fixes (game logic, UI, anything not touching native code) can skip the rebuild/resubmit cycle entirely via `expo-updates`:

```
npx eas update --branch production
```

This pushes a JS bundle update that existing installs pick up on next launch — no new build, no App Store review. Only rebuild + resubmit when you change native config (new native module, permissions, icons, `app.json` native fields).

## 8. Full public release (when ready)

Once you're happy with TestFlight testing: App Store Connect → your app → **App Store** tab → fill out the store listing (screenshots, description, privacy info) → submit for review. This is the only step that goes through Apple's full app review (typically 1–3 days).

---

Android is out of scope for this doc — see `docs/PLAN.md` §8 for the two Android distribution options (Google Play Console vs. free APK sideload) when you're ready for that platform.
