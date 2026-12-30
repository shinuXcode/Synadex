import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { getStroke } from 'perfect-freehand';
import {
  BookMarked,
  BookOpen,
  Calendar,
  Download,
  Eraser,
  FolderOpen,
  GitMerge,
  Plus,
  Trash2,
  Upload
} from 'lucide-react';
import {
  BYOC_PROVIDERS,
  BYOC_SETUP_STEPS,
  CONNECT_MGMT_CONTROLS,
  CONNECT_SETUP_STEPS,
  detectSyncConflict,
  exportTasksToIcsWithRecurrence,
  importTasksFromIcsWithRecurrence,
  LIBRARY_CONTENT_TYPES,
  resolveSyncConflict,
  UNVERIFIED_SNOTEE_BRIDGE,
  type StagedBookItem,
  type StudyTask,
  type SyncConflictRecord
} from '@synadex/core';
import { sha256Hex } from '@synadex/sync';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Input,
  PageIconFrame,
  Select,
  StateEmpty,
  StateError,
  StateLoading,
  StateSuccess
} from '@synadex/ui';
import { MathText } from '../components/MathText';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

const PdfReaderPanel = lazy(() => import('../components/PdfReaderPanel').then((m) => ({ default: m.PdfReaderPanel })));
const ClassNotesPanel = lazy(() => import('../components/ClassNotesPanel').then((m) => ({ default: m.ClassNotesPanel })));
const OcrPanel = lazy(() => import('../components/OcrPanel').then((m) => ({ default: m.OcrPanel })));
const DocumentIntelligencePanel = lazy(() => import('../components/DocumentIntelligencePanel').then((m) => ({ default: m.DocumentIntelligencePanel })));
const TheoryLibraryPanel = lazy(() => import('../components/TheoryLibraryPanel').then((m) => ({ default: m.TheoryLibraryPanel })));

interface NoteItem {
  title: string;
  body: string;
  tags: string;
  sha256: string;
  contentType?: string;
}

interface DrawingItem {
  title: string;
  paths: string[];
}

interface SyncConfigRecord {
  snoteeDismissed: boolean;
  connectPaused?: boolean;
  providerId?: string;
  webdavUrl: string;
}

function pointsToSvgPath(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length]!;
      acc.push(x0!, y0!, (x0! + x1!) / 2, (y0! + y1!) / 2);
      return acc;
    },
    ['M', ...stroke[0]!, 'Q'] as Array<string | number>
  );
  d.push('Z');
  return d.join(' ');
}

