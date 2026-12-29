# Synadex — Design System & UI/UX Specification

> **Status:** Phase 0 Baseline — Visual direction, tokens, adaptive layouts, and accessibility contract defined before implementation.
> **Authoritative Sources:** `docs/SYNADEX_MASTER.md` (§4, §10, §30, §33) · `docs/AGENT_RULES.md` (§4, §6)

---

## 1. Design Philosophy & Principles

Inspired by the **usability clarity** of Linear, Raycast, Notion, Apple, Vercel, Arc, and GoodNotes — without cloning any of them:

1. **Calm Precision:** High-signal, low-noise study environment. Generous breathing room, crisp borders, restrained surfaces.
2. **Progressive Disclosure:** Simple first screen for beginners; deep configuration tucked cleanly inside expandable panels and Settings.
3. **Zero Decorative Bloat:** No gratuitous glassmorphism, neon gradients, heavy drop shadows, or rounded cards nested inside rounded cards.
4. **Honest Status & Explainability:** Every score has a formula tooltip; every platform-limited control explains why; every AI output wears a clear badge.
5. **Performance-First Beauty:** Looks sharp on low-DPI budget displays and renders crisply with zero blur/GPU effects in Low-Resource Mode.

---

## 2. Color Tokens (Semantic CSS Custom Properties)

Foundations: black, charcoal, and off-white neutrals with **Electric Indigo/Blue** primary accent and **Violet** secondary learning/AI accent. All foreground/background pairs MUST meet **WCAG 2.2 AA** (`≥ 4.5:1` body text, `≥ 3:1` large text & UI components).

### 2.1 Dark Theme (Default Study Focus)
| Token | Hex | Purpose |
|---|---|---|
| `--sx-bg-canvas` | `#0B0D10` | App background |
| `--sx-bg-surface` | `#12151B` | Primary cards / sidebars |
| `--sx-bg-elevated` | `#191D26` | Modals, command palette, popovers |
| `--sx-border-subtle` | `#242A36` | Hairline dividers & borders |
| `--sx-border-strong` | `#343D4F` | Focused / interactive borders |
| `--sx-text-primary` | `#F2F4F8` | Primary headings & body |
| `--sx-text-secondary` | `#A4AEBF` | Captions, metadata, secondary labels |
| `--sx-text-muted` | `#748096` | Disabled / subtle hints |
| `--sx-accent-primary` | `#4F7DFF` | Primary actions, active nav, focus ring |
| `--sx-accent-primary-hover` | `#668FFF` | Hover state |
| `--sx-accent-secondary` | `#8B6BFF` | AI / Knowledge graph secondary accent |
| `--sx-status-success` | `#2ECC8F` | Mastered, completed, online synced |
| `--sx-status-warning` | `#F5B041` | Due soon, partial support, conflict |
| `--sx-status-danger` | `#F26363` | Incorrect, destructive action, error |
| `--sx-status-info` | `#56B4E9` | Informational / offline notice |

### 2.2 Light Theme
| Token | Hex | Purpose |
|---|---|---|
| `--sx-bg-canvas` | `#F7F8FA` | App background |
| `--sx-bg-surface` | `#FFFFFF` | Primary cards / sidebars |
| `--sx-bg-elevated` | `#FFFFFF` | Modals, command palette, popovers |
| `--sx-border-subtle` | `#E3E6EC` | Hairline dividers & borders |
| `--sx-border-strong` | `#C5CCD8` | Interactive borders |
| `--sx-text-primary` | `#11151C` | Primary headings & body |
| `--sx-text-secondary` | `#4B5566` | Captions, metadata |
| `--sx-text-muted` | `#6B7587` | Subtle hints |
| `--sx-accent-primary` | `#2E5BEA` | Primary actions (AA contrast on white) |
| `--sx-accent-secondary` | `#6B4CE6` | AI / Knowledge graph accent |
| `--sx-status-success` | `#138A5A` | Success / mastered |
| `--sx-status-warning` | `#B26B00` | Warning / pending |
| `--sx-status-danger` | `#C93232` | Danger / error |
| `--sx-status-info` | `#186F9E` | Info / offline |

