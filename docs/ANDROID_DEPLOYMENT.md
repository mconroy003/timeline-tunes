# Android Deployment — Free APK Sideload

Companion to `docs/IOS_DEPLOYMENT.md`, but for Android's zero-cost path: build a signed `.apk` via EAS and hand it directly to testers — no Google Play Console account, no $25 fee. (That's a separate path if you want it later — see `docs/PLAN.md` §8.)

## 0. One-time setup (already done)

- [x] `android.package` set in `app.json` (`com.mjconroy03.timelinetunes`)
- [x] Android permissions + adaptive icon already configured in `app.json`
- [x] `eas.json`'s build profiles set `android.buildType: "apk"` — without this, EAS builds the Play-Store-only `.aab` format, which isn't directly installable
- No Google account and no manual signing setup needed — EAS auto-generates and stores an Android keystore on first build, the same way it handled the iOS distribution certificate.

## 1. Build

```
npx eas build --platform android --profile production
```

(`--profile preview` or `development` work the same way as their iOS counterparts — `development` needs the dev client + a running Metro server, `preview`/`production` are standalone.)

Unlike iOS, there's no device-registration step for internal distribution — any Android device can install the resulting `.apk` immediately, no UDID to collect first.

## 2. Install

EAS prints a download link when the build finishes, e.g.:

```
🤖 Android app: https://expo.dev/artifacts/eas/....apk
```

Send that link to whoever's testing. On their phone: open the link → it downloads → tap the downloaded file → Android prompts to allow installs from that source (one-time, first install only) → Install. No developer mode required.

## 3. Version bumps

Same `version` field in `app.json` drives both platforms (it's Android's `versionName` too), so the bump policy in `docs/IOS_DEPLOYMENT.md` §4 applies here as well — bump it before a build you're actually going to hand out. The Android version code auto-increments the same way the iOS build number does (`appVersionSource: "remote"` + `autoIncrement: true` in `eas.json`), no manual step needed there.

## 4. After the first install — OTA updates for JS-only changes

Same as iOS: `npx eas update --branch production` pushes JS-only changes to existing installs without a new APK. Only rebuild when native config changes (permissions, icons, a new native module).

## 5. If you want the Play Store later

See `docs/PLAN.md` §8 — $25 one-time Google Play Console fee, needs an app record created there plus a service account key added to `eas.json`'s `submit.android` for `eas submit` to work. None of that is needed for the sideload path above.
