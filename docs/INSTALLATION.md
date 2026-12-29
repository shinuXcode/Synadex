# Synadex — Installation Guide

## Web / PWA (Available Now)
- **Prerequisites:** Node.js `>= 20`, npm `>= 10`, Chromium-based browser (best OPFS SQLite support).
```bash
git clone https://github.com/shinuXcode/Synadex.git
cd Synadex
npm install
npm run build
npm run preview
```
- **Important:** Always serve `apps/web/dist` (via `npm run preview`). Do **not** run `npx serve dist/apps/web`.
- Open the printed local URL, optionally install as a PWA from the browser address bar, and continue completely offline (76 precached SW entries).

## Showcase Website (`apps/showcase/`)
```bash
node scripts/generate-showcase.mjs
# Deploy apps/showcase/ to Vercel (vercel.json pre-configured; replace example.invalid first)
```

## Native Desktop (Phase 11A) & Mobile (Phase 11B)
Currently **deferred** until toolchains are installed on the build host:
- Desktop (`Tauri v2`): requires `rustc`, `cargo`, and OS WebView dependencies.
- Android (`Capacitor`): requires JDK 17+, Gradle, Android SDK/`adb`.
- iOS (`Capacitor`): requires macOS + Xcode.
