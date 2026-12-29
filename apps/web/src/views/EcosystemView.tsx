import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BookOpen, Calendar, Check, Compass, Download, Edit3, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  computeNextCrawlAt,
  DEFAULT_CRAWLER_CONFIG,
  isSafeHttpUrl,
  runExamCrawler,
  STARTER_EXAM_PACKS,
  type CrawlerConfig,
  type CrawlerPermMode,
  type CrawlerScheduleKind,
  type ExamTemplate,
  type QuestionRecord,
  type StagedBookItem
} from '@synadex/core';
import { EXPANDED_EXAM_PACKS } from '@synadex/core/packs';
import {
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  PageIconFrame,
  Select,
  StateEmpty,
  StateError,
  StateSuccess,
  Switch
} from '@synadex/ui';
import { useEntityCollection } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

interface DiscoveryItem {
  title: string;
  sourceUrl: string;
  license: string;
  category: string;
  fetchedAt: string;
  approved: boolean;
}

interface CalendarEvent {
  exam: string;
  stage: string;
  date: string;
  sourceUrl: string;
  verified: boolean;
  updatedAt: string;
}

interface WorkspaceProfile {
  activeExamId: string;
}

const PUBLIC_CATEGORIES = [
  'Official Syllabus', 'NCERT Textbooks', 'NPTEL Lectures', 'Past Notices',
  'Sample Papers', 'Formula Sheets', 'Open Journals', 'University Handbooks',
  'Lab Manuals', 'Government Bulletins', 'Open Question Sets', 'Reference Docs'
];

const CALENDAR_STAGES = [
  'Registration / Notification',
  'Admit Card Release',
  'Exam Date',
  'Answer Key / Objections',
  'Result Declaration',
  'Counselling / Interview'
];

function formatDaysUntil(isoDate: string): string | null {
  const target = new Date(`${isoDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(target)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((target - todayUtc) / 86_400_000);
  if (days === 0) return 'Today';
  if (days > 0) return `In ${days}d`;
  return `${Math.abs(days)}d ago`;
}

function buildExamCalendarIcs(events: CalendarEvent[]): string {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Synadex//Exam Calendar//EN',
    'CALSCALE:GREGORIAN'
  ];
  events.forEach((ev, idx) => {
    const dt = ev.date.replace(/-/g, '');
    if (!/^\d{8}$/.test(dt)) return;
    lines.push(
      'BEGIN:VEVENT',
      `UID:synadex-exam-${idx}-${dt}@local`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${esc(`${ev.exam} — ${ev.stage}`)}`,
      ev.sourceUrl && isSafeHttpUrl(ev.sourceUrl) ? `URL:${ev.sourceUrl}` : '',
      `DESCRIPTION:${esc(ev.verified ? `Official URL: ${ev.sourceUrl}` : 'Manually logged (unverified)')}`,
      'END:VEVENT'
    );
  });
  lines.push('END:VCALENDAR');
  return lines.filter(Boolean).join('\r\n');
}

