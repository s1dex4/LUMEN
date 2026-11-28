# LUMEN — Music Player

Windows desktop music player built with Electron, React, TypeScript and Vite.

## Design update
Apple Music-inspired desktop interface with a compact library sidebar, album-art-led home screen, playlist tiles, track table, bottom playback dock, and persistent light/dark theme switch.

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run dist
```
The Windows NSIS installer is generated in `release/`.

## Integration status
This is a visual/UI update. Sample tracks are placeholders and do not play audio yet. The Yandex Music token is stored locally through Electron `safeStorage`, but this UI does not validate the token or load the real account library. Real API integration and audio playback remain separate implementation steps. Never commit or share your token.
