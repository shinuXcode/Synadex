// Generates all 18 static SEO-ready HTML pages, sitemap.xml, and robots.txt for apps/showcase/.
// Zero fabricated testimonials, user counts, ratings, or download stats.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(process.cwd(), 'apps', 'showcase');
const BASE_URL = 'https://example.invalid'; // Replace with real domain before public launch.
mkdirSync(join(OUT, 'assets'), { recursive: true });

const LOGO_SVG = `<svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect width="32" height="32" rx="7" fill="#0f0f0e"/>
  <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="6.25" stroke="rgba(244,240,232,0.18)" stroke-width="0.9"/>
  <path d="M21.75 9.5H12.9A3.25 3.25 0 0 0 12.9 16" stroke="#f4f0e8" stroke-width="2.15" stroke-linecap="round"/>
  <path d="M10.25 22.5H19.1A3.25 3.25 0 0 0 19.1 16" stroke="#f4f0e8" stroke-width="2.15" stroke-linecap="round"/>
  <path d="M16 13.7L18.3 16L16 18.3L13.7 16Z" fill="#e4a348"/>
</svg>`;

const NAV = [
  ['index.html', 'Home'],
  ['features.html', 'Features'],
  ['exams.html', 'Exams'],
  ['focus-shield.html', 'Focus Shield'],
  ['download.html', 'Download'],
  ['docs.html', 'Docs'],
  ['privacy.html', 'Privacy']
];