> **High-Contrast Mode:** Optional override raises borders to `≥ 3:1`, sharpens focus rings (`2px solid` + `2px` offset), and eliminates translucent surfaces entirely.

> **Non-Color Status Rule:** Every status indicator pairs color with an **icon and/or text label** (e.g., `✓ Mastered`, `▲ Needs Revision`, `● Marked for Review`).

---

## 3. Typography & Multilingual Support

- **Primary UI Font:** `Inter` (bundled locally or system fallback stack: `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`) — offline-safe, zero CDN dependency.
- **Devanagari (Hindi) Support:** `Noto Sans Devanagari` (optional subset / system fallback: `'Noto Sans Devanagari', 'Kohinoor Devanagari', sans-serif`) so Hindi and Hinglish render cleanly with proper line-height (`1.6`).
- **Monospace (Math codes, timers, shortcuts, coding lab):** `JetBrains Mono` / `ui-monospace, monospace` with `tabular-nums` on timers, scores, and analytics tables.
- **Math Typesetting:** `KaTeX` (MIT) with bundled fonts for offline equation rendering.

| Role | Size (Base `16px`) | Weight | Line Height |
|---|---|---|---|
| Display / Hero (Showcase) | `2.5rem–3.5rem` clamp | 700 | 1.1 |
| Page Title (`h1`) | `1.5rem` (`24px`) | 600 | 1.25 |
| Section Heading (`h2`) | `1.125rem` (`18px`) | 600 | 1.35 |
| Card Title (`h3`) | `0.9375rem` (`15px`) | 600 | 1.4 |
| Body | `0.875rem–0.9375rem` | 400 | 1.55 |
| Small / Meta | `0.75rem` (`12px`) | 500 | 1.4 |
| Micro / Badge | `0.6875rem` (`11px`) | 600 | 1.2 |

Supports user-adjustable text scale (`85%`, `100%`, `115%`, `130%`, `150%`).

---

## 4. Spacing, Radii, Elevation & Motion

