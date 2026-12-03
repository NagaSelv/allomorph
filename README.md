# Allomorph: Daily Word Games

Ten daily language puzzles in one app. The app is plain HTML in `www/`. [Capacitor](https://capacitorjs.com) wraps it for iOS and Android, and GitHub builds both versions, so you don't need a Mac or Xcode.

```
www/index.html            Today screen: the ten puzzles, stars, progress
www/games/<game>/         each game, still a self-contained prototype page
www/shared/shell.js       back arrow, iPhone safe areas, records each finished game for Today
www/shared/fonts.css      Fraunces + Instrument Sans, bundled (no network needed)
ios/  android/            native projects made by Capacitor (rarely touched by hand)
.github/workflows/        android.yml → APK release · ios.yml → TestFlight
scripts/                  iOS signing helpers
```

## Working on a game

Edit `www/games/<game>/index.html` and open `www/index.html` in a browser (or `npm run serve`). Builds are manual for now: Actions tab → Android or iOS → Run workflow.

A game page needs only these two lines to fit into the app: `<link rel="stylesheet" href="../../shared/fonts.css">` in the head and `<script src="../../shared/shell.js"></script>` before `</body>`.

The Today screen learns that a game is finished from a small check per game in `shell.js` (`CHECKS`). Those checks read the prototype's own state. When a game is reworked, either update its line there or call `LX.done({ stars, max })` from the game. Stars for Decode, Orbitle and Limina are provisional (≤2 guesses ★★★, ≤4 ★★, else ★). Six games still play a short sample set, so for now they show a fraction (★ 7/9).

## Android

Running the Android workflow (Actions tab → Run workflow) builds a test APK and publishes it as the newest release:
`https://github.com/<owner>/<repo>/releases/latest/download/allomorph.apk`

The setup is the same as in 275: a fixed test key in `android/app/test-signing.p12` (password `android`), so each new APK installs over the last one. The Play bundle needs the `UPLOAD_KEYSTORE_B64` and `UPLOAD_KEYSTORE_PASSWORD` secrets, and builds on a manual run or on a commit with `[play]` in its message.

## iOS

A manual run of `ios.yml` runs on a GitHub Mac (macos-26, Xcode 26).

- **No signing secrets yet:** it compiles the app for the Simulator. This proves the build works but gives you nothing to install.
- **Secrets added:** it builds a signed App Store build and uploads it to **TestFlight**. Install the TestFlight app on your iPhone, and each run shows up there as a new build (Apple's processing usually takes 5 to 15 minutes).

### iOS signing (one time, all in a browser)

This needs the paid **Apple Developer Program** ($99/year). Without it, nothing can be installed on an iPhone from the cloud.

1. **App ID:** developer.apple.com → Certificates, IDs & Profiles → Identifiers → + → App IDs → App. Bundle ID (explicit): `com.nagaselv.allomorph`.
2. **Distribution certificate:** run `scripts/ios-signing-setup.sh csr`, which makes `signing/dist.csr`. Then go to Certificates → + → *Apple Distribution*, upload the CSR and download `distribution.cer`. Run `scripts/ios-signing-setup.sh p12 distribution.cer`, which prints the password and writes `signing/dist.p12.b64`.
3. **Provisioning profile:** Profiles → + → *App Store Connect* → choose the App ID and the certificate. Download it, then run `scripts/ios-signing-setup.sh b64 <file>.mobileprovision`.
4. **App record:** appstoreconnect.apple.com → Apps → + → New App, with the same bundle ID and the name "Allomorph: Daily Word Games".
5. **API key for uploads:** App Store Connect → Users and Access → Integrations → App Store Connect API → Team Keys → + (role *App Manager*). Note the Key ID and Issuer ID, download `AuthKey_XXXX.p8` (Apple lets you download it only once), then run `scripts/ios-signing-setup.sh b64 AuthKey_XXXX.p8`.
6. **GitHub secrets** (repo → Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `IOS_TEAM_ID` | Team ID (developer.apple.com → Membership) |
| `IOS_DIST_CERT_P12_B64` | contents of `signing/dist.p12.b64` |
| `IOS_DIST_CERT_PASSWORD` | password printed in step 2 |
| `IOS_PROFILE_B64` | contents of `signing/<profile>.mobileprovision.b64` |
| `ASC_KEY_ID` | API Key ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8_B64` | contents of `signing/AuthKey_XXXX.p8.b64` |

7. In App Store Connect → your app → TestFlight → Internal Testing, add yourself as a tester. Internal builds need no Apple review.

`signing/` is git-ignored. Keep `dist.key` safe: it's the private half of the certificate, and the certificate lasts a year.

## Notes

- Store name: **Allomorph: Daily Word Games** (set in App Store Connect / Play Console; the home-screen name is "Allomorph"). App id `com.nagaselv.allomorph`. This becomes permanent once the app is uploaded, so change it in `capacitor.config.json`, `android/app/build.gradle` and the Xcode project before the first TestFlight upload if you want something else, such as a studio prefix.
- The app is portrait only and iPhone only for now (the iPad layout can come later).
- Version numbers: GitHub's run number is the build number on both platforms. The marketing version is `0.1` (set in Xcode project / build.gradle).
- Both workflows skip runs where only the other platform's files changed.