const PAGES = [
  {
    file: 'index.html',
    title: 'Synadex — Local-First Study Operating System',
    desc: 'Zero-cost, offline-first study operating system for Indian competitive exams and school learners. MIT Licensed, zero telemetry.',
    eyebrow: 'Open-Source Study OS · <span style="white-space:nowrap">Web Core v0.2.0-rc</span>',
    h1: 'Serious exam preparation without subscriptions or cloud lock-in.',
    body: `
      <section class="hero">
        <div>
          <p class="lead">
            Synadex brings exam workspaces, 25 syllabus templates, crash-safe CBT mocks, FSRS revision,
            dimensional formulas, Focus Shield, offline PDF + ink notes, 9 simulations, and consent-gated AI
            into one local-first workspace powered by SQLite WASM (OPFS) or IndexedDB.
          </p>
          <div class="btn-row">
            <a class="btn btn-primary" href="./download.html">Platform Status &amp; Run</a>
            <a class="btn" href="./features.html">Explore All 22 Modules</a>
          </div>
          <p class="mono" style="margin-top:14px">MIT License · 194.5 KB gzip Core Shell · Zero Telemetry · Zero Fake Stats</p>
        </div>
        <div class="hero-3d-stage" data-hero-stage aria-label="Interactive 3D architectural layer preview">
          <div class="hero-3d-stack" data-hero-stack>
            <div class="stack-layer l1"><span>L1 · STORAGE</span><span class="mono">SQLite OPFS / Dexie</span></div>
            <div class="stack-layer l2"><span>L2 · ENGINES</span><span class="mono">CBT · FSRS · KG</span></div>
            <div class="stack-layer l3"><span style="display:flex;justify-content:space-between;align-items:center">L3 · WORKSPACE <span class="stack-dot"></span></span><span class="mono">Local · Offline · Ready</span></div>
          </div>
        </div>
      </section>

      <h2>Interactive Product Previews (Demo Data)</h2>
      <div class="grid-2">
        <div class="demo-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>Exam-Adaptive Dashboard Demo</strong>
            <select aria-label="Preview exam" data-dash-exam>
              <option value="jee-main">JEE Main</option>
              <option value="neet-ug">NEET UG</option>
              <option value="cbse-12">CBSE Class 12</option>
              <option value="gate-cs">GATE CS</option>
            </select>
          </div>
          <div data-dash-bars style="margin-top:12px"></div>
          <p class="mono" style="margin:10px 0 0">Illustrative UI demo only — real app computes every value from local DB rows.</p>
        </div>

        <div class="demo-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>Focus Shield Timer Demo</strong>
            <select aria-label="Demo focus duration" data-focus-mode>
              <option value="1500">Pomodoro (25m)</option>
              <option value="300">Short Break (5m)</option>
              <option value="60">Quick Check (1m)</option>
            </select>
          </div>
          <div data-focus-display style="font-family:ui-monospace,monospace;font-size:2.4rem;font-weight:700;margin:14px 0">25:00</div>
          <div class="btn-row" style="margin-top:0">
            <button type="button" class="btn btn-primary btn-sm" data-focus-toggle>Start Demo</button>
            <button type="button" class="btn btn-sm" data-focus-reset>Reset</button>
          </div>
          <p class="mono" style="margin:10px 0 0">Web/PWA cannot block OS apps; native shields deferred to P11A/B.</p>
        </div>
      </div>

      <h2>Interactive Planner, Graph &amp; Architecture Demos</h2>
      <div class="grid-2">
        <div class="demo-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>Study Planner &amp; Safe Reschedule Demo</strong>
            <span class="mono" data-planner-count>1/2 complete</span>
          </div>
          <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" data-planner-task/> Revise Electrostatics derivations (45m)</label>
          <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" data-planner-task checked/> Review 12 due FSRS cards (15m)</label>
          <div class="btn-row" style="margin-top:8px">
            <button type="button" class="btn btn-sm" data-planner-reschedule>Preview Auto-Reschedule Diff</button>
            <button type="button" class="btn btn-primary btn-sm" data-planner-apply hidden>Apply Preview</button>
          </div>
          <p class="mono" data-planner-note style="margin:10px 0 0">Click to preview approval-based rescheduling.</p>
        </div>

        <div class="demo-box">
          <strong>Knowledge Graph Node Inspector</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">
            <button type="button" class="btn btn-sm" data-kg-node="Exam Root: adapts automatically to JEE, NEET, CBSE, GATE, UPSC, or custom exams.">Exam</button>
            <button type="button" class="btn btn-sm" data-kg-node="Prerequisite Gap: highlights unresolved mistakes linked to upstream chapters.">Mistake Gap</button>
            <button type="button" class="btn btn-sm" data-kg-node="FSRS Card: spaced-repetition deck linked directly to weak topics.">Flashcard</button>
            <button type="button" class="btn btn-sm" data-kg-node="Formula Node: dimensional [M,L,T,I,Θ] checked equation.">Formula</button>
          </div>
          <p class="muted" data-kg-info style="margin:0">Select a node to inspect how Synadex links concepts without JEE lock-in.</p>
        </div>
      </div>

      <div class="demo-box">
        <strong>Interactive Architecture Diagram (Click a Layer)</strong>
        <div role="group" aria-label="Architecture layers" style="display:grid;gap:8px;margin-top:12px">
          <button type="button" class="arch-layer" aria-pressed="true" data-arch-layer="Lazy-loaded React 19 UI views (194.5 KB gzip core shell). All 22 modules toggleable.">1. Presentation Shell &amp; Design System (@synadex/ui)</button>
          <button type="button" class="arch-layer" aria-pressed="false" data-arch-layer="Pure TypeScript + Zod engines: CBT grading, ts-fsrs, 17 metrics, 9 sims, 10 coding tools, 16 AI capabilities.">2. Modular Domain Engines (@synadex/core, /packs, /phase9)</button>
          <button type="button" class="arch-layer" aria-pressed="false" data-arch-layer="Single active runtime engine: SQLite WASM OPFS worker (primary) OR Dexie IndexedDB (fallback). Never dual-write.">3. Local-First Persistence (@synadex/database + @synadex/sync)</button>
        </div>
        <p class="muted" data-arch-out style="margin:12px 0 0">Lazy-loaded React 19 UI views (194.5 KB gzip core shell). All 22 modules toggleable.</p>
      </div>

      <h2>Verified Product Screenshots (Light Mode)</h2>
      <p class="muted">Real Playwright captures of the running Synadex Web Core — zero mockups, zero edited metrics.</p>
      <div class="shot-grid">
        <figure class="shot-card reveal">
          <picture><source srcset="./assets/screenshots/sims-3d-kg.webp" type="image/webp"/><img src="./assets/screenshots/sims-3d-kg.png" alt="Synadex Advanced Lab showing Chemistry Bohr simulation and 8 VSEPR geometries in Light Mode" width="1280" height="800" loading="lazy"/></picture>
          <figcaption><strong>Simulations &amp; 3D Knowledge Graph</strong>9 analytical models + zero-dependency GPU-gated 3D graph panel.</figcaption>
        </figure>
        <figure class="shot-card reveal">
          <picture><source srcset="./assets/screenshots/coding-workspace.webp" type="image/webp"/><img src="./assets/screenshots/coding-workspace.png" alt="Synadex Coding Workspace running a step-by-step zero-eval dry run in Light Mode" width="1280" height="800" loading="lazy"/></picture>
          <figcaption><strong>Safe Coding Workspace</strong>Step-by-step tracing, truth tables, dynamic flowcharts, Big-O, and challenges with zero <code>eval()</code>.</figcaption>
        </figure>
        <figure class="shot-card reveal">
          <picture><source srcset="./assets/screenshots/signed-packs.webp" type="image/webp"/><img src="./assets/screenshots/signed-packs.png" alt="Synadex Packs and Plugins view verifying a signed .synadex-pack bundle with HMAC-SHA256" width="1280" height="800" loading="lazy"/></picture>
          <figcaption><strong>Signed .synadex-pack Bundles</strong>Real DB exports, SHA-256 + optional HMAC-SHA256 checks, and §36 plugin registry.</figcaption>
        </figure>
      </div>`
  },
  {
    file: 'features.html',
    title: 'Features — Synadex Study OS',
    desc: 'All 22 local-first study modules across P2–P9 plus honest comparison table.',
    eyebrow: 'All 22 Live Modules',
    h1: 'Every study workflow behind clean progressive disclosure.',
    body: `
      <div class="grid-3">
        <div class="card"><h3>Study Hub (P2)</h3><p class="muted">Exam-adaptive dashboard, isolated workspaces, 10-field exam builder, planner w/ holidays &amp; undo reschedule, 11 goal types.</p></div>
        <div class="card"><h3>Practice &amp; CBT (P3)</h3><p class="muted">14 question types, KaTeX, 12 practice modes, RFC-4180 CSV import, crash-safe CBT, 18 real metrics, mistake notebook w/ ink.</p></div>
        <div class="card"><h3>Mastery &amp; Graph (P4)</h3><p class="muted">7-format ts-fsrs, 26 CC0 formulas, dimensional checker, 11 chart types + table fallback, dynamic Cytoscape 2D KG.</p></div>
        <div class="card"><h3>Focus Shield (P5)</h3><p class="muted">10 modes, custom blocking profiles, PBKDF2 PIN lock + delay + recovery, 4-prompt reflection, 8 local metrics.</p></div>
        <div class="card"><h3>Library &amp; Sync (P6)</h3><p class="muted">Lazy offline PDF reader, 12 library types, perfect-freehand ink SVG, Connect hub, 7-provider BYOC, conflict resolver, ICS.</p></div>
        <div class="card"><h3>Logic, Discovery &amp; Lab (P7–P9)</h3><p class="muted">10-step gated Logic Trainer, 16 AI capabilities (EN/HI/Hinglish), legal exam crawler, 9 sims, 10 coding tools, signed .synadex-pack.</p></div>
      </div>
      <h2>Architecture Comparison</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Capability</th><th>Synadex Web Core</th><th>Typical Cloud Subscription App</th></tr></thead>
        <tbody>
          <tr><td>Account / Subscription</td><td>None required (MIT, \$0)</td><td>Often required</td></tr>
          <tr><td>Data Ownership</td><td>Local SQLite WASM OPFS / IndexedDB</td><td>Vendor cloud servers</td></tr>
          <tr><td>Offline Operation</td><td>Full core PWA precached (76 entries)</td><td>Usually limited</td></tr>
          <tr><td>AI Privacy</td><td>Off by default; per-request consent</td><td>Often always-on</td></tr>
          <tr><td>Fake Ranks / PYQs</td><td>Zero fabricated stats or PYQs</td><td>Varies</td></tr>
        </tbody>
      </table></div>
      <h2>Captured App Screens</h2>
      <div class="shot-grid">
        <figure class="shot-card"><picture><source srcset="./assets/screenshots/sims-3d-kg.webp" type="image/webp"/><img src="./assets/screenshots/sims-3d-kg.png" alt="Synadex simulations and 3D knowledge graph in Light Mode" width="1280" height="800" loading="lazy"/></picture><figcaption><strong>Advanced Lab (P9)</strong>Interactive models &amp; optional 3D graph.</figcaption></figure>
        <figure class="shot-card"><picture><source srcset="./assets/screenshots/coding-workspace.webp" type="image/webp"/><img src="./assets/screenshots/coding-workspace.png" alt="Synadex coding workspace step dry-run in Light Mode" width="1280" height="800" loading="lazy"/></picture><figcaption><strong>Coding Workspace (P9)</strong>10 offline safe tools.</figcaption></figure>
        <figure class="shot-card"><picture><source srcset="./assets/screenshots/signed-packs.webp" type="image/webp"/><img src="./assets/screenshots/signed-packs.png" alt="Synadex signed pack verification in Light Mode" width="1280" height="800" loading="lazy"/></picture><figcaption><strong>Signed Packs (P9)</strong>Checksums, HMAC &amp; §36 plugin registry.</figcaption></figure>
      </div>`
  },
  {
    file: 'download.html',
    title: 'Download & Platform Status — Synadex',
    desc: 'Honest platform compatibility matrix and build instructions for Web/PWA, Desktop, and Mobile.',
    eyebrow: 'Platform Selector · Honest Status',
    h1: 'Run locally in your browser today.',
    body: `
      <div class="grid-2">
        <div class="demo-box">
          <label for="dev-sel"><strong>Device Compatibility Selector</strong></label><br/>
          <select id="dev-sel" data-device-select style="margin-top:8px;max-width:420px;width:100%">
            <option value="chromium-desktop">Chromium Desktop (Chrome / Edge / Brave)</option>
            <option value="chromium-android">Chromium Android (PWA)</option>
            <option value="firefox-webkit">Firefox / Safari (WebKit)</option>
            <option value="low-ram">Low-Power / Offline Hardware</option>
          </select>
          <p class="muted" data-device-out style="margin:12px 0 0"></p>
        </div>
        <div class="demo-box">
          <label for="plat-sel"><strong>Download Platform Selector</strong></label><br/>
          <select id="plat-sel" data-platform-select style="margin-top:8px;max-width:420px;width:100%">
            <option value="web">Web / PWA (Chromium Desktop &amp; Android)</option>
            <option value="firefox">Firefox / WebKit Browsers</option>
            <option value="desktop">Desktop Installers (Tauri v2 — Phase 11A)</option>
            <option value="android">Android APK/AAB (Capacitor — Phase 11B)</option>
            <option value="ios">iOS App (Capacitor — Phase 11B)</option>
          </select>
          <p class="muted" data-platform-out style="margin:12px 0 0"></p>
        </div>
      </div>
      <h2>Run From Source (No Cloud Required)</h2>
      <div class="card mono">git clone https://github.com/shinuXcode/Synadex.git<br/>cd Synadex &amp;&amp; npm install<br/>npm run build &amp;&amp; npm run preview</div>`
  },
  {
    file: 'exams.html',
    title: 'Supported Examinations — Synadex',
    desc: '4 starter and 21 expanded schema-validated exam templates covering School, Engineering, Medical, Government, and Higher Education.',
    eyebrow: '25 Syllabus Structure Templates · 0 Fake PYQs',
    h1: 'Schema-driven syllabi — never locked to one exam.',
    body: `
      <div class="demo-box">
        <label for="ex-filter"><strong>Filter Exam Category: </strong></label>
        <select id="ex-filter" data-exam-filter>
          <option value="all">All Categories</option>
          <option value="school">School &amp; Olympiads</option>
          <option value="engineering">Engineering</option>
          <option value="medical">Medical</option>
          <option value="government">Government &amp; Defence</option>
          <option value="higher-ed">Higher Education</option>
        </select>
        <div class="grid">
          <div class="card" data-exam-cat="engineering"><strong>JEE Main &amp; Advanced</strong><p class="muted">Starter packs · MCQ/MSQ/Numerical/Partial</p></div>
          <div class="card" data-exam-cat="engineering"><strong>BITSAT · State CET · Polytechnic</strong><p class="muted">Expanded engineering structures</p></div>
          <div class="card" data-exam-cat="medical"><strong>NEET UG &amp; NEET PG</strong><p class="muted">Medical negative-marking structures</p></div>
          <div class="card" data-exam-cat="school"><strong>CBSE 10/11/12 · ICSE 10 · ISC 12</strong><p class="muted">Board &amp; NCERT aligned templates</p></div>
          <div class="card" data-exam-cat="school"><strong>State Board &amp; IOQM Olympiad</strong><p class="muted">Customizable school structures</p></div>
          <div class="card" data-exam-cat="government"><strong>UPSC CSE · SSC CGL · IBPS PO</strong><p class="muted">Multi-stage Prelims/Mains metadata</p></div>
          <div class="card" data-exam-cat="government"><strong>RRB NTPC · State PSC · NDA · CDS · CTET</strong><p class="muted">Railway, Defence &amp; Teaching templates</p></div>
          <div class="card" data-exam-cat="higher-ed"><strong>GATE CS · CUET UG · UGC NET</strong><p class="muted">Higher-ed MCQ/MSQ/NAT structures</p></div>
        </div>
      </div>`
  },
  {
    file: 'focus-shield.html',
    title: 'Focus Shield — Synadex',
    desc: '10 focus modes, PBKDF2 app lock, reflections, and honest browser vs OS blocking boundaries.',
    eyebrow: 'Phase 5 · Honest Boundaries',
    h1: 'Distraction-aware study sessions without shaming.',
    body: `
      <div class="grid-2">
        <div class="card"><h3>Web/PWA Enforced Today</h3><p class="muted">10 focus modes, persisted active timer, 7 default + custom profiles, grayscale CSS mode, PBKDF2 PIN lock w/ disable delay &amp; Emergency Recovery, 4-prompt Reflection Journal, 8 local metrics.</p></div>
        <div class="card"><h3>Native OS Limits (Deferred P11A/B)</h3><p class="muted">Browsers cannot block other apps, close tabs, or suppress OS notifications. Android UsageStats/Overlay/DND and Desktop hosts helpers ship only in native packages with explicit user consent.</p></div>
      </div>`
  },
  {
    file: 'ai-learning.html',
    title: 'AI Learning & Logic Trainer — Synadex',
    desc: 'Optional, consent-gated AI layer with 16 multilingual capabilities and a 10-step offline Logic Trainer.',
    eyebrow: 'Phase 7 · Disabled by Default',
    h1: 'Think first. AI stays optional and consent-gated.',
    body: `
      <div class="grid-3">
        <div class="card"><h3>10-Step Logic Trainer</h3><p class="muted">Exact §18 steps across 8 domains with Step 6 attempt gate, domain hints, persisted draft, and export to Library Notes.</p></div>
        <div class="card"><h3>16 Multilingual Capabilities</h3><p class="muted">English, हिन्दी, and Hinglish across 3 difficulty levels — works offline via structured outlines or live via Ollama / RAM-only API endpoint.</p></div>
        <div class="card"><h3>Mandatory Human Review Gate</h3><p class="muted">Every draft carries a non-dismissable verification badge. Zero cards enter FSRS until you explicitly approve.</p></div>
      </div>`
  },
  {
    file: 'snotee.html',
    title: 'Snotee Integration — Synadex',
    desc: 'Optional modular ExternalNotesBridge with built-in Markdown + freehand ink fallback and zero invented APIs.',
    eyebrow: 'Phase 6 · Modular Adapter',
    h1: 'Built-in notes work standalone. Snotee stays optional.',
    body: `<div class="card"><h3>Honest Integration Status</h3><p class="muted">REQ-160 sits behind the generic <code>ExternalNotesBridge</code> interface with zero invented Snotee endpoints. Synadex ships built-in Markdown + KaTeX + <code>perfect-freehand</code> SVG ink notes so you never depend on an external app.</p></div>`
  },
  {
    file: 'connect.html',
    title: 'Synadex Connect — Synadex',
    desc: '8-step consent setup, 9 management controls, and permanent Don’t suggest again.',
    eyebrow: 'Phase 6 · Explicit Consent',
    h1: 'No silent pairing. No auto-connects.',
    body: `<div class="card"><p class="muted">Synadex Connect guides optional companion-app linking in 8 clear consent steps, provides 9 management controls including instant disconnect/revoke, and permanently respects <em>Don’t suggest again</em>.</p></div>`
  },
  {
    file: 'byoc.html',
    title: 'BYOC Storage & Sync — Synadex',
    desc: 'Bring Your Own Cloud with 7 providers, SHA-256 conflict detection, and zero silent overwrites.',
    eyebrow: 'Phase 6 · Integration Explorer',
    h1: 'Your files live where you choose.',
    body: `
      <div class="demo-box">
        <label for="int-filter"><strong>Filter Integration Status: </strong></label>
        <select id="int-filter" data-integration-filter>
          <option value="all">All</option>
          <option value="live">Web Core Live</option>
          <option value="pending">Native / Protocol Pending</option>
        </select>
        <div class="table-wrap"><table>
          <thead><tr><th>Integration</th><th>Status</th><th>Notes</th></tr></thead>
          <tbody>
            <tr data-int-status="live"><td>SQLite WASM OPFS Worker</td><td><span class="badge badge-ok">Live</span></td><td>Primary storage engine (single active writer)</td></tr>
            <tr data-int-status="live"><td>Dexie IndexedDB Fallback</td><td><span class="badge badge-ok">Live</span></td><td>Automatic fallback when OPFS unavailable</td></tr>
            <tr data-int-status="live"><td>Local Folder &amp; WebDAV Probe</td><td><span class="badge badge-ok">Live</span></td><td>Zero silent overwrite conflict resolver</td></tr>
            <tr data-int-status="live"><td>Ollama / Offline AI</td><td><span class="badge badge-ok">Live</span></td><td>Consent-gated local inference</td></tr>
            <tr data-int-status="pending"><td>OAuth Cloud Tokens (Drive/Dropbox/OneDrive)</td><td><span class="badge badge-warn">P11B</span></td><td>Native keystore required</td></tr>
            <tr data-int-status="pending"><td>Snotee Adapter (REQ-160)</td><td><span class="badge badge-warn">Contract Pending</span></td><td>Public repo ready to inspect</td></tr>
          </tbody>
        </table></div>
      </div>`
  },
  {
    file: 'privacy.html',
    title: 'Privacy — Synadex',
    desc: 'Zero telemetry, zero accounts, local SQLite storage, AES-GCM-256 encrypted backups, RAM-only AI keys.',
    eyebrow: 'Local-First Privacy',
    h1: 'Zero telemetry. Zero tracking. Local by default.',
    body: `
      <div class="grid-3">
        <div class="card"><h3>No Accounts</h3><p class="muted">Install, study, back up, and restore without ever creating an email login.</p></div>
        <div class="card"><h3>Encrypted Backups</h3><p class="muted">SHA-256 verified archives with optional PBKDF2 + AES-GCM-256 encryption.</p></div>
        <div class="card"><h3>RAM-Only Secrets</h3><p class="muted">Optional external AI keys stay in memory for the current call and clear on unmount.</p></div>
      </div>`
  },
  {
    file: 'docs.html',
    title: 'Documentation — Synadex',
    desc: 'Authoritative engineering docs index covering architecture, schema, testing, and traceability matrix.',
    eyebrow: 'Repository Docs Index',
    h1: 'Transparent engineering documentation.',
    body: `
      <div class="grid-3">
        <div class="card"><h3>Architecture &amp; Schema</h3><p class="muted"><code>docs/ARCHITECTURE.md</code> · <code>docs/DATABASE_SCHEMA.md</code></p></div>
        <div class="card"><h3>Requirements &amp; Progress</h3><p class="muted"><code>docs/REQUIREMENTS_MATRIX.md</code> · <code>docs/PROGRESS.md</code></p></div>
        <div class="card"><h3>Testing &amp; Limitations</h3><p class="muted"><code>docs/TESTING.md</code> · <code>docs/KNOWN_LIMITATIONS.md</code></p></div>
      </div>`
  },
  {
    file: 'manual.html',
    title: 'User Manual Preview — Synadex',
    desc: '20 offline searchable manual topics bundled inside the Synadex PWA.',
    eyebrow: 'Bundled Offline Help',
    h1: '20 searchable topics available with zero internet.',
    body: `<div class="card"><p class="muted">Inside the app, open <strong>User Manual</strong> (or click any <code>?</code> help button) for instant offline search covering workspaces, exams, CBT mocks, mistakes, FSRS, Focus Shield, offline PDFs, BYOC, backup encryption, AI consent, and troubleshooting.</p></div>`
  },
  {
    file: 'roadmap.html',
    title: 'Roadmap — Synadex',
    desc: 'Honest phase-by-phase status from P0 through deferred native packaging P11A/P11B.',
    eyebrow: 'Honest Delivery Tracker',
    h1: 'P0–P10 Web Core verified. Native packaging next.',
    body: `
      <div class="table-wrap"><table>
        <thead><tr><th>Phase</th><th>Scope</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>P0–P1.1</td><td>Architecture, UI shell, SQLite WASM OPFS Worker</td><td><span class="badge badge-ok">Verified</span></td></tr>
          <tr><td>P2–P6</td><td>Study Hub, CBT, Mastery/KG, Focus Shield, Library/BYOC</td><td><span class="badge badge-ok">Verified (Web)</span></td></tr>
          <tr><td>P7–P9</td><td>16 AI capabilities, 21 packs/crawler, 9 sims, signed packs</td><td><span class="badge badge-ok">Verified (Web)</span></td></tr>
          <tr><td>P10</td><td>18-page static showcase website (Vercel-ready)</td><td><span class="badge badge-ok">Built</span></td></tr>
          <tr><td>P11A/P11B</td><td>Tauri v2 Desktop &amp; Capacitor Mobile binaries</td><td><span class="badge badge-warn">Toolchain Needed</span></td></tr>
        </tbody>
      </table></div>`
  },
  {
    file: 'changelog.html',
    title: 'Changelog — Synadex',
    desc: 'Release notes for Synadex v0.2.0-rc and v0.1.0.',
    eyebrow: 'Release History',
    h1: 'Changelog',
    body: `
      <div class="card"><h3>v0.2.0-rc (2026-12-29)</h3><p class="muted">Verified P2–P9 Web Core (` + '59/59' + ` Vitest, 194.5 KB gzip shell, 76 PWA entries), lazy @synadex/core/packs &amp; @synadex/core/phase9, Light Mode axe-core proofs, private GitHub snapshot, and 18-page P10 showcase.</p></div>
      <div class="card" style="margin-top:12px"><h3>v0.1.0 (2026-12-28)</h3><p class="muted">Initial Phase 0 specs, Phase 1 Web Core foundation, Graphite &amp; Paper UI, and SQLite WASM OPFS Worker.</p></div>`
  },
  {
    file: 'open-source.html',
    title: 'Open Source — Synadex',
    desc: 'MIT-licensed stack built on React, TypeScript, Vite, SQLite WASM, Dexie, ts-fsrs, Cytoscape, KaTeX, and pdfjs-dist.',
    eyebrow: 'MIT License',
    h1: 'Built on audited open-source foundations.',
    body: `<div class="card"><p class="muted">Core dependencies include React, TypeScript, Vite, <code>@sqlite.org/sqlite-wasm</code>, Dexie, <code>ts-fsrs</code>, <code>cytoscape</code>, <code>katex</code>, <code>pdfjs-dist</code>, <code>perfect-freehand</code>, <code>motion</code>, <code>gsap</code>, and <code>lucide-react</code>. Full license notices ship in <code>OPEN_SOURCE_NOTICES.md</code>.</p></div>`
  },
  {
    file: 'about.html',
    title: 'About — Synadex',
    desc: 'Mission, honesty principles, and zero-fake-stats commitment behind Synadex.',
    eyebrow: 'Principles',
    h1: 'Honest study software built for ownership.',
    body: `<div class="card"><p class="muted">Synadex avoids fabricated testimonials, invented percentile predictions, fake past-year questions, and hidden network calls. Every metric in the app traces directly to your local database rows.</p></div>`
  },
  {
    file: 'faq.html',
    title: 'FAQ — Synadex',
    desc: 'Frequently asked questions about offline use, privacy, AI, Snotee, exams, and backups.',
    eyebrow: 'Questions & Answers',
    h1: 'Frequently asked questions.',
    body: `
      <details open><summary>Does Synadex require internet or an account?</summary><p class="muted">No. The core PWA works 100% offline with zero login and zero paid APIs.</p></details>
      <details><summary>Are any previous-year questions (PYQs) fabricated?</summary><p class="muted">Never. Built-in packs contain syllabus structure only (<code>containsPyqs: false</code>).</p></details>
      <details><summary>Is AI turned on automatically?</summary><p class="muted">No. AI is disabled by default and requires explicit per-request consent before any outbound call.</p></details>
      <details><summary>Can the web version block other apps on my phone?</summary><p class="muted">No. Browsers enforce sandboxing. Native OS blocking adapters are scoped for Phase 11A/B.</p></details>`
  },
  {
    file: 'contact.html',
    title: 'Contact — Synadex',
    desc: 'Reach the Synadex maintainer through GitHub issues and repository discussions.',
    eyebrow: 'Open Channels',
    h1: 'Contact & Issue Reporting',
    body: `<div class="card"><p class="muted">Report bugs, share verified syllabus schema corrections, or request platform packaging updates via the project repository: <a href="https://github.com/shinuXcode/Synadex">github.com/shinuXcode/Synadex</a> (currently private — publish when ready for public issues).</p></div>`
  }
];

