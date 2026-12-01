# Vortex

Vortex is a customizable desktop browser built with Electron. It includes a Mods panel for themes and extras, an AI chat panel, bookmarks, and a local sign-up system.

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

## Build a Mac installer

```bash
npm run dist
```

This creates unsigned `.dmg` and `.zip` installers in the `dist/` folder.

## License

MIT © 2026 Tyler Blaine
