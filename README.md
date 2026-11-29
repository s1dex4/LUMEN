# LUMEN

LUMEN is a Windows desktop music player built with Electron, React, TypeScript and Vite. Its interface is inspired by the focused, album-art-led experience of Apple Music on macOS, with a connection to the Yandex Music API.

## Features

- Yandex Music account connection with token validation and encrypted local storage through Electron `safeStorage`.
- Personal library with batched liked-track loading, playlists, album and paginated artist pages, and catalog search.
- Audio streaming, playback history and favorites.
- Now Playing view, editable playback queue, drag-and-drop ordering, and repeat/shuffle modes.
- Keyboard shortcuts and Windows media-key integration.
- Persistent playback session, volume, theme, queue, favorites and listening history.
- Windows installer and in-app update delivery through GitHub Releases.

## Requirements

- Windows 10 or later for the packaged desktop experience.
- Node.js 24 or later and npm for development.
- Electron 45 (managed through the project dependencies).
- A valid Yandex Music token and an account with access to the requested audio.

## Development

```bash
npm install
npm run dev
```

## Verification and build

```bash
npm run typecheck
npm run build
npm run dist
```

The Windows NSIS installer is written to `release/`.

## Releases and updates

Published Windows releases use `electron-updater` and GitHub Releases. The installed application checks for updates automatically and offers to restart when an update has downloaded. The first installation must be performed with a published installer; subsequent compatible releases can be installed through the updater.

## Account security

The Yandex token is validated before it is saved and is stored locally using Electron `safeStorage`. Do not commit tokens, credentials, or personal account data to this repository. The app does not upload its local playback history, favorites, or settings to this repository.