export function LibraryView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);

  const notes = useEntityCollection<NoteItem>('notes', false);
  const libraryBooks = useEntityCollection<StagedBookItem>('library_books', false);
  const drawings = useEntityCollection<DrawingItem>('drawings', false);
  const tasks = useEntityCollection<StudyTask>('tasks', true);
  const connectPrefs = useEntityCollection<SyncConfigRecord>('sync_config', false);
  const conflictsCol = useEntityCollection<SyncConflictRecord>('sync_conflicts', false);

  const [tab, setTab] = useState<'class-notes' | 'ocr' | 'intelligence' | 'theory' | 'notes' | 'pdf' | 'books' | 'canvas' | 'connect' | 'byoc' | 'ics'>('class-notes');
  const [nTitle, setNTitle] = useState('');
  const [nBody, setNBody] = useState('');
  const [nTags, setNTags] = useState('');
  const [nType, setNType] = useState<string>(LIBRARY_CONTENT_TYPES[1]);
  const [nSearch, setNSearch] = useState('');

  // perfect-freehand stylus canvas
  const [paths, setPaths] = useState<string[]>([]);
  const [activePts, setActivePts] = useState<Array<[number, number, number]>>([]);
  const [drawTitle, setDrawTitle] = useState('Scratch Sketch');
  const svgRef = useRef<SVGSVGElement>(null);

  // Connect 8-step wizard
  const [connectStep, setConnectStep] = useState(0);

  // BYOC 7-provider / 7-step setup + live connectivity probe
  const storedSync = connectPrefs.items[0]?.data;
  const [providerId, setProviderId] = useState<string>('local-folder');
  const [webdavUrl, setWebdavUrl] = useState('');
  const [folderName, setFolderName] = useState<string | null>(null);
  const [byocTestMsg, setByocTestMsg] = useState<string | null>(null);
  const [byocStep, setByocStep] = useState(0);
  const [icsInput, setIcsInput] = useState('');
  const icsFileRef = useRef<HTMLInputElement>(null);

  const snoteeDismissed = Boolean(storedSync?.snoteeDismissed);

  useEffect(() => {
    if (storedSync?.webdavUrl) setWebdavUrl(storedSync.webdavUrl);
    if (storedSync?.providerId) setProviderId(storedSync.providerId);
  }, [storedSync?.webdavUrl, storedSync?.providerId]);

  useEffect(() => {
    void setContinuation({ route: 'library', label: 'Library & Sync', detail: `Tab: ${tab}` });
  }, [tab, setContinuation]);

  const saveSyncPref = async (patch: Partial<SyncConfigRecord>) => {
    await connectPrefs.upsert(
      {
        snoteeDismissed: patch.snoteeDismissed ?? snoteeDismissed,
        connectPaused: patch.connectPaused ?? Boolean(storedSync?.connectPaused),
        providerId: patch.providerId ?? providerId,
        webdavUrl: patch.webdavUrl ?? storedSync?.webdavUrl ?? webdavUrl
      },
      'main-sync'
    );
  };

  const saveNote = async () => {
    if (!nTitle.trim()) return;
    const hash = await sha256Hex(`${nTitle.trim()}::${nBody}`);
    if (notes.items.some((n) => n.data.sha256 === hash)) {
      notifyToast('Duplicate detected (identical SHA-256 hash).', 'error');
      return;
    }
    await notes.upsert({ title: nTitle.trim(), body: nBody, tags: nTags.trim(), sha256: hash, contentType: nType });
    setNTitle('');
    setNBody('');
    setNTags('');
    notifyToast('Note saved locally with SHA-256 hash.', 'success');
  };

  const getLocalPoint = (e: React.PointerEvent<SVGSVGElement>): [number, number, number] => {
    const rect = svgRef.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top, e.pressure || 0.5];
  };

  const exportSketchSvg = () => {
    const body = paths.map((d) => `<path d="${d}" fill="#181612"/>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 360">${body}</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${drawTitle.replace(/\s+/g, '-').toLowerCase() || 'sketch'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pickLocalFolder = async () => {
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<{ name: string }> }).showDirectoryPicker;
    if (!picker) {
      notifyToast('File System Access API is only available in Chromium-based browsers.', 'error');
      return;
    }
    try {
      const handle = await picker();
      setFolderName(handle.name);
      notifyToast(`Selected local folder "${handle.name}" for manual export.`, 'success');
    } catch {
      // Cancelled by user.
    }
  };

  const testWebdavEndpoint = async () => {
    if (!/^https:\/\//i.test(webdavUrl.trim())) {
      setByocTestMsg('Enter an https:// WebDAV/Nextcloud endpoint first.');
      return;
    }
    try {
      const res = await fetch(webdavUrl.trim(), { method: 'OPTIONS' });
      setByocTestMsg(`Reachable: HTTP ${res.status} (zero credentials stored in plaintext).`);
    } catch (err) {
      setByocTestMsg(`Unreachable or CORS blocked: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const simulateConflictTest = async () => {
    const c = detectSyncConflict({
      entityKey: 'note:demo-conflict',
      baseHash: 'base-sha-000',
      localHash: 'local-sha-111',
      remoteHash: 'remote-sha-222',
      localSummary: 'Local desktop note revision',
      remoteSummary: 'Remote tablet note revision',
      localUpdatedAt: Date.now() - 5000,
      remoteUpdatedAt: Date.now()
    });
    if (c) {
      await conflictsCol.upsert(c, c.id);
      notifyToast('Divergent edit flagged — choose Keep Local, Keep Remote, or Keep Both.', 'success');
    }
  };

  const handleResolveConflict = async (recId: string, conflict: SyncConflictRecord, choice: 'keep-local' | 'keep-remote' | 'keep-both') => {
    const out = resolveSyncConflict(conflict, choice);
    await conflictsCol.upsert(out.conflict, recId);
    notifyToast(`Conflict resolved (${choice}) — ${out.outputs.length} record(s) preserved, 0 silent overwrites.`, 'success');
  };

  const downloadIcs = () => {
    const text = exportTasksToIcsWithRecurrence(tasks.items.map((t) => ({ ...t.data, id: t.id })));
    const blob = new Blob([text], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'synadex-planner.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportIcs = async () => {
    const imported = importTasksFromIcsWithRecurrence(icsInput);
    for (const item of imported) {
      await tasks.upsert({ ...item, id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
    }
    setIcsInput('');
    notifyToast(`Imported ${imported.length} events (RRULE preserved) into Study Planner.`, 'success');
  };

  const filteredNotes = notes.items.filter((n) =>
    `${n.data.title} ${n.data.body} ${n.data.tags} ${n.data.contentType ?? ''}`.toLowerCase().includes(nSearch.trim().toLowerCase())
  );

  const openConflicts = conflictsCol.items.filter((c) => !c.data.resolved);
  const selectedProvider = BYOC_PROVIDERS.find((p) => p.id === providerId) ?? BYOC_PROVIDERS[0]!;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <BookMarked size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 6 · Offline PDF, Ink, Connect &amp; BYOC</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Library &amp; Sync
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.88rem' }}>
              Offline pdfjs-dist reader, hash-checked notes (12 types), ink canvas, 8-step Connect, 7-provider BYOC &amp; conflict resolver.
            </p>
          </div>
        </div>
      </header>

      <AnimatedTabs
        layoutGroup="library-tabs"
        ariaLabel="Library sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'class-notes', label: 'Class Notes' },
          { id: 'ocr', label: 'OCR & Review' },
          { id: 'intelligence', label: 'Intelligence' },
          { id: 'theory', label: 'Theory Library' },
          { id: 'notes', label: 'Notes', count: notes.items.length },
          { id: 'pdf', label: 'PDF Reader' },
          { id: 'books', label: 'Books & Refs', count: libraryBooks.items.length },
          { id: 'canvas', label: 'Freehand Ink', count: drawings.items.length },
          { id: 'connect', label: 'Connect' },
          { id: 'byoc', label: 'BYOC & Sync', count: openConflicts.length },
          { id: 'ics', label: 'ICS Calendar' }
        ]}
      />

      {tab === 'class-notes' && (
        <Suspense fallback={<StateLoading label="Loading Class Notes & Import…" />}>
          <ClassNotesPanel />
        </Suspense>
      )}

      {tab === 'ocr' && (
        <Suspense fallback={<StateLoading label="Loading Offline OCR & Review…" />}>
          <OcrPanel />
        </Suspense>
      )}

      {tab === 'intelligence' && (
        <Suspense fallback={<StateLoading label="Loading Document Intelligence…" />}>
          <DocumentIntelligencePanel />
        </Suspense>
      )}

      {tab === 'theory' && (
        <Suspense fallback={<StateLoading label="Loading Theory & Formula Library…" />}>
          <TheoryLibraryPanel />
        </Suspense>
      )}

      {tab === 'notes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, marginBottom: 8 }}>
              <Input aria-label="Note title" placeholder="Note title" value={nTitle} onChange={(e) => setNTitle(e.target.value)} />
              <Select aria-label="Content type" value={nType} onChange={(e) => setNType(e.target.value)}>
                {LIBRARY_CONTENT_TYPES.map((ct) => <option key={ct} value={ct}>{ct}</option>)}
              </Select>
              <Input aria-label="Note tags" placeholder="Tags (comma-separated)" value={nTags} onChange={(e) => setNTags(e.target.value)} />
            </div>
            <textarea
              aria-label="Note content"
              rows={4}
              placeholder="Markdown / plain notes (supports $KaTeX$ math)…"
              value={nBody}
              onChange={(e) => setNBody(e.target.value)}
              className="sx-input"
              style={{ padding: 12, minHeight: 100, resize: 'vertical', width: '100%' }}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <Input aria-label="Search notes" placeholder="Search notes & types…" value={nSearch} onChange={(e) => setNSearch(e.target.value)} style={{ maxWidth: 260 }} />
              <Button variant="primary" size="sm" onClick={() => void saveNote()}><Plus size={14} strokeWidth={1.75} /> Save Note (SHA-256 Checked)</Button>
            </div>
          </Card>

          {filteredNotes.length === 0 ? (
            <StateEmpty title="No notes saved" description="Write Markdown + KaTeX notes above. Duplicate notes are caught automatically by SHA-256 hash." />
          ) : (
            <div className="sx-module-grid">
              {filteredNotes.map((n) => (
                <Card key={n.id} padding={16}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <strong>{n.data.title}</strong>
                    <Button size="sm" variant="ghost" aria-label="Delete note" onClick={() => void notes.remove(n.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                  </div>
                  {n.data.contentType && <Badge>{n.data.contentType}</Badge>}
                  <div style={{ fontSize: '0.86rem', color: 'var(--sx-text-secondary)', margin: '8px 0' }}>
                    <MathText text={n.data.body} />
                  </div>
                  <div className="sx-mono" style={{ fontSize: '0.67rem', color: 'var(--sx-text-muted)' }}>
                    sha256: {n.data.sha256.slice(0, 12)}… {n.data.tags ? `· ${n.data.tags}` : ''}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'pdf' && (
        <Suspense fallback={<StateLoading label="Loading offline PDF viewer…" />}>
          <PdfReaderPanel />
        </Suspense>
      )}

      {tab === 'books' && (
        libraryBooks.items.length === 0 ? (
          <StateEmpty title="No approved books yet" description="Use Discovery & Cal → Auto Crawler to fetch legal Open Library book metadata and official links (NCERT, NPTEL, OpenStax) and approve them here." />
        ) : (
          <div className="sx-module-grid">
            {libraryBooks.items.map((b) => (
              <Card key={b.id} padding={14}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 6, marginBottom: 6 }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><BookOpen size={14} strokeWidth={1.75} /> {b.data.title}</strong>
                  <Button size="sm" variant="ghost" aria-label="Delete book reference" onClick={() => void libraryBooks.remove(b.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>{b.data.author}{b.data.year ? ` (${b.data.year})` : ''} · {b.data.examName}</div>
                <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)', marginTop: 4 }}>{b.data.license}</div>
                {/^https?:\/\//i.test(b.data.sourceUrl) && (
                  <a href={b.data.sourceUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: 6, fontSize: '0.78rem', color: 'var(--sx-accent-primary)' }}>Open source ↗</a>
                )}
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'canvas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card padding={16}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }}>
              <Input aria-label="Sketch title" value={drawTitle} onChange={(e) => setDrawTitle(e.target.value)} style={{ maxWidth: 240 }} />
              <Button size="sm" variant="primary" onClick={() => { if (paths.length) { void drawings.upsert({ title: drawTitle, paths }); notifyToast('Sketch saved offline — attachable in Mistake Notebook!', 'success'); } }}>
                Save Sketch
              </Button>
              <Button size="sm" onClick={exportSketchSvg} disabled={paths.length === 0}><Download size={14} strokeWidth={1.75} /> Export SVG</Button>
              <Button size="sm" variant="ghost" onClick={() => setPaths([])}><Eraser size={14} strokeWidth={1.75} /> Clear</Button>
            </div>
            <svg
              ref={svgRef}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setActivePts([getLocalPoint(e)]); }}
              onPointerMove={(e) => { if (activePts.length > 0) setActivePts((p) => [...p, getLocalPoint(e)]); }}
              onPointerUp={() => {
                if (activePts.length > 1) {
                  const stroke = getStroke(activePts, { size: 4.5, thinning: 0.5, smoothing: 0.5 });
                  setPaths((p) => [...p, pointsToSvgPath(stroke)]);
                }
                setActivePts([]);
              }}
              style={{ width: '100%', height: 320, touchAction: 'none', borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)', cursor: 'crosshair' }}
            >
              {paths.map((d, i) => <path key={i} d={d} fill="var(--sx-text-primary)" />)}
              {activePts.length > 1 && (
                <path d={pointsToSvgPath(getStroke(activePts, { size: 4.5, thinning: 0.5, smoothing: 0.5 }))} fill="var(--sx-accent-primary)" />
              )}
            </svg>
          </Card>
          {drawings.items.length > 0 && (
            <div className="sx-module-grid">
              {drawings.items.map((d) => (
                <Card key={d.id} padding={12}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <strong>{d.data.title}</strong>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Button size="sm" onClick={() => { setDrawTitle(d.data.title); setPaths(d.data.paths); }}>Load</Button>
                      <Button size="sm" variant="ghost" aria-label="Delete drawing" onClick={() => void drawings.remove(d.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                    </div>
                  </div>
                  <div className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>{d.data.paths.length} ink strokes (attachable in Mistakes)</div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'connect' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <strong>Synadex Connect — 8-Step Consent Setup ({UNVERIFIED_SNOTEE_BRIDGE.displayName})</strong>
              <Badge tone="warning">Repo Unverified</Badge>
            </div>
            <StateError title="Optional Bridge Status (Zero Invented APIs)" detail={UNVERIFIED_SNOTEE_BRIDGE.statusMessage} />
            <div style={{ marginTop: 14, padding: 12, borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
              <div className="sx-eyebrow" style={{ marginBottom: 4 }}>Wizard Step {connectStep + 1} of 8</div>
              <div style={{ fontSize: '0.88rem', marginBottom: 10 }}>{CONNECT_SETUP_STEPS[connectStep]}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <Button size="sm" disabled={connectStep === 0} onClick={() => setConnectStep((s) => s - 1)}>Prev</Button>
                <Button size="sm" variant="primary" disabled={connectStep === 7} onClick={() => setConnectStep((s) => s + 1)}>Next Step</Button>
                <Button size="sm" onClick={() => setTab('notes')}>Use Built-in Notes Fallback</Button>
                <Button size="sm" variant="ghost" onClick={() => void saveSyncPref({ snoteeDismissed: !snoteeDismissed })}>
                  {snoteeDismissed ? 'Re-enable Suggestions' : "Don't suggest again"}
                </Button>
              </div>
            </div>
          </Card>

          <Card padding={16}>
            <div className="sx-eyebrow" style={{ marginBottom: 8 }}>9 Management Controls</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {CONNECT_MGMT_CONTROLS.map((ctrl) => (
                <Badge key={ctrl}>{ctrl}</Badge>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'byoc' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <strong>BYOC 7-Provider Guided Setup (Zero CLI Steps)</strong>
              <Badge tone="info">Step {byocStep + 1} / 7</Badge>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--sx-text-secondary)', marginBottom: 10 }}>{BYOC_SETUP_STEPS[byocStep]}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginBottom: 10 }}>
              <Select aria-label="BYOC provider" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                {BYOC_PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
              <Input aria-label="WebDAV or Nextcloud URL" placeholder={selectedProvider.endpointHint} value={webdavUrl} onChange={(e) => setWebdavUrl(e.target.value)} />
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--sx-text-muted)', marginBottom: 10 }}>
              Support: <strong>{selectedProvider.webSupported}</strong>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button size="sm" onClick={() => void pickLocalFolder()}><FolderOpen size={14} strokeWidth={1.75} /> Select Local Folder</Button>
              {selectedProvider.authMode === 'webdav-basic' && (
                <Button size="sm" onClick={() => void testWebdavEndpoint()}>Test HTTPS Endpoint</Button>
              )}
              <Button size="sm" variant="primary" onClick={() => { void saveSyncPref({ providerId, webdavUrl: webdavUrl.trim() }); setByocStep((s) => Math.min(6, s + 1)); notifyToast(`Saved ${selectedProvider.label} config locally.`, 'success'); }}>
                Save Config
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setByocStep((s) => (s + 1) % 7)}>Next Wizard Step</Button>
            </div>
            {folderName && <div style={{ marginTop: 10 }}><StateSuccess message={`Local folder selected: ${folderName}`} /></div>}
            {byocTestMsg && <div style={{ marginTop: 10 }}><Badge tone="info">{byocTestMsg}</Badge></div>}
          </Card>

          <Card padding={18}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <GitMerge size={16} strokeWidth={1.75} /> Conflict Resolution Queue ({openConflicts.length} open)
              </span>
              <Button size="sm" onClick={() => void simulateConflictTest()}>Test Conflict Detector</Button>
            </div>
            {conflictsCol.items.length === 0 ? (
              <StateEmpty title="Zero sync conflicts" description="Divergent edits across devices always pause here for explicit choice (Keep Local / Keep Remote / Keep Both) — never silently overwritten." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {conflictsCol.items.map((c) => (
                  <div key={c.id} style={{ padding: 12, borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-hairline)', background: 'var(--sx-bg-canvas)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      <strong>{c.data.entityKey}</strong>
                      <Badge tone={c.data.resolved ? 'success' : 'warning'}>{c.data.resolved ? `Resolved: ${c.data.resolution}` : 'Needs Decision'}</Badge>
                    </div>
                    <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginBottom: 8 }}>
                      Local: &quot;{c.data.localSummary}&quot; ({c.data.localHash}) vs Remote: &quot;{c.data.remoteSummary}&quot; ({c.data.remoteHash})
                    </div>
                    {!c.data.resolved && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Button size="sm" onClick={() => void handleResolveConflict(c.id, c.data, 'keep-local')}>Keep Local</Button>
                        <Button size="sm" onClick={() => void handleResolveConflict(c.id, c.data, 'keep-remote')}>Keep Remote</Button>
                        <Button size="sm" variant="primary" onClick={() => void handleResolveConflict(c.id, c.data, 'keep-both')}>Keep Both</Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'ics' && (
        <Card padding={20}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <strong>ICS Calendar Import / Export (Preserves RRULE)</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <input ref={icsFileRef} type="file" accept=".ics,text/calendar" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => setIcsInput(String(r.result ?? '')); r.readAsText(f); }} />
              <Button size="sm" onClick={() => icsFileRef.current?.click()}><Upload size={14} strokeWidth={1.75} /> Open .ics</Button>
              <Button size="sm" onClick={downloadIcs}><Download size={14} strokeWidth={1.75} /> Export Planner (.ics)</Button>
            </div>
          </div>
          <textarea
            aria-label="ICS file text"
            rows={6}
            placeholder="Paste BEGIN:VCALENDAR … END:VCALENDAR content (RRULE:FREQ=DAILY/WEEKLY supported)…"
            value={icsInput}
            onChange={(e) => setIcsInput(e.target.value)}
            className="sx-input sx-mono"
            style={{ padding: 12, fontSize: '0.78rem', minHeight: 130, width: '100%' }}
          />
          <div style={{ marginTop: 10 }}>
            <Button variant="primary" size="sm" onClick={() => void handleImportIcs()}><Calendar size={14} strokeWidth={1.75} /> Import ICS Events</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
