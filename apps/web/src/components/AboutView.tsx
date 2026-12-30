import { Download } from 'lucide-react';
import { APP_VERSION } from '@synadex/sync';
import { Badge, Button, Card, SynadexLogo } from '@synadex/ui';
import { useAppStore } from '../store';

const THIRD_PARTY_NOTICES = [
  { name: 'react / react-dom', license: 'MIT', purpose: 'UI framework' },
  { name: 'vite & vite-plugin-pwa', license: 'MIT', purpose: 'Build tooling & offline service worker' },
  { name: 'tailwindcss', license: 'MIT', purpose: 'CSS utilities bound to Synadex tokens' },
  { name: 'lucide-react', license: 'ISC', purpose: 'Vector icon system' },
  { name: 'zustand', license: 'MIT', purpose: 'Client state store' },
  { name: 'zod', license: 'MIT', purpose: 'Runtime schema validation' },
  { name: '@sqlite.org/sqlite-wasm', license: 'Public Domain', purpose: 'Primary web SQLite OPFS engine' },
  { name: 'dexie', license: 'Apache-2.0', purpose: 'IndexedDB fallback engine' },
  { name: 'motion', license: 'MIT', purpose: 'Declarative spring animations & layout transitions' },
  { name: 'gsap', license: "Standard 'no charge' license", purpose: 'Choreographed staggers & numeric counters' },
  { name: 'lenis', license: 'MIT', purpose: 'Optional smooth scroll (disabled on reduced motion)' },
  { name: '@formkit/auto-animate', license: 'MIT', purpose: 'Zero-config list reflow transitions' },
  { name: '@fontsource/newsreader', license: 'OFL-1.1', purpose: 'Offline editorial display serif font' },
  { name: '@fontsource/instrument-sans', license: 'OFL-1.1', purpose: 'Offline geometric humanist UI font' },
  { name: '@fontsource/jetbrains-mono', license: 'OFL-1.1', purpose: 'Offline tabular monospace font' },
  { name: 'katex', license: 'MIT', purpose: 'Offline math typesetting' },
  { name: 'ts-fsrs', license: 'MIT', purpose: 'FSRS spaced-repetition scheduler' },
  { name: 'cytoscape', license: 'MIT', purpose: 'Interactive 2D knowledge graph' },
  { name: 'perfect-freehand', license: 'MIT', purpose: 'Pressure-sensitive freehand ink strokes' },
  { name: 'pdfjs-dist', license: 'Apache-2.0', purpose: 'Offline PDF rendering & embedded text extraction' }
];

function triggerDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Displays all 15 required About items from SYNADEX_MASTER.md §9. */
export function AboutView() {
  const exportDiagnosticsJson = useAppStore((s) => s.exportDiagnosticsJson);
  const notifyToast = useAppStore((s) => s.notifyToast);
  const activeEngine = useAppStore((s) => s.activeEngine);
  const isOnline = useAppStore((s) => s.isOnline);
  const openManual = useAppStore((s) => s.openManual);

  const handleDiagnostics = async () => {
    const json = await exportDiagnosticsJson();
    triggerDownload(`synadex-diagnostics-${APP_VERSION}.json`, json);
    notifyToast('Sanitized diagnostics exported locally.', 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
          paddingBottom: 18,
          borderBottom: '1px solid var(--sx-border-hairline)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <SynadexLogo size={42} />
          <div>
            <h1 className="sx-display" style={{ margin: 0, fontSize: '2.1rem' }}>Synadex</h1>
            <p className="sx-mono" style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>
              Version {APP_VERSION} · Build web-core · MIT License
            </p>
          </div>
        </div>
        <Badge tone="success">Offline-first</Badge>
      </header>

      <Card padding={22}>
        <h2 className="sx-display" style={{ margin: '0 0 14px', fontSize: '1.25rem' }}>Mission &amp; Project Info</h2>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, margin: 0, fontSize: '0.875rem' }}>
          <div><dt className="sx-eyebrow">App Name</dt><dd style={{ margin: '4px 0 0', fontWeight: 500 }}>Synadex</dd></div>
          <div><dt className="sx-eyebrow">Version / Build</dt><dd className="sx-tabular sx-mono" style={{ margin: '4px 0 0' }}>{APP_VERSION} (web-core)</dd></div>
          <div><dt className="sx-eyebrow">Developer</dt><dd style={{ margin: '4px 0 0' }}>Synadex Contributors (Open Source)</dd></div>
          <div><dt className="sx-eyebrow">License</dt><dd style={{ margin: '4px 0 0' }}>MIT License (see LICENSE)</dd></div>
          <div><dt className="sx-eyebrow">Mission</dt><dd style={{ margin: '4px 0 0', color: 'var(--sx-text-secondary)' }}>Zero-cost, privacy-respecting, offline-first study OS for Indian competitive exams and school learners.</dd></div>
          <div><dt className="sx-eyebrow">GitHub Repository</dt><dd style={{ margin: '4px 0 0', color: 'var(--sx-text-secondary)' }}><a href="https://github.com/shinuXcode/Synadex" target="_blank" rel="noreferrer" style={{ color: 'var(--sx-accent-primary)' }}>github.com/shinuXcode/Synadex</a></dd></div>
          <div><dt className="sx-eyebrow">Public Website</dt><dd style={{ margin: '4px 0 0', color: 'var(--sx-text-secondary)' }}>Static showcase ready in <code>apps/showcase/</code> (Vercel-ready)</dd></div>
          <div><dt className="sx-eyebrow">Contact &amp; Feedback</dt><dd style={{ margin: '4px 0 0', color: 'var(--sx-text-secondary)' }}>GitHub Issues on shinuXcode/Synadex (local-only, zero telemetry).</dd></div>
          <div><dt className="sx-eyebrow">Update Availability</dt><dd style={{ margin: '4px 0 0' }}>{isOnline ? 'Local build 0.1.0 (no remote update feed configured yet)' : 'Offline — updates checked only when online'}</dd></div>
          <div><dt className="sx-eyebrow">Active Storage Engine</dt><dd className="sx-mono" style={{ margin: '4px 0 0' }}>{activeEngine ?? '—'}</dd></div>
        </dl>
      </Card>

      <Card padding={22}>
        <h2 className="sx-display" style={{ margin: '0 0 10px', fontSize: '1.25rem' }}>Release Notes (0.1.0)</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.875rem', color: 'var(--sx-text-secondary)', display: 'flex', flexDirection: 'column', gap: 6, maxWidth: '68ch' }}>
          <li>Single-active-engine local storage: SQLite WASM (opfs-sahpool) primary + Dexie fallback.</li>
          <li>SHA-256 verified backup &amp; restore with optional Web Crypto AES-GCM-256 encryption.</li>
          <li>Graphite &amp; Paper monograph design system (Dark / Light / System / High-Contrast), self-hosted Newsreader, Instrument Sans &amp; JetBrains Mono fonts.</li>
          <li>22-module registry, 18-category searchable Settings, 12-step skippable onboarding.</li>
          <li>Offline 20-topic User Manual, Ctrl+K Command Center, and local Notifications center.</li>
        </ul>
      </Card>

      <Card padding={22}>
        <h2 className="sx-display" style={{ margin: '0 0 6px', fontSize: '1.25rem' }}>Third-Party Open-Source Licenses</h2>
        <p style={{ margin: '0 0 14px', fontSize: '0.8125rem', color: 'var(--sx-text-muted)' }}>
          Full attribution register maintained in <code>OPEN_SOURCE_NOTICES.md</code>. Rejected: tldraw (paid production key) and Electron.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table className="sx-table">
            <thead>
              <tr>
                <th>Package</th>
                <th>License</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {THIRD_PARTY_NOTICES.map((row) => (
                <tr key={row.name}>
                  <td className="sx-mono">{row.name}</td>
                  <td>{row.license}</td>
                  <td style={{ color: 'var(--sx-text-secondary)' }}>{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding={22}>
        <h2 className="sx-display" style={{ margin: '0 0 8px', fontSize: '1.25rem' }}>Privacy Policy, Terms &amp; Diagnostics</h2>
        <p style={{ margin: '0 0 14px', maxWidth: '66ch', fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>
          <strong style={{ color: 'var(--sx-text-primary)' }}>Privacy:</strong> Local-first ownership, zero mandatory telemetry, zero account required (see <code>PRIVACY_POLICY.md</code>).{' '}
          <strong style={{ color: 'var(--sx-text-primary)' }}>Terms:</strong> Provided as-is under the MIT License; verify exam material against official authorities.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="primary" onClick={() => void handleDiagnostics()}>
            <Download size={15} /> Export Diagnostics (JSON)
          </Button>
          <Button onClick={() => openManual('permissions')}>Privacy &amp; Permissions Manual</Button>
        </div>
      </Card>
    </div>
  );
}