- **Spacing Scale (4px grid):** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64` (`--sx-space-*`).
- **Border Radius:** `sm: 6px`, `md: 8px`, `lg: 12px`, `xl: 16px`, `full: 9999px`. (Avoid turning every element into pill cards.)
- **Elevation:** Prefer `1px` crisp borders over heavy shadows; reserve subtle shadow solely for floating overlays (modals, command palette, tooltips).
- **Motion:** Functional transitions only (`120ms–200ms`, `cubic-bezier(0.2, 0, 0, 1)`). In `reduced-motion` or Low-Resource Mode, durations collapse to `0ms`.
- **Icons:** `lucide-react` (ISC), uniform `1.75px` stroke, `16px/20px/24px` sizes. Never mix icon packs.

---

## 5. Brand Identity Deliverables (Phase 1)

- Custom minimalist **Synadex logo** (SVG geometric mark representing synthesis/index + wordmark)
- App icons (`192x192`, `512x512`, maskable PWA, Windows `.ico`, macOS `.icns`, Android adaptive icons)
- Favicon (`svg` + `ico`)
- Minimal splash screen (light & dark, instant transition — never artificial delay)
- Custom minimalist SVG empty-state illustrations (zero external image downloads)

---

## 6. Responsive & Device-Adaptive Layout Matrix

| Breakpoint | Target Devices | Navigation Pattern | Layout Strategy |
|---|---|---|---|
| `< 640px` (`xs`) | Small & budget Android phones | Bottom navigation bar (5 core slots + More drawer) | Single column, sticky header, `44×44px` min touch targets, mobile quick-action FAB/sheet |
| `640px–767px` (`sm`) | Large phones / small landscape | Bottom bar or compact rail | 1–2 columns, CBT palette as slide-over drawer |
| `768px–1023px` (`md`) | Tablets & stylus devices | Collapsible icon rail (left or **right for left-handed stylus pref**) | 2-column dashboard, split PDF/notes pane |
| `1024px–1279px` (`lg`) | Chromebooks, older laptops | Compact sidebar (`220px`, collapsible) | 2–3 column dashboard, persistent CBT question palette |
| `1280px–1535px` (`xl`) | Standard desktop monitors | Full sidebar (`248px`) + optional right inspector | 3–4 column customizable grid |
| `≥ 1536px` (`2xl`) | Ultrawide displays | Full sidebar + centered readable max-width (`1600px`) | Expanded analytics / split workspace panes |

---

## 7. Standard UI State Contract (Mandatory for Every View)

Per `AGENT_RULES.md` §4, every feature view implements all five explicit states:
1. **Loading:** Lightweight skeleton (no spinning full-page blockers unless mutating).
2. **Empty:** Clear explanation + primary action button (never blank white screen, never fake sample data disguised as real data).
3. **Error:** Plain-language message + error code/detail disclosure + retry/recovery action.
4. **Offline:** Nonintrusive status chip/banner distinguishing cached local functionality (full) vs network-only actions (queued/unavailable).
5. **Success:** Crisp confirmation toast/inline feedback with undo where applicable.

---

## 8. Core Component Inventory (`packages/ui`)

- **Primitives:** Button, IconButton, Input, Textarea, Select, Checkbox, Switch, Radio, Slider, Tabs, Dialog/Modal, Drawer/Sheet, Popover, Tooltip, Badge, Toast, Card, Divider, Accordion, ProgressBar, ProgressRing, Kbd, Avatar/Mark.
- **Navigation:** Sidebar, BottomNav, TopBar, Breadcrumbs, CommandPalette (`Ctrl+K`/`Cmd+K`), SettingsLayout, HelpDrawer.
- **Data & Study:** VirtualList, DataTable (sortable/filterable), ChartWrapper (w/ accessible table toggle for all 11 chart types), CalendarGrid, Heatmap, MathBlock (`KaTeX`), QuestionCard, TimerDisplay (`tabular-nums`), FormulaCard, FreehandCanvas (`perfect-freehand`).
- **System:** StateEmpty, StateError, StateLoading, StateOffline, PermissionDialog, PlatformLimitNotice, AIGeneratedBadge, ConfirmDestructiveModal.

---

## 9. Adaptive 3D & Graphics Policy

- Default graphics tier detected once on startup (`hardwareConcurrency`, `deviceMemory`, WebGL availability, `prefers-reduced-motion`).
- **Tier 0 (Fallback / Low-Power / 3D Disabled):** Pure crisp 2D SVG/Canvas — zero WebGL bundle downloaded.
- **Tier 1 (Standard):** Interactive 2D graphs (`cytoscape`), smooth micro-transitions.
- **Tier 2 (Capable GPU + user enabled):** Lazy-loaded optional 3D (Three.js) for Knowledge Graph 3D mode, Interactive Simulations (P9), and Showcase hero (P10).
- Global **"Disable 3D Effects"** switch available in Settings → Performance & Accessibility.

---

## 10. Accessibility Checklist (WCAG 2.2 AA)

- Full keyboard operability (`Tab`, `Shift+Tab`, arrows, `Enter`, `Space`, `Esc`, `Ctrl/Cmd+K`).
- Skip-to-content link and semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`).
- Visible `:focus-visible` indicator on every interactive element.
- ARIA roles/labels on custom widgets (CBT palette, drag-and-drop dashboard reorder buttons as keyboard alternative, modals w/ focus trap).
- Automated `axe-core` checks in Playwright E2E + manual screen-reader spot check before v1.0.
- Left-handed stylus mode swaps floating toolbars/palette dock side.
