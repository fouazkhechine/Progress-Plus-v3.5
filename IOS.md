# Progress on iOS

Progress is a Capacitor app, so the same HTML/CSS/JS in `www/` builds for
iOS. There is no APK-to-IPA conversion: the iOS app is built from the same
source, with the same design, Arabic/French/English, pure-black dark mode
and “by Fouaz” credit.

## How the iOS build works

Like Android, the native project is **generated in CI and not committed**:

- `.github/workflows/build-ios.yml` runs on a macOS GitHub Actions runner.
- It installs dependencies (including `@capacitor/ios` 6.1.2, matching
  `@capacitor/android`/`core`), runs `npx cap add ios` if `ios/` is missing,
  then `npx cap sync ios`.
- `scripts/setup-ios-icons.mjs` then installs the 1024×1024 AppIcon
  (`assets/ios-icon-1024.png`, derived from the existing `assets/icon.png`
  logo, flattened with no alpha), sets `CFBundleDisplayName=Progress` and
  portrait-only orientations in `Info.plist`, and syncs
  `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` from `package.json`.
- `xcodebuild` builds Release for `iphoneos` with code signing disabled, and
  the result is packaged as `progress-ios-unsigned.ipa` and uploaded as the
  workflow artifact **`progress-ios-unsigned`**.

To run it: GitHub repo → **Actions** tab → **Build Progress iOS (unsigned)**
→ **Run workflow** (it also runs on pushes to `main`). Download the artifact
from the finished run.

Note: workflow files cannot be pushed by Muse's GitHub App integration
(no Workflows permission) and the repo is currently private, so
`.github/workflows/build-ios.yml` must be committed by Khechine (or via
Claude) before the Action appears.

## What “unsigned” means

The IPA from this workflow is **not signed**. It cannot be installed on a
normal iPhone. Options:

- **Sideloading** (AltStore/SideStore etc.) re-signs it with a personal
  Apple ID; free accounts expire after 7 days and are limited to a few apps.
- **TestFlight / App Store** (the real path) needs signing, below.

## Signed build: Apple Developer + TestFlight

1. Enrol in the **Apple Developer Program ($99/year)** with the Apple ID that
   will own the app. Bundle ID is already `dz.webetu.plus`.
2. In App Store Connect, create the app record “Progress”, then create an
   **App Store distribution certificate** (.p12) and an **App Store
   provisioning profile** for `dz.webetu.plus`.
3. Create an **App Store Connect API key** (.p8) for CI uploads.
4. Add the GitHub secrets listed in the TODO block at the bottom of
   `.github/workflows/build-ios.yml`, then enable the signed archive/export/
   upload steps described there.
5. Upload builds to **TestFlight** first and test on a real iPhone
   (login, cards/QR, meals, notifications, safe areas).

**App Store review risk:** Progress is an unofficial app that uses official
PROGRES/ONOU services and asks students for their official credentials.
Apple review may reject it (impersonation / credential handling / unofficial
access to a third-party service) or ask for proof of authorisation from the
university/Ministry. TestFlight with a limited group of testers is much
easier than a public App Store release. Also fix the known hard-coded
signing secret in the code before any public iOS release — anything shipped
in an IPA can be extracted, same as an APK.

## Differences from Android

- **Background work:** Android uses a WorkManager worker (checks/auto meal
  booking roughly every 15 minutes). iOS has no equivalent guarantee:
  `BGAppRefreshTask` runs only when iOS decides, often rarely. Auto meal
  booking and change checks will therefore be limited on iOS — expect them
  to run mainly when the app is opened. The Android background plugin calls
  are no-ops on iOS.
- **Updater:** the in-app APK updater is disabled on iOS; updates come via
  TestFlight/App Store. The “check for updates” button explains this.
- **Notifications:** local notifications work, but Android channels, exact
  alarms and `allowWhileIdle` don't exist on iOS; those options are stripped
  on iOS. Notification permission is still requested normally.
- **Safe areas:** notch/Dynamic Island and home-indicator insets are handled
  with `viewport-fit=cover` + `env(safe-area-inset-*)`.
- Filesystem cache + Share sheet (timetable image export), Preferences and
  CapacitorHttp work on iOS as on Android. No camera/microphone/location/
  photo-library permission strings are needed.

## Exact next steps for Khechine

1. Commit `.github/workflows/build-ios.yml` to `main` (Muse cannot push
   workflow files), together with the rest of the iOS preparation changes.
2. Run the **Build Progress iOS (unsigned)** workflow from the Actions tab
   and confirm it goes green; download `progress-ios-unsigned` if wanted for
   sideload testing.
3. Decide on the Apple Developer account ($99/year). Without it, iOS stays
   sideload-only.
4. With the account: create the app record, certificate, provisioning
   profile and API key; add the GitHub secrets; ask Muse to enable the
   signed TestFlight steps in the workflow.
5. Test on a real iPhone via TestFlight before thinking about the App Store,
   and fix the hard-coded secret issue before any public release.
