# Synadex — Integrations, Platform Capabilities & Protocol Contracts (v0.2)

> **Status:** Phase 0 Re-Audit — Contracts defined without fabricating external APIs. No external services or accounts are auto-connected.
> **Authoritative Sources:** `docs/SYNADEX_MASTER.md` (§12, §18, §19, §21, §22, §23, §36) · `docs/AGENT_RULES.md` (§3, §5, §7, §9)

---

## 1. Platform Compatibility & Focus Shield Matrix

Per `AGENT_RULES.md` §3 & §7, Synadex MUST never pretend browser apps possess native OS-level powers. Native packaging is **deferred** to Phase 11A (Desktop) and Phase 11B (Mobile).

| Capability | Web / PWA (P1–P10) | Windows/macOS/Linux (P11A Tauri) | Android (P11B Capacitor) | iOS (P11B Capacitor) |
|---|---|---|---|---|
| **Offline-first core study OS** | `✓` Full | `✓` Full | `✓` Full | `✓` Full |
| **Local storage durability** | `~` OPFS/IDB (eviction risk) | `✓` Native SQLite | `✓` Native SQLite | `✓` Native SQLite |
| **Focus timers (Pomodoro/Flowtime/Exam)** | `✓` Timestamp-based | `✓` Full | `✓` Foreground service | `~` Local notif |
| **In-app focus lock (PIN / delay / recovery)** | `✓` In-app only | `✓` Full | `✓` Full | `✓` In-app |
| **Biometric unlock** | `~` Optional WebAuthn | `~` Hello / Touch ID / PIN fallback | `✓` BiometricPrompt | `✓` Face/Touch ID |
| **System app blocking** | `✗` Impossible in browser | `~` Process monitor + prompt (no silent kill) | `✓` Requires `UsageStats` + Overlay/Accessibility* | `~` Requires Apple Family Controls entitlement |
| **Website / social blocking** | `✗` Browser cannot block other tabs | `~` Optional hosts helper w/ UAC/sudo consent | `~` Accessibility* or local DNS VPN | `~` Family Controls / Content Blocker |
| **YouTube Shorts / IG Reels blocking** | `~` Companion browser extension guide (P9) | `~` Companion browser extension guide (P9) | `~` Accessibility svc* w/ explicit disclosure | `✗` Restricted by iOS |
| **Notification suppression (DND)** | `✗` In-app mute only | `~` OS Focus link | `✓` DND access permission | `✗` User toggles Focus |
| **Grayscale mode** | `~` In-app CSS grayscale only | `~` In-app / OS guide | `~` Secure setting (`adb`/Shizuku) or in-app | `~` In-app only |
| **App usage analytics** | `~` Synadex sessions only | `~` Active window (optional) | `✓` `UsageStats` permission | `✗` Restricted |
| **Installed app detection (Connect)** | `✗` Manual flow only | `~` Protocol/path check | `✓` `<queries>` allowlist | `~` `canOpenURL` allowlist |
| **Secure credential storage** | `~` Encrypted/session-only | `✓` Credential Mgr / Keychain / libsecret | `✓` Android Keystore | `✓` Keychain |
| **Local folder BYOC** | `~` FS Access API (Chromium only) | `✓` Native FS | `✓` SAF Document Tree | `~` Files picker |
| **Background sync** | `~` Online event + SW (limited) | `✓` Background task | `✓` WorkManager | `~` `BGAppRefreshTask` |

> `*` Google Play strictly reviews `AccessibilityService` usage. Android builds (P11B) must include clear in-app disclosures, never silently enable system permissions, and always provide an **Emergency Recovery / Essential Allowlist** path.

---

## 2. Snotee Integration (Phase 6 — Modular, Optional, Zero Invented APIs)

### 2.1 Phase 0 Verification Finding (Blocker)
- `https://github.com/shinuXcode/Snote` (referenced in `SYNADEX_MASTER.md` §21) returned **no publicly indexed GitHub repository or user** during Phase 0 lookup.
- **Strict Non-Fabrication Rule:** Synadex does **NOT** assume, guess, or invent any Snotee URL scheme, intent action, file extension, HTTP API, or database schema. All previous draft URI/bundle placeholders have been **removed**.
- **Status:** `Blocked (Repo Verification)` in `REQUIREMENTS_MATRIX.md` (`REQ-160`).

### 2.2 Synadex-Side Decoupled Boundary (`ExternalNotesBridge`)
To keep Snotee 100% **modular and optional** without tightly coupling databases, Synadex defines an internal, provider-agnostic TypeScript port inside `@synadex/integrations`:

```ts
export interface ExternalNotesContext {
  workspaceId: string;
  entityType: 'question' | 'topic' | 'chapter' | 'mistake' | 'paper' | 'note';
  entityId: string;
  title: string;
  exportedPdfOrMarkdown?: Blob;
}

export interface ExternalNotesBridge {
  readonly id: string;                 // e.g. 'builtin-notes' | future verified 'snotee'
  readonly integrationStatus: 'builtin' | 'not-configured' | 'connected' | 'unavailable';
  isSupportedOnCurrentPlatform(): boolean;
  openForContext(ctx: ExternalNotesContext): Promise<{ ok: boolean; detail: string }>;
  importReturnedArtifact(input: File | Blob): Promise<{ attachmentId: string; summary: string }>;
  testConnection(): Promise<{ ok: boolean; detail: string }>;
}
```
- **Default Active Implementation (Unblocked):** `builtin-notes` (Markdown + `KaTeX` + `perfect-freehand` MIT scratchpad + `pdfjs-dist` Apache-2.0 viewer/annotator).
- **Future Snotee Adapter:** Will be authored **only after** an accessible Snotee repository or official integration specification is provided and inspected.

---

## 3. Synadex Connect — Integration Hub (Phase 6)

- **Consent-First Discovery:** Only runs when technically supported by the OS (manual setup on Web). Never auto-connects accounts or reads private data.
- **8-Step Setup Flow:** Detect → Explain → Consent → Connect → Official Auth / Path Select → Test → Persist Status → Display Permissions.
- **Nonintrusive Prompt Policy:** Offers `Connect`, `Later`, and `Don't suggest again` (persisted in `integration_dismissals`). Never nags repeatedly.
- **Not-Installed Path:** Displays official link/instructions and allows deferring setup.
- **Management Controls:** Status, last sync time, permissions, shared data categories, Reconnect, Disconnect, Test Connection, Troubleshooting.

---

## 4. BYOC — Bring Your Own Cloud (Phase 6)

All providers implement one `StorageProvider` contract (`connect`, `test`, `listChanges`, `uploadChunk`, `download`, `delete`, `disconnect`):

| Provider | Official Auth Flow | Web Feasibility / Zero-Cost Notes |
|---|---|---|
| **Local Folder** | FS Access API (Web) / Native FS (P11) | Zero credentials; works offline with USB/Syncthing/Drive desktop mount. Chromium-only on Web. |
| **WebDAV / Nextcloud** | HTTPS + App Password | Pure client-side HTTP; zero developer keys. Server must allow CORS for Web usage. |
| **Google Drive** | OAuth 2.0 PKCE (`drive.file` scope) | Scoped solely to Synadex-created files; requires free OAuth Client ID. |
| **Dropbox** | OAuth 2.0 PKCE (App Folder) | Scoped to app folder. |
| **OneDrive** | OAuth 2.0 PKCE (`Files.ReadWrite.AppFolder`) | Scoped to app folder. |
| **Custom User Server** | REST/WebDAV contract + token | Self-hosted zero-Synadex-backend option. |

**Security:** Web warns users about browser-stored token trade-offs and offers session-only mode. Native OS Keystore/Keychain vault arrives in Phase 11A/11B. Zero credentials committed or sent to any Synadex server.

---

## 5. AI Learning Assistant Contract (Phase 7 — Optional)

- Core app works 100% with AI disabled.
- Provider modes: Local Ollama (`http://localhost:11434`, MIT daemon), optional WebGPU `@mlc-ai/web-llm` (Apache-2.0 engine; **model weights carry separate licenses displayed before download**), user-provided OpenAI-compatible API key, and offline structured fallback for 10-step Logic-Building mode.
- Explicit outbound-data consent preview before sending any study text to an external API.
- Every AI output carries an `AIGeneratedBadge` ("AI-generated — verify against official source") and never overwrites verified PYQs or user decks without approval.

---

## 6. Resource Discovery Contract (Phase 8)

- 5 permission modes: `ask_every_time` (default), `allow_once`, `allow_selected`, `always_allow_selected`, `disabled`.
- Respects `robots.txt`, ToS, rate limits, copyright, auth walls (never bypasses paywalls/CAPTCHAs). Stores `source_url`, `license`, `attribution`, `fetched_at`, and `content_sha256`.
- Approval staging queue before importing into DB.
- Web CORS note: Direct scraping of non-CORS govt/exam websites is blocked by browsers; Web supports CORS-enabled public feeds/JSON registries and manual URL/file import.

---

## 7. Plugin & Extension Contract (Phase 9)

Manifest requires `id`, `name`, `version`, `synadexCompat`, `type` (9 types), `license`, `author`, explicit `permissions` allowlist, optional `networkAllowlist`, `maxMemoryMb`, and `entry`. Zero unrestricted DB, keystore, or filesystem access.