export function EcosystemView() {
  const notifyToast = useAppStore((s) => s.notifyToast);
  const addNotification = useAppStore((s) => s.addNotification);
  const setContinuation = useAppStore((s) => s.setContinuation);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);

  const discovery = useEntityCollection<DiscoveryItem>('discovery_items', false);
  const stagedQCol = useEntityCollection<QuestionRecord>('crawler_staged_questions', false);
  const stagedBooksCol = useEntityCollection<StagedBookItem>('crawler_staged_books', false);
  const libraryBooksCol = useEntityCollection<StagedBookItem>('library_books', false);
  const questionsCol = useEntityCollection<QuestionRecord>('questions', false);
  const cfgCol = useEntityCollection<CrawlerConfig>('crawler_config', false);
  const calEvents = useEntityCollection<CalendarEvent>('exam_calendar', false);
  const exams = useEntityCollection<ExamTemplate>('exams', true);
  const profileCol = useEntityCollection<WorkspaceProfile>('workspace_profile', true);

  const [tab, setTab] = useState<'crawler' | 'discovery' | 'packs' | 'calendar'>('crawler');
  const [packCategory, setPackCategory] = useState<'all' | ExamTemplate['category']>('all');
  const [packSearch, setPackSearch] = useState('');
  const [stagedQLimit, setStagedQLimit] = useState(12);
  const [stagedBookLimit, setStagedBookLimit] = useState(15);
  const [crawling, setCrawling] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [crawlLogs, setCrawlLogs] = useState<string[]>([]);
  const [crawlErrors, setCrawlErrors] = useState<string[]>([]);
  const [localCfg, setLocalCfg] = useState<CrawlerConfig | null>(null);
  const cfgRef = useRef<CrawlerConfig>(DEFAULT_CRAWLER_CONFIG);
  const crawlAbortRef = useRef<AbortController | null>(null);
  const autoCheckDoneRef = useRef(false);

  const config: CrawlerConfig = {
    ...DEFAULT_CRAWLER_CONFIG,
    ...(localCfg ?? cfgCol.items[0]?.data ?? {})
  };
  cfgRef.current = config;

  useEffect(() => {
    if (!localCfg && cfgCol.items[0]?.data) {
      const merged = { ...DEFAULT_CRAWLER_CONFIG, ...cfgCol.items[0].data };
      setLocalCfg(merged);
      cfgRef.current = merged;
    }
  }, [cfgCol.items, localCfg]);

  useEffect(() => {
    return () => {
      crawlAbortRef.current?.abort();
    };
  }, []);

  const saveConfig = async (patch: Partial<CrawlerConfig>) => {
    const prev = cfgRef.current;
    const merged: CrawlerConfig = {
      ...DEFAULT_CRAWLER_CONFIG,
      ...prev,
      ...patch,
      sources: patch.sources ? { ...prev.sources, ...patch.sources } : prev.sources
    };
    if (
      patch.scheduleKind !== undefined ||
      patch.dailyTimeHHMM !== undefined ||
      patch.monthlyDay !== undefined ||
      patch.customIntervalHours !== undefined
    ) {
      merged.nextRunAt = computeNextCrawlAt(merged);
    }
    cfgRef.current = merged;
    setLocalCfg(merged);
    await cfgCol.upsert(merged, 'main-crawler');
  };

  // Starter packs stay first so installing an expanded pack never unexpectedly flips activeExam.
  const availableExams = useMemo(() => {
    const map = new Map<string, ExamTemplate>();
    for (const p of [...STARTER_EXAM_PACKS, ...EXPANDED_EXAM_PACKS]) {
      map.set(p.id, p);
    }
    for (const e of exams.items) {
      map.set(e.data.id, e.data);
    }
    return Array.from(map.values());
  }, [exams.items]);

  const activeExam = useMemo(() => {
    const id = profileCol.items[0]?.data.activeExamId;
    return availableExams.find((e) => e.id === id) ?? STARTER_EXAM_PACKS[0]!;
  }, [profileCol.items, availableExams]);

  // Manual discovery form
  const [dTitle, setDTitle] = useState('');
  const [dUrl, setDUrl] = useState('');
  const [dLicense, setDLicense] = useState('CC-BY-4.0');
  const [dCat, setDCat] = useState(PUBLIC_CATEGORIES[0]!);

  // Calendar form (+ Edit mode)
  const [editingCalId, setEditingCalId] = useState<string | null>(null);
  const [cExam, setCExam] = useState('');
  const [cStage, setCStage] = useState(CALENDAR_STAGES[0]!);
  const [cDate, setCDate] = useState('');
  const [cUrl, setCUrl] = useState('');

  useEffect(() => {
    void setContinuation({ route: 'ecosystem', label: 'Discovery & Cal', detail: `${activeExam.name} · ${tab}` });
  }, [tab, activeExam.name, setContinuation]);

  const approxStagedMb = useMemo(() => {
    const bytes =
      JSON.stringify(stagedQCol.items).length +
      JSON.stringify(stagedBooksCol.items).length +
      JSON.stringify(discovery.items).length;
    return Number((bytes / (1024 * 1024)).toFixed(3));
  }, [stagedQCol.items, stagedBooksCol.items, discovery.items]);

  const executeCrawl = async (overrideMode?: CrawlerPermMode) => {
    setConsentOpen(false);
    const current = cfgRef.current;
    const runCfg: CrawlerConfig = overrideMode ? { ...current, permMode: overrideMode } : current;
    if (runCfg.permMode === 'disabled') {
      notifyToast('Crawler is disabled — switch permission mode first.', 'error');
      return;
    }
    if (approxStagedMb >= (runCfg.maxStorageMb || 25)) {
      notifyToast(`Crawler storage cap (${runCfg.maxStorageMb} MB) reached — review or clear staged items first.`, 'error');
      return;
    }

    const ctrl = new AbortController();
    crawlAbortRef.current = ctrl;
    setCrawling(true);
    setCrawlLogs([]);
    setCrawlErrors([]);
    try {
      const res = await runExamCrawler(runCfg, activeExam, fetch, ctrl.signal);
      setCrawlLogs([
        ...res.log,
        `Transferred ~${(res.bytesFetched / 1024).toFixed(1)} KB (cap: ${runCfg.maxDataMb} MB)${res.aborted ? ' · Cancelled' : ''}.`
      ]);
      setCrawlErrors(res.errors);

      const autoApprove = runCfg.permMode === 'always_allow_selected' && runCfg.autoApproveSelected;
      const existingQ = new Set(questionsCol.items.map((x) => x.data.stem.trim().toLowerCase()));
      const existingB = new Set(libraryBooksCol.items.map((x) => x.data.sourceUrl.toLowerCase()));
      let qCount = 0;
      let bCount = 0;

      for (const q of res.questions) {
        if (existingQ.has(q.stem.trim().toLowerCase())) continue;
        existingQ.add(q.stem.trim().toLowerCase());
        if (autoApprove) await questionsCol.upsert(q, q.id);
        else await stagedQCol.upsert(q, q.id);
        qCount++;
      }

      for (const b of res.books) {
        if (existingB.has(b.sourceUrl.toLowerCase())) continue;
        existingB.add(b.sourceUrl.toLowerCase());
        if (autoApprove) await libraryBooksCol.upsert({ ...b, approved: true }, b.id);
        else await stagedBooksCol.upsert(b, b.id);
        bCount++;
      }

      const nowIso = new Date().toISOString();
      const summary = autoApprove
        ? `Auto-added ${qCount} Qs & ${bCount} books/links for ${activeExam.name}.`
        : `Staged ${qCount} Qs & ${bCount} books/links for review (${activeExam.name}).`;

      await saveConfig({
        permMode: runCfg.permMode === 'allow_once' ? 'ask_every_time' : cfgRef.current.permMode,
        lastRunAt: nowIso,
        nextRunAt: computeNextCrawlAt(cfgRef.current),
        lastSummary: summary
      });
      void addNotification('resource', 'Exam resource crawler finished', summary);
      notifyToast(summary, res.errors.length > 0 && qCount === 0 && bCount === 0 ? 'error' : 'success');
    } finally {
      crawlAbortRef.current = null;
      setCrawling(false);
    }
  };

  const requestCrawl = () => {
    if (config.permMode === 'disabled') {
      notifyToast('Crawler is disabled — choose a permission mode first (0 requests sent).', 'error');
      return;
    }
    if (config.permMode === 'ask_every_time' || config.permMode === 'allow_once') {
      setConsentOpen(true);
      return;
    }
    void executeCrawl();
  };

  // In-app scheduler check while tab is open (catches overdue scheduled crawls on launch)
  useEffect(() => {
    if (cfgCol.loading || autoCheckDoneRef.current) return;
    if (config.scheduleKind === 'manual' || !config.nextRunAt || config.permMode === 'disabled') return;
    const due = Date.now() >= new Date(config.nextRunAt).getTime();
    if (!due) return;
    autoCheckDoneRef.current = true;
    if (config.permMode === 'always_allow_selected') {
      void executeCrawl();
    } else {
      setConsentOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfgCol.loading, config.scheduleKind, config.nextRunAt, config.permMode]);

  useEffect(() => {
    if (config.scheduleKind === 'manual' || !config.nextRunAt || config.permMode !== 'always_allow_selected') return;
    const id = window.setInterval(() => {
      if (config.nextRunAt && Date.now() >= new Date(config.nextRunAt).getTime() && !crawling) {
        void executeCrawl();
      }
    }, 60_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.scheduleKind, config.nextRunAt, config.permMode, crawling]);

  const approveAllQuestions = async () => {
    const batch = [...stagedQCol.items];
    for (const q of batch) {
      await questionsCol.upsert(q.data, q.data.id);
      await stagedQCol.remove(q.id);
    }
    notifyToast(`Added ${batch.length} questions into Practice Question Bank.`, 'success');
  };

  const approveAllBooks = async () => {
    const batch = [...stagedBooksCol.items];
    for (const b of batch) {
      await libraryBooksCol.upsert({ ...b.data, approved: true }, b.data.id);
      await stagedBooksCol.remove(b.id);
    }
    notifyToast(`Added ${batch.length} books/links into Library → Books & Refs.`, 'success');
  };

  const stageDiscovery = async () => {
    if (config.permMode === 'disabled') {
      notifyToast('Resource Discovery is disabled — switch permission mode to stage items.', 'error');
      return;
    }
    if (!dTitle.trim()) {
      notifyToast('Enter a resource title.', 'error');
      return;
    }
    if (!isSafeHttpUrl(dUrl)) {
      notifyToast('Enter a valid http:// or https:// source URL.', 'error');
      return;
    }
    await discovery.upsert({
      title: dTitle.trim(),
      sourceUrl: dUrl.trim(),
      license: dLicense.trim() || 'Verify license',
      category: dCat,
      fetchedAt: new Date().toISOString(),
      approved: false
    });
    setDTitle('');
    setDUrl('');
    notifyToast('Staged for approval (0 unapproved auto-imports).', 'success');
  };

  const saveCalendarEvent = async () => {
    if (!cExam.trim() || !cDate.trim()) {
      notifyToast('Exam name and date are required.', 'error');
      return;
    }
    const cleanUrl = cUrl.trim();
    if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
      notifyToast('Official URL must start with http:// or https:// (leave blank if unverified).', 'error');
      return;
    }
    await calEvents.upsert(
      {
        exam: cExam.trim(),
        stage: cStage,
        date: cDate,
        sourceUrl: cleanUrl,
        verified: Boolean(cleanUrl && isSafeHttpUrl(cleanUrl)),
        updatedAt: new Date().toISOString()
      },
      editingCalId ?? undefined
    );
    notifyToast(editingCalId ? 'Calendar event updated.' : 'Exam calendar event saved.', 'success');
    setEditingCalId(null);
    setCExam('');
    setCDate('');
    setCUrl('');
  };

  const exportCalendarIcs = () => {
    const ics = buildExamCalendarIcs(calEvents.items.map((e) => e.data));
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'synadex-exam-calendar.ics';
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('Exported Exam Calendar (.ics).', 'success');
  };

  const stagedTotal = stagedQCol.items.length + stagedBooksCol.items.length + discovery.items.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Compass size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 8 · Active: {activeExam.name}</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Discovery &amp; Calendar
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.88rem' }}>
              Permission-gated legal exam crawler (up to 100 free Qs + books), caps, schedule, 21 packs &amp; calendar.
            </p>
          </div>
        </div>
        <Select aria-label="Discovery permission mode" value={config.permMode} onChange={(e) => void saveConfig({ permMode: e.target.value as CrawlerPermMode })}>
          <option value="disabled">Mode: Disabled (0 requests)</option>
          <option value="ask_every_time">Mode: Ask Every Time</option>
          <option value="allow_once">Mode: Allow Once</option>
          <option value="allow_selected">Mode: Allow Selected</option>
          <option value="always_allow_selected">Mode: Always Allow Selected</option>
        </Select>
      </header>

      <AnimatedTabs
        layoutGroup="eco-tabs"
        ariaLabel="Ecosystem sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'crawler', label: 'Auto Crawler', count: stagedQCol.items.length + stagedBooksCol.items.length },
          { id: 'discovery', label: 'Manual Queue', count: discovery.items.length },
          { id: 'packs', label: 'Expanded Packs', count: EXPANDED_EXAM_PACKS.length },
          { id: 'calendar', label: 'Exam Calendar', count: calEvents.items.length }
        ]}
      />

      {tab === 'crawler' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={18}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <div>
                <strong>Exam-Oriented Legal Resource Crawler — {activeExam.name}</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--sx-text-muted)' }}>
                  Only public, legal, attributed APIs &amp; official links (respects robots/ToS, polite 1.2s batch cooldown, 0 piracy).
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {crawling && (
                  <Button size="sm" variant="ghost" onClick={() => crawlAbortRef.current?.abort()}>
                    <X size={14} strokeWidth={1.75} /> Cancel Crawl
                  </Button>
                )}
                <Button variant="primary" size="sm" disabled={crawling} onClick={requestCrawl}>
                  <RefreshCw size={14} strokeWidth={1.75} /> {crawling ? 'Fetching…' : 'Run Crawl Now'}
                </Button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 12 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <Switch label="Crawl Open Library free book metadata" checked={config.sources.openLibraryBooks} onChange={(v) => void saveConfig({ sources: { ...cfgRef.current.sources, openLibraryBooks: v } })} />
                Open Library Books
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <Switch label="Crawl Open Trivia DB free MCQs" checked={config.sources.openTriviaQuestions} onChange={(v) => void saveConfig({ sources: { ...cfgRef.current.sources, openTriviaQuestions: v } })} />
                Open Trivia MCQs (CC-BY-SA)
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <Switch label="Include official portal links" checked={config.sources.officialLinks} onChange={(v) => void saveConfig({ sources: { ...cfgRef.current.sources, officialLinks: v } })} />
                Official Syllabus Links
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <Switch label="Allow custom HTTPS JSON feed" checked={config.sources.customJsonUrl} onChange={(v) => void saveConfig({ sources: { ...cfgRef.current.sources, customJsonUrl: v } })} />
                Custom JSON Feed URL
              </label>
            </div>

            {config.sources.customJsonUrl && (
              <div style={{ marginBottom: 12 }}>
                <Input aria-label="Custom HTTPS JSON feed URL" placeholder="https://example.org/open-questions.json" value={config.customFeedUrl} onChange={(e) => void saveConfig({ customFeedUrl: e.target.value })} />
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, paddingTop: 12, borderTop: '1px solid var(--sx-border-hairline)', alignItems: 'end' }}>
              <label style={{ fontSize: '0.75rem' }}>
                Schedule
                <Select style={{ width: '100%' }} aria-label="Crawl schedule" value={config.scheduleKind} onChange={(e) => void saveConfig({ scheduleKind: e.target.value as CrawlerScheduleKind })}>
                  <option value="manual">Manual only</option>
                  <option value="daily">Daily at time</option>
                  <option value="monthly">Monthly on day</option>
                  <option value="custom">Custom interval (hours)</option>
                </Select>
              </label>
              {(config.scheduleKind === 'daily' || config.scheduleKind === 'monthly') && (
                <label style={{ fontSize: '0.75rem' }}>
                  Run time
                  <Input type="time" aria-label="Crawl run time" value={config.dailyTimeHHMM} onChange={(e) => void saveConfig({ dailyTimeHHMM: e.target.value })} />
                </label>
              )}
              {config.scheduleKind === 'monthly' && (
                <label style={{ fontSize: '0.75rem' }}>
                  Day (1–28)
                  <Input type="number" min={1} max={28} aria-label="Crawl day of month" value={String(config.monthlyDay)} onChange={(e) => void saveConfig({ monthlyDay: Number(e.target.value) || 1 })} />
                </label>
              )}
              {config.scheduleKind === 'custom' && (
                <label style={{ fontSize: '0.75rem' }}>
                  Every N hrs
                  <Input type="number" min={1} max={720} aria-label="Crawl interval hours" value={String(config.customIntervalHours)} onChange={(e) => void saveConfig({ customIntervalHours: Number(e.target.value) || 24 })} />
                </label>
              )}
              <label style={{ fontSize: '0.75rem' }}>
                Max Qs (≤100)
                <Input type="number" min={1} max={100} aria-label="Max questions per crawl" value={String(config.maxQuestions)} onChange={(e) => void saveConfig({ maxQuestions: Math.min(100, Math.max(1, Number(e.target.value) || 100)) })} />
              </label>
              <label style={{ fontSize: '0.75rem' }}>
                Max Books (≤30)
                <Input type="number" min={1} max={30} aria-label="Max books per crawl" value={String(config.maxBooks)} onChange={(e) => void saveConfig({ maxBooks: Math.min(30, Math.max(1, Number(e.target.value) || 15)) })} />
              </label>
              <label style={{ fontSize: '0.75rem' }}>
                Data Cap (MB)
                <Input type="number" min={1} max={50} aria-label="Data usage cap MB" value={String(config.maxDataMb)} onChange={(e) => void saveConfig({ maxDataMb: Math.min(50, Math.max(1, Number(e.target.value) || 5)) })} />
              </label>
              <label style={{ fontSize: '0.75rem' }}>
                Storage Cap (MB)
                <Input type="number" min={1} max={200} aria-label="Crawler storage cap MB" value={String(config.maxStorageMb)} onChange={(e) => void saveConfig({ maxStorageMb: Math.min(200, Math.max(1, Number(e.target.value) || 25)) })} />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <Switch label="Auto-approve valid crawled items into Question Bank and Library" checked={config.autoApproveSelected} onChange={(v) => void saveConfig({ autoApproveSelected: v })} disabled={config.permMode !== 'always_allow_selected'} />
                  Auto-add valid items
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <Switch label="Allow file downloads (off = metadata/links only)" checked={config.allowDownloads} onChange={(v) => void saveConfig({ allowDownloads: v })} />
                  Allow downloads ({config.allowDownloads ? 'Enabled' : 'Links only'})
                </label>
              </div>
              <span className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                Queue: {approxStagedMb} / {config.maxStorageMb} MB · Last: {config.lastRunAt ? new Date(config.lastRunAt).toLocaleString() : 'Never'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
              <Badge tone={config.permMode === 'disabled' ? 'neutral' : 'info'}>{config.lastSummary}</Badge>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                <ShieldCheck size={13} strokeWidth={1.75} /> Robots/ToS respected · Zero paywall bypass · Next: {config.nextRunAt ? new Date(config.nextRunAt).toLocaleString() : 'Manual'}
              </span>
            </div>

            {crawlLogs.length > 0 && <div style={{ marginTop: 10 }}><StateSuccess message={crawlLogs.join(' · ')} /></div>}
            {crawlErrors.length > 0 && <div style={{ marginTop: 10 }}><StateError title="Source notices" detail={crawlErrors.join(' | ')} /></div>}
          </Card>

          <Card padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span className="sx-eyebrow">
                Staged Free Questions (Showing {Math.min(stagedQLimit, stagedQCol.items.length)} / {stagedQCol.items.length})
              </span>
              {stagedQCol.items.length > 0 && (
                <Button size="sm" variant="primary" onClick={() => void approveAllQuestions()}>
                  <Download size={14} strokeWidth={1.75} /> Approve All → Question Bank
                </Button>
              )}
            </div>
            {stagedQCol.items.length === 0 ? (
              <StateEmpty title="No staged questions" description="Enable a permission mode and run the crawler to pull up to 100 CC-BY-SA / custom-feed practice questions for review." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {stagedQCol.items.slice(0, stagedQLimit).map((q) => (
                  <div key={q.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 10px', border: '1px solid var(--sx-border-hairline)', borderRadius: 'var(--sx-radius-sm)' }}>
                    <div style={{ fontSize: '0.82rem', minWidth: 0 }}>
                      <div><strong>{q.data.stem.slice(0, 120)}</strong></div>
                      <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)' }}>{q.data.subject} · {q.data.license}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Button size="sm" onClick={() => { void questionsCol.upsert(q.data, q.data.id); void stagedQCol.remove(q.id); }}>Approve</Button>
                      <Button size="sm" variant="ghost" aria-label="Dismiss question" onClick={() => void stagedQCol.remove(q.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                    </div>
                  </div>
                ))}
                {stagedQCol.items.length > stagedQLimit && (
                  <Button size="sm" variant="ghost" onClick={() => setStagedQLimit((n) => n + 20)}>
                    Show 20 More ({stagedQCol.items.length - stagedQLimit} remaining)
                  </Button>
                )}
              </div>
            )}
          </Card>

          <Card padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span className="sx-eyebrow">
                Staged Exam Books &amp; Official Links (Showing {Math.min(stagedBookLimit, stagedBooksCol.items.length)} / {stagedBooksCol.items.length})
              </span>
              {stagedBooksCol.items.length > 0 && (
                <Button size="sm" variant="primary" onClick={() => void approveAllBooks()}>
                  <BookOpen size={14} strokeWidth={1.75} /> Approve All → Library Books
                </Button>
              )}
            </div>
            {stagedBooksCol.items.length === 0 ? (
              <StateEmpty title="No staged books or links" description="Open Library metadata and official NCERT/NTA/NPTEL/OpenStax links appear here for 1-click Library import." />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {stagedBooksCol.items.slice(0, stagedBookLimit).map((b) => (
                  <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 10px', border: '1px solid var(--sx-border-hairline)', borderRadius: 'var(--sx-radius-sm)' }}>
                    <div style={{ fontSize: '0.82rem' }}>
                      <div><strong>{b.data.title}</strong> {b.data.year ? `(${b.data.year})` : ''}</div>
                      <div className="sx-mono" style={{ fontSize: '0.68rem', color: 'var(--sx-text-muted)' }}>{b.data.author} · {b.data.license}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <Button size="sm" onClick={() => { void libraryBooksCol.upsert({ ...b.data, approved: true }, b.data.id); void stagedBooksCol.remove(b.id); }}>Add to Library</Button>
                      <Button size="sm" variant="ghost" aria-label="Dismiss book" onClick={() => void stagedBooksCol.remove(b.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                    </div>
                  </div>
                ))}
                {stagedBooksCol.items.length > stagedBookLimit && (
                  <Button size="sm" variant="ghost" onClick={() => setStagedBookLimit((n) => n + 20)}>
                    Show 20 More ({stagedBooksCol.items.length - stagedBookLimit} remaining)
                  </Button>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'discovery' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--sx-text-muted)' }}>
              Manually stage official URLs below with source &amp; license attribution ({stagedTotal} total staged across queues).
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
              <Input aria-label="Resource title" placeholder="Title" value={dTitle} onChange={(e) => setDTitle(e.target.value)} />
              <Input aria-label="Source URL" placeholder="https://official.example/doc" value={dUrl} onChange={(e) => setDUrl(e.target.value)} />
              <Input aria-label="License" placeholder="License" value={dLicense} onChange={(e) => setDLicense(e.target.value)} />
              <Select aria-label="Category" value={dCat} onChange={(e) => setDCat(e.target.value)}>
                {PUBLIC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Button variant="primary" size="sm" onClick={() => void stageDiscovery()}><Plus size={14} strokeWidth={1.75} /> Stage Item</Button>
            </div>
          </Card>

          {discovery.items.length === 0 ? (
            <StateEmpty title="Manual staging queue is empty" description="Items staged here require explicit Approve before being marked trusted." />
          ) : (
            discovery.items.map((item) => (
              <Card key={item.id} padding={14}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                      <strong>{item.data.title}</strong>
                      <Badge tone={item.data.approved ? 'success' : 'warning'}>{item.data.approved ? 'Approved' : 'Pending Review'}</Badge>
                      <Badge>{item.data.license}</Badge>
                    </div>
                    <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                      {item.data.category} · {item.data.sourceUrl}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {!item.data.approved && (
                      <Button size="sm" variant="primary" onClick={() => void discovery.upsert({ ...item.data, approved: true }, item.id)}>
                        <Check size={14} strokeWidth={1.75} /> Approve
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label="Remove staged item" onClick={() => void discovery.remove(item.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'packs' && (() => {
        const needle = packSearch.trim().toLowerCase();
        const visiblePacks = EXPANDED_EXAM_PACKS.filter((p) => {
          if (packCategory !== 'all' && p.category !== packCategory) return false;
          if (needle && !`${p.name} ${p.pattern} ${p.category} ${p.subjects.map((s) => s.title).join(' ')}`.toLowerCase().includes(needle)) return false;
          return true;
        });
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Card padding={14}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Input
                  aria-label="Search expanded exam packs"
                  placeholder="Search 21 packs (CBSE, ICSE, BITSAT, NEET PG, IBPS, RRB, PSC, UGC NET…)"
                  value={packSearch}
                  onChange={(e) => setPackSearch(e.target.value)}
                  style={{ flex: 1, minWidth: 220 }}
                />
                <Select
                  aria-label="Filter exam pack category"
                  value={packCategory}
                  onChange={(e) => setPackCategory(e.target.value as 'all' | ExamTemplate['category'])}
                >
                  <option value="all">All Categories ({EXPANDED_EXAM_PACKS.length})</option>
                  <option value="school">School Boards &amp; Olympiads</option>
                  <option value="engineering">Engineering</option>
                  <option value="medical">Medical</option>
                  <option value="government">Government &amp; Defence</option>
                  <option value="higher-ed">Higher Education</option>
                </Select>
              </div>
              <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 8 }}>
                Showing {visiblePacks.length} / {EXPANDED_EXAM_PACKS.length} schema-validated syllabus templates · CC0-1.0 structure only · Zero fabricated PYQs.
              </div>
            </Card>
            {visiblePacks.length === 0 ? (
              <StateEmpty title="No packs match filter" description="Clear search or pick another category. You can also build any custom exam inside Study Hub → Exams." />
            ) : (
              <div className="sx-module-grid">
                {visiblePacks.map((p) => (
                  <Card key={p.id} padding={16}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                      <strong>{p.name}</strong>
                      <Badge tone="neutral">{p.category}</Badge>
                    </div>
                    <p style={{ margin: '0 0 8px', fontSize: '0.78rem', color: 'var(--sx-text-secondary)' }}>{p.pattern}</p>
                    <div className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)', marginBottom: 10 }}>
                      {p.totalMarks} marks · {p.durationMinutes} min · {p.meta.license} · verify annually
                    </div>
                    <Button size="sm" onClick={() => { void exams.upsert(p, `${activeWorkspaceId}:${p.id}`); notifyToast(`Added ${p.name} structure to current workspace.`, 'success'); }}>
                      Install Pack
                    </Button>
                  </Card>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'calendar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding={16}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8, marginBottom: 10 }}>
              <Input aria-label="Exam name" placeholder="Exam name (e.g. JEE Main S1)" value={cExam} onChange={(e) => setCExam(e.target.value)} />
              <Select aria-label="Stage" value={cStage} onChange={(e) => setCStage(e.target.value)}>
                {CALENDAR_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
              </Select>
              <Input aria-label="Date" type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} />
              <Input aria-label="Official URL" placeholder="https://official.example/bulletin" value={cUrl} onChange={(e) => setCUrl(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="primary" size="sm" onClick={() => void saveCalendarEvent()}>
                  <Calendar size={14} strokeWidth={1.75} /> {editingCalId ? 'Update Event' : 'Add Event'}
                </Button>
                {editingCalId && (
                  <Button size="sm" variant="ghost" onClick={() => { setEditingCalId(null); setCExam(''); setCDate(''); setCUrl(''); }}>
                    Cancel Edit
                  </Button>
                )}
              </div>
              {calEvents.items.length > 0 && (
                <Button size="sm" variant="ghost" onClick={exportCalendarIcs}>
                  <Download size={14} strokeWidth={1.75} /> Export .ics
                </Button>
              )}
            </div>
          </Card>

          {calEvents.items.length === 0 ? (
            <StateEmpty title="No exam dates logged (zero unverified guesses)" description="Add official registration, admit-card, exam, or result dates from authority bulletins." />
          ) : (
            [...calEvents.items]
              .sort((a, b) => a.data.date.localeCompare(b.data.date))
              .map((ev) => {
                const countdown = formatDaysUntil(ev.data.date);
                return (
                  <Card key={ev.id} padding={14}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <strong>{ev.data.exam}</strong>
                          <Badge tone={ev.data.verified ? 'success' : 'warning'}>{ev.data.verified ? 'Source Linked' : 'Unverified'}</Badge>
                          {countdown && <Badge tone="info">{countdown}</Badge>}
                        </div>
                        <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 2 }}>
                          {ev.data.stage} · {ev.data.date} · updated {ev.data.updatedAt.slice(0, 10)}
                        </div>
                        {ev.data.sourceUrl && isSafeHttpUrl(ev.data.sourceUrl) && (
                          <a href={ev.data.sourceUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.74rem', color: 'var(--sx-accent-primary)' }}>Official bulletin ↗</a>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Edit calendar event"
                          onClick={() => {
                            setEditingCalId(ev.id);
                            setCExam(ev.data.exam);
                            setCStage(ev.data.stage);
                            setCDate(ev.data.date);
                            setCUrl(ev.data.sourceUrl);
                          }}
                        >
                          <Edit3 size={14} strokeWidth={1.75} /> Edit
                        </Button>
                        <Button size="sm" onClick={() => { void addNotification('exam', `${ev.data.exam} — ${ev.data.stage}`, `Scheduled date: ${ev.data.date}`); notifyToast('Added reminder to Notifications Center.', 'success'); }}>
                          <Bell size={14} strokeWidth={1.75} /> Remind
                        </Button>
                        <Button size="sm" variant="ghost" aria-label="Delete calendar event" onClick={() => void calEvents.remove(ev.id)}><Trash2 size={14} strokeWidth={1.75} /></Button>
                      </div>
                    </div>
                  </Card>
                );
              })
          )}
        </div>
      )}

      <Dialog open={consentOpen} title="Permission Required — Run Exam Crawler" onClose={() => setConsentOpen(false)} maxWidth={520}>
        <p style={{ margin: '0 0 12px', fontSize: '0.86rem', color: 'var(--sx-text-secondary)' }}>
          Allow Synadex to query the selected legal public sources for <strong>{activeExam.name}</strong> (max <strong>{config.maxQuestions}</strong> CC-BY-SA questions, <strong>{config.maxBooks}</strong> book metadata links, data cap <strong>{config.maxDataMb} MB</strong>)?
        </p>
        <ul style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: '0.8rem', color: 'var(--sx-text-muted)' }}>
          {config.sources.officialLinks && <li>Official attributed exam portal links (local directory)</li>}
          {config.sources.openLibraryBooks && <li><code>openlibrary.org/search.json</code> (book metadata)</li>}
          {config.sources.openTriviaQuestions && <li><code>opentdb.com/api.php</code> (free CC-BY-SA practice MCQs)</li>}
          {config.sources.customJsonUrl && config.customFeedUrl && <li>Custom feed: <code>{config.customFeedUrl}</code></li>}
        </ul>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={() => setConsentOpen(false)}>Cancel (0 Requests)</Button>
          <Button variant="primary" onClick={() => void executeCrawl()}>Allow &amp; Crawl</Button>
        </div>
      </Dialog>
    </div>
  );
}
