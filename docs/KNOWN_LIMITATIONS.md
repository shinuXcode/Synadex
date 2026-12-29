# Synadex — Known Limitations & Native Packaging Notes (P11A / P11B / P11C)

## 1. Native Toolchains Not Installed on Build Host
Checked on 2026-12-28 (`which rustc cargo java gradle adb`): **none present**.
- **Phase 11A (Tauri v2 Desktop — Win/Mac/Linux):** Cannot compile `.msi`, `.dmg`, `.AppImage`, or `.deb` on this host. Install Rust (`rustup`), platform WebView dependencies, and `@tauri-apps/cli` to wrap `apps/web/dist`.
- **Phase 11B (Capacitor Mobile — Android/iOS):** Cannot compile `.apk`, `.aab`, or `.ipa` on this host. Install Java 17+, Android SDK/Gradle (or Xcode on macOS), and `@capacitor/cli` to wrap `apps/web/dist` and implement native Focus Shield (UsageStats/Overlay/DND) & OS keystore adapters.

## 2. Web/PWA Platform Boundaries (Honest Disclosures)
- Cannot block external OS apps, close browser tabs, or suppress OS notifications.
- File System Access local folder sync requires Chromium-based browsers.
- `opfs-sahpool` SQLite WASM worker enforces one active writer tab per origin via Web Locks (`StorageLockedByAnotherTabError` protects against corruption).
- Resource Discovery cannot scrape cross-origin sites violating CORS/ToS.
- **Optional AI (`Ollama` / user API key / WebLLM):** Disabled by default; live inference depends on user-supplied running daemons or RAM-only keys. `@mlc-ai/web-llm` weights are intentionally not bundled inside the 200 KB core PWA shell (pluggable via host loader `window.__SYNADEX_WEBLLM_LOADER__`).
- **3D Knowledge Graph (`REQ-121`):** Implemented as a zero-dependency lazy perspective 3D orbit/zoom panel (`KnowledgeGraph3DPanel.tsx`, `1.80 KB gzip`) rather than bundling heavy `three.js` into the core shell or precache.

## 3. External & Verification Gaps
- **Snotee (`REQ-160`):** `https://github.com/shinuXcode/Snote` is publicly visible on the owner's GitHub account but has not yet been inspected for a stable integration contract; built-in Markdown + `perfect-freehand` canvas works independently with zero invented Snotee APIs.
- **GitHub Remote:** Initial Web Core push lives at `https://github.com/shinuXcode/Synadex` (Private, commit `edd019e`). Remember to commit & push subsequent P9/doc updates when ready.
- **Browsers/Devices Untested:** Firefox, WebKit/Safari, physical Android/iOS devices, NVDA/TalkBack/VoiceOver manual audits.
- **Showcase Domain:** `apps/showcase/sitemap.xml` uses `https://example.invalid/` placeholder until a real domain is assigned.
- **Preview Command Note:** Run `npm run dev` or `npm run build && npm run preview` (Vite outputs to `apps/web/dist`, not `dist/apps/web`).
