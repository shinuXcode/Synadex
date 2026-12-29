# Synadex Privacy Policy

> **Effective:** Version `0.1.0` (Phase 1 Web Foundation)

Synadex is **local-first** and built on strict data ownership:

1. **No Synadex account required:** We do not operate a mandatory user account system, cloud database, or telemetry server.
2. **Data stays on your device:** Settings, module preferences, onboarding answers, notifications, and (in later phases) study plans, questions, tests, notes, and focus logs are stored locally inside your browser (`SQLite WASM / OPFS` or `IndexedDB` fallback).
3. **Zero silent collection:** Synadex does not collect browsing history, study activity, analytics, or crash reports automatically.
4. **Opt-in diagnostics only:** The **About → Export Diagnostics** action generates a local JSON file containing only non-personal runtime facts (app version, active storage engine, module states, viewport/capability tier) and downloads it locally for you to inspect before sharing.
5. **Backups & encryption:** Portable backups are generated locally. You may optionally encrypt backup archives with a passphrase using Web Crypto `PBKDF2` + `AES-GCM-256`. Passphrases are never stored or transmitted.
6. **Future optional integrations:** When optional BYOC cloud sync, AI providers, Snotee integration, or Resource Discovery ship in later phases, outbound network requests will require explicit user consent.
7. **Full control & deletion:** You can export your data, delete individual records, or permanently wipe all local data at any time from **Settings → Storage / Privacy**.