function renderPage(p) {
  const canonical = `${BASE_URL}/${p.file === 'index.html' ? '' : p.file.replace(/\.html$/, '')}`;
  const navHtml = NAV.map(
    ([href, label]) => `<a href="./${href}"${href === p.file ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('');
  const jsonLd = p.file === 'index.html'
    ? `\n    <script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Synadex',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web, PWA',
        license: 'https://opensource.org/licenses/MIT',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        description: p.desc
      })}</script>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${p.title}</title>
    <meta name="description" content="${p.desc}" />
    <link rel="canonical" href="${canonical}" />
    <meta property="og:title" content="${p.title}" />
    <meta property="og:description" content="${p.desc}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${BASE_URL}/assets/og-card.svg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#0f0f0e" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <link rel="stylesheet" href="./assets/styles.css" />${jsonLd}
  </head>
  <body>
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="brand" href="./index.html">${LOGO_SVG}<span>Synadex</span></a>
        <nav class="nav-links" aria-label="Primary navigation">
          ${navHtml}
          <span class="search-wrap">
            <input type="search" class="search-input" aria-label="Search showcase pages" placeholder="Search…" data-site-search />
            <div class="search-results" data-search-results hidden></div>
          </span>
          <button type="button" class="theme-btn" data-theme-toggle>Light Mode</button>
        </nav>
      </div>
    </header>
    <main id="main-content" class="container">
      <div class="eyebrow">${p.eyebrow}</div>
      <h1>${p.h1}</h1>
      ${p.body}
    </main>
    <footer class="container">
      <div class="footer-grid">
        <div><strong>Product</strong><a href="./features.html">Features</a><a href="./exams.html">Supported Exams</a><a href="./focus-shield.html">Focus Shield</a><a href="./ai-learning.html">AI Learning</a></div>
        <div><strong>Integrations</strong><a href="./snotee.html">Snotee Bridge</a><a href="./connect.html">Synadex Connect</a><a href="./byoc.html">BYOC Storage</a><a href="./download.html">Download</a></div>
        <div><strong>Resources</strong><a href="./docs.html">Documentation</a><a href="./manual.html">User Manual</a><a href="./roadmap.html">Roadmap</a><a href="./changelog.html">Changelog</a></div>
        <div><strong>Project</strong><a href="./privacy.html">Privacy</a><a href="./open-source.html">Open Source</a><a href="./about.html">About</a><a href="./faq.html">FAQ</a><a href="./contact.html">Contact</a></div>
      </div>
      <div class="mono">Synadex — MIT Licensed. Zero fabricated testimonials, user counts, ratings, or PYQs. Verify official exam notices directly.</div>
    </footer>
    <script src="./assets/showcase.js" defer></script>
  </body>
</html>
`;
}

for (const page of PAGES) {
  writeFileSync(join(OUT, page.file), renderPage(page));
}

const sitemapEntries = PAGES.map((p) => {
  const path = p.file === 'index.html' ? '' : p.file.replace(/\.html$/, '');
  return `  <url><loc>${BASE_URL}/${path}</loc><changefreq>monthly</changefreq></url>`;
}).join('\n');

writeFileSync(
  join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`
);

writeFileSync(
  join(OUT, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${BASE_URL}/sitemap.xml\n`
);

console.log(`Generated ${PAGES.length} showcase pages + sitemap.xml + robots.txt in apps/showcase/.`);
