# Synadex — Release Checklist (`v1.0-rc` Web Core)

## Automated Quality Gates
- [x] `npm run typecheck` — `0` TypeScript errors across all workspace project references.
- [x] `npx eslint` — `0` errors / `0` warnings on touched source & test files.
- [x] `npm test` — All Vitest unit & component suites passing.
- [x] `npm run build` — Production build + PWA precache manifest generated.
- [x] `npm run check:bundle` — Eager core shell `≤ 200 KB gzip`.
- [x] Playwright E2E + `axe-core` WCAG 2.2 AA (`0` critical/serious violations) in Light Mode & mobile `360×640`.
- [x] Showcase site (`apps/showcase/`) — 18 HTML pages, `sitemap.xml`, `robots.txt`, absolute `og:image`, WebP screenshots, `0` broken links, `0` fabricated stats.

## Before Public Launch / Tagging `v1.0.0`
- [ ] Replace `https://example.invalid` in `scripts/generate-showcase.mjs` with the real public domain and regenerate `apps/showcase/`.
- [ ] Deploy `apps/showcase/` and (optionally) `apps/web/dist` to Vercel / Cloudflare Pages (automatic HTTPS + Brotli).
- [ ] Optionally host a signed `announcements.json` feed on Vercel / GitHub Pages for zero-cost Admin Push broadcasts.
- [ ] Run Lighthouse CI on deployed URL (target Perf/A11y/SEO ≥ 90).
- [ ] Run cross-browser pass on Firefox & WebKit, physical Android/iOS devices, and manual screen readers (NVDA/TalkBack/VoiceOver).
- [ ] Install native toolchains (`rustc`/`cargo`, JDK/Gradle/Android SDK, Xcode) to execute **Phase 11A** (Tauri v2) & **Phase 11B** (Capacitor).
- [ ] Verify public Snotee protocol (`shinuXcode/Snote`) before wiring `REQ-160`.
