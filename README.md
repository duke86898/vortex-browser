# Vortex

Vortex is a customizable desktop browser built with Electron. It includes a Mods panel for themes and extras, an AI chat panel, bookmarks, and a local sign-up system.

## Use it on iPhone

You do not need the App Store, and you do not need an Apple developer account.

Open this link in Safari on your iPhone:

https://duke86898.github.io/vortex-browser/

Then add Vortex to your Home Screen:

1. Tap the Share button (the square with the arrow).
2. Scroll down and tap **Add to Home Screen**.
3. Tap **Add**.

Vortex opens from that icon, full screen. You get the start page, search, themes, favorites, bookmarks, history, and the helper. When you open a website, it opens in Safari. An iPhone web page is not allowed to show most other sites inside itself, so Vortex does not pretend to.

Private mode does not save that search in Vortex, and the helper cannot see it. Safari may still keep the page in Safari’s own history. If you paste an AI key into the helper, it stays in that browser on your phone. It is not saved in this GitHub project.

The first time, the person who owns this GitHub repo turns on Pages (once):

1. Open this repository on GitHub.
2. Go to **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.

After that, every update on `main` publishes the page. The link above is the address.

## Features

- GX-style mods and themes
- Custom wallpapers
- Keyboard sounds
- Ad blocker
- RAM limiter
- AI chat panel and AI mod generator
- Favorites
- Bookmarks with folders
- Local sign-up and log-in (accounts stay on your computer)

## Download

Get the latest Mac installer from the [Releases](../../releases) page:

- `Vortex-1.0.0-arm64.dmg` — open the disk image and drag Vortex into Applications
- `Vortex-1.0.0-arm64-mac.zip` — unzip it and move Vortex.app into Applications

The app is unsigned. The first time you open it, macOS may say it can't be opened because it is from an unidentified developer. Right-click the app, choose **Open**, then confirm. You only need to do this once.

These builds are for Apple silicon (arm64) Macs.

## Run from source

You need Node.js and npm.

```bash
npm install
npm start
```

The Mac app above is unchanged. The iPhone and Android app lives in the `mobile` folder.

## Run it on your iPhone

You do not need an Apple developer account for this. You use the free Expo Go app.

1. On your iPhone, install **Expo Go** from the App Store. Update it if it is already installed. This project uses Expo SDK 58, which is the SDK in the current App Store version of Expo Go.
2. On your Mac, install Node.js from [https://nodejs.org](https://nodejs.org) if you don't have it. The LTS version is fine.
3. Open Terminal, go to this project, then into the phone app, and install its packages:

```bash
cd mobile
npm install
npx expo start
```

4. A QR code appears in the terminal. Point the iPhone camera at it and tap the banner to open Vortex in Expo Go.
5. The phone and the Mac need to be on the same Wi-Fi. If the phone can't reach the Mac, stop the server and start it again with a tunnel:

```bash
npx expo start --tunnel
```

Scan the new QR code. The first tunnel start can take a minute.

To stop the server, press Ctrl+C in Terminal.

What you'll find in the phone app:

- Address bar, back, forward, reload, and up to eight tabs
- Favorites, bookmarks with folders, and history
- Mods: the GX-style theme presets, accent colors, and wallpapers
- An ad blocker aimed at known ad and tracker sites
- A Private button. Private tabs are left out of history, are not restored after you close the app, and the helper is not allowed to see them
- A Helper button with reminders, timers, notes, a calculator, unit conversions, open-a-page, search, and the date and time. Timers use a notification, so allow notifications when the phone asks
- Optional AI: open Helper, tap **AI key (optional)**, and paste a key. It is saved in the iPhone keychain. Leave the key blank and the built-in commands still work
- Optional sign-up. The account stays on the phone. The password is stored as a hash

The helper cannot see private tabs (no page text, no address, no history from them) and it cannot see your screen. There is no setting that turns that off.

The phone ad blocker is weaker than the one on the Mac. It blocks known ad domains when the web view reports the request, and it blocks many of those requests from inside the page. iPhone's web view does not let an app see every background request. Ads that come from the same site as the page can still show up. The count under Mods is how many requests Vortex stopped.

Keyboard sounds and the RAM limiter stay on the Mac app.

## Share it with other people

Expo Go is for you, while this project is running on your computer. Other people install a built app. The ids are `com.judsonlumber.vortex` for both Apple and Google. Change `ios.bundleIdentifier` and `android.package` in `mobile/app.json` if you want different ones. You need a free Expo account first (`npx eas-cli login`, then `npx eas-cli init` inside `mobile`).

### Android APK (no store)

This makes a file people can download and install.

```bash
cd mobile
npx eas-cli build -p android --profile preview
```

The `preview` profile in `mobile/eas.json` builds an `.apk`. When the build finishes, Expo shows a download link. Download the apk and attach it to a GitHub Release on this repo. Send people that Release link. On their Android phone they open the link, download the apk, and allow install from that source if the phone asks. They do not need Expo Go.

### Google Play

A Google Play developer account is a one-time $25 fee.

```bash
cd mobile
npx eas-cli build -p android --profile production
npx eas-cli submit -p android --profile production
```

The production profile builds an Android App Bundle (`.aab`), which is the file Play wants. After submit, finish the store listing in Play Console (name, screenshots, privacy policy) and roll the app out.

### Apple App Store

An Apple Developer Program membership is $99 per year. iPhone users can only install Vortex from the App Store or from TestFlight. They cannot install the Android apk, and they cannot install a store build by scanning the Expo Go QR code. TestFlight uses the same paid Apple account.

```bash
cd mobile
npx eas-cli build -p ios --profile production
npx eas-cli submit -p ios --profile production
```

Apple reviews the app before it can go on the store. Review often takes a couple of days, and they may write back with questions. App Store rule for browsers: an iPhone browser has to use WebKit. This app does. The pages are shown with `react-native-webview`, which uses WKWebView on iPhone. Say that if they ask what engine the browser uses.

The first time you build for iOS, Expo will ask you to sign in with the Apple account so it can create the signing certificate. You only do that once.

## Build a Mac installer

```bash
npm run dist
```

This creates unsigned `.dmg` and `.zip` installers in the `dist/` folder.

## License

MIT © 2026 Tyler Blaine
