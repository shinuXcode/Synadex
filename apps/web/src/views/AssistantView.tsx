import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Edit3,
  Globe,
  Languages,
  Layers,
  Lightbulb,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  X
} from 'lucide-react';
import {
  AI_ATTRIBUTION_WARNING,
  AI_CAPABILITIES,
  AI_DIFFICULTIES,
  AI_LANGUAGES,
  canAdvanceLogicStep,
  executeAiRequest,
  formatLogicPatternNote,
  getLogicDomainGuidance,
  LOGIC_TRAINER_DOMAINS,
  LOGIC_TRAINER_STEPS,
  parseFlashcardDrafts,
  probeWebGpuSupport,
  validateAiEndpoint,
  WEBLLM_MODEL_CATALOG,
  type AiCapabilityCategory,
  type AiCapabilityId,
  type AiDifficulty,
  type AiLanguage,
  type AiProviderId,
  type WebGpuProbeResult,
  type WebLlmModuleLike
} from '@synadex/core';
import { sha256Hex } from '@synadex/sync';
import {
  AIGeneratedBadge,
  AnimatedTabs,
  Badge,
  Button,
  Card,
  Dialog,
  Input,
  PageIconFrame,
  Select,
  SpotlightCard,
  StateEmpty,
  Switch
} from '@synadex/ui';
import { useEntityCollection, useEntityWriter } from '../hooks/useEntityCollection';
import { useAppStore } from '../store';

interface AiDraftRecord {
  prompt: string;
  draft: string;
  approved: boolean;
  provider: string;
  isOffline?: boolean;
  capabilityId?: AiCapabilityId;
  language?: AiLanguage;
  difficulty?: AiDifficulty;
  createdAt?: string;
}

interface LogicDraftState {
  domainId: string;
  problem: string;
  stepIdx: number;
  notes: string[];
  solutionUnlocked: boolean;
}

interface AiPrefsState {
  provider: AiProviderId;
  endpoint: string;
  modelName: string;
  language: AiLanguage;
  difficulty: AiDifficulty;
  webLlmModelId: string;
}

const CapabilityGrid = memo(function CapabilityGrid({
  items,
  selectedId,
  onSelect
}: {
  items: typeof AI_CAPABILITIES;
  selectedId: AiCapabilityId;
  onSelect: (id: AiCapabilityId) => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: 10, marginBottom: 16 }}>
      {items.map((cap) => {
        const selected = cap.id === selectedId;
        return (
          <button
            key={cap.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(cap.id)}
            className="sx-focus-ring"
            style={{ textAlign: 'left', padding: 0, background: 'none', border: 'none', cursor: 'pointer' }}
          >
            <SpotlightCard
              padding={12}
              style={{
                height: '100%',
                borderColor: selected ? 'var(--sx-accent-primary)' : 'var(--sx-border-hairline)',
                background: selected
                  ? 'color-mix(in srgb, var(--sx-accent-primary) 10%, var(--sx-bg-surface))'
                  : 'var(--sx-bg-surface)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--sx-text-primary)' }}>
                  {cap.title}
                </span>
                <Badge>{cap.category}</Badge>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--sx-text-secondary)', lineHeight: 1.35 }}>
                {cap.description}
              </div>
            </SpotlightCard>
          </button>
        );
      })}
    </div>
  );
});

const DEFAULT_LOGIC_STATE: LogicDraftState = {
  domainId: LOGIC_TRAINER_DOMAINS[0]!.id,
  problem: '',
  stepIdx: 0,
  notes: LOGIC_TRAINER_STEPS.map(() => ''),
  solutionUnlocked: false
};

const CATEGORY_FILTERS: ReadonlyArray<{ id: 'all' | AiCapabilityCategory; label: string }> = [
  { id: 'all', label: 'All (16)' },
  { id: 'understand', label: 'Understand' },
  { id: 'practice', label: 'Practice' },
  { id: 'review', label: 'Review' },
  { id: 'plan', label: 'Plan' },
  { id: 'language', label: 'Language' }
];

const EMPTY_FSRS_STATE = () => ({
  due: new Date().toISOString(),
  stability: 0,
  difficulty: 0,
  elapsed_days: 0,
  scheduled_days: 0,
  learning_steps: 0,
  reps: 0,
  lapses: 0,
  state: 0
});

export function AssistantView() {
  const prefersReduced = useReducedMotion();
  const notifyToast = useAppStore((s) => s.notifyToast);
  const setContinuation = useAppStore((s) => s.setContinuation);

  const drafts = useEntityCollection<AiDraftRecord>('ai_drafts', false);
  const notesCol = useEntityWriter<{ title: string; body: string; tags: string; sha256: string }>('notes');
  const flashcardsCol = useEntityWriter<{
    deck: string;
    kind: 'qa';
    front: string;
    back: string;
    fsrsState: Record<string, unknown>;
  }>('flashcards');
  const logicStore = useEntityCollection<LogicDraftState>('logic_active', false);
  const aiPrefsStore = useEntityCollection<AiPrefsState>('ai_prefs', false);

  const [tab, setTab] = useState<'logic' | 'ai' | 'review'>('logic');
  const [reviewListRef] = useAutoAnimate<HTMLDivElement>({ duration: prefersReduced ? 0 : 180 });

  // -------------------- Logic Trainer State (Persisted) --------------------
  const [logicState, setLogicState] = useState<LogicDraftState>(DEFAULT_LOGIC_STATE);
  const [gateMessage, setGateMessage] = useState<string | null>(null);
  const logicRef = useRef<LogicDraftState>(DEFAULT_LOGIC_STATE);
  const logicHydratedRef = useRef(false);
  const logicSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (logicHydratedRef.current || logicStore.loading) return;
    const saved = logicStore.items[0]?.data;
    if (saved) {
      const normalized: LogicDraftState = {
        domainId: saved.domainId || DEFAULT_LOGIC_STATE.domainId,
        problem: saved.problem || '',
        stepIdx: Math.min(Math.max(0, saved.stepIdx ?? 0), LOGIC_TRAINER_STEPS.length - 1),
        notes:
          Array.isArray(saved.notes) && saved.notes.length === LOGIC_TRAINER_STEPS.length
            ? saved.notes
            : LOGIC_TRAINER_STEPS.map((_, i) => saved.notes?.[i] ?? ''),
        solutionUnlocked: Boolean(saved.solutionUnlocked)
      };
      logicRef.current = normalized;
      setLogicState(normalized);
    }
    logicHydratedRef.current = true;
  }, [logicStore.loading, logicStore.items]);

  const logicStoreRef = useRef(logicStore);
  logicStoreRef.current = logicStore;
  useEffect(() => {
    return () => {
      if (logicSaveTimerRef.current) {
        window.clearTimeout(logicSaveTimerRef.current);
        logicSaveTimerRef.current = null;
        // Flush pending debounced edit so switching routes never drops the last keystroke.
        void logicStoreRef.current.upsert(logicRef.current, 'active-trace');
      }
    };
  }, []);

  const updateLogic = (updater: (prev: LogicDraftState) => LogicDraftState, immediate = false) => {
    const next = updater(logicRef.current);
    logicRef.current = next;
    setLogicState(next);
    if (logicSaveTimerRef.current) {
      window.clearTimeout(logicSaveTimerRef.current);
      logicSaveTimerRef.current = null;
    }
    if (immediate) {
      void logicStore.upsert(next, 'active-trace');
    } else {
      logicSaveTimerRef.current = window.setTimeout(() => {
        logicSaveTimerRef.current = null;
        void logicStore.upsert(logicRef.current, 'active-trace');
      }, 260);
    }
  };

  // -------------------- AI Provider & Capabilities State --------------------
  const [aiEnabled, setAiEnabled] = useState(false);
  const [provider, setProvider] = useState<AiProviderId>('offline');
  const [endpoint, setEndpoint] = useState('http://127.0.0.1:11434/api/generate');
  const [modelName, setModelName] = useState('llama3.2');
  // Ephemeral in-memory API key only — NEVER persisted to DB, localStorage, or diagnostics.
  const [apiKeyMemory, setApiKeyMemory] = useState('');
  const [language, setLanguage] = useState<AiLanguage>('en');
  const [difficulty, setDifficulty] = useState<AiDifficulty>('intermediate');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AiCapabilityCategory>('all');
  const [selectedCapId, setSelectedCapId] = useState<AiCapabilityId>('explain-concept');
  const [promptInput, setPromptInput] = useState('');
  const [contextSnippet, setContextSnippet] = useState('');
  const [consentOpen, setConsentOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [webGpuProbe, setWebGpuProbe] = useState<WebGpuProbeResult | null>(null);
  const [webLlmModelId, setWebLlmModelId] = useState(WEBLLM_MODEL_CATALOG[1]!.id);
  const [webLlmProgress, setWebLlmProgress] = useState<{ pct: number; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const prefsHydratedRef = useRef(false);

  // Hydrate non-secret AI preferences (never API keys, and aiEnabled stays false by default).
  useEffect(() => {
    if (prefsHydratedRef.current || aiPrefsStore.loading) return;
    const saved = aiPrefsStore.items[0]?.data;
    if (saved) {
      setProvider(saved.provider);
      setEndpoint(saved.endpoint);
      setModelName(saved.modelName);
      setLanguage(saved.language);
      setDifficulty(saved.difficulty);
      setWebLlmModelId(saved.webLlmModelId);
    }
    prefsHydratedRef.current = true;
  }, [aiPrefsStore.loading, aiPrefsStore.items]);

  const persistPrefs = useCallback(
    (patch: Partial<AiPrefsState>) => {
      const next: AiPrefsState = {
        provider: patch.provider ?? provider,
        endpoint: patch.endpoint ?? endpoint,
        modelName: patch.modelName ?? modelName,
        language: patch.language ?? language,
        difficulty: patch.difficulty ?? difficulty,
        webLlmModelId: patch.webLlmModelId ?? webLlmModelId
      };
      void aiPrefsStore.upsert(next, 'prefs');
    },
    [aiPrefsStore, provider, endpoint, modelName, language, difficulty, webLlmModelId]
  );

  // -------------------- Human Review Gate State --------------------
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingDraftText, setEditingDraftText] = useState('');

  useEffect(() => {
    void setContinuation({ route: 'assistant', label: 'Logic & AI Lab', detail: `Tab: ${tab}` });
  }, [tab, setContinuation]);

  useEffect(() => {
    if (provider === 'webllm' && !webGpuProbe) {
      void probeWebGpuSupport().then(setWebGpuProbe);
    }
  }, [provider, webGpuProbe]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      // Never retain ephemeral RAM API keys across unmount.
      setApiKeyMemory('');
    };
  }, []);

  const currentDomain = useMemo(
    () => LOGIC_TRAINER_DOMAINS.find((d) => d.id === logicState.domainId) ?? LOGIC_TRAINER_DOMAINS[0]!,
    [logicState.domainId]
  );

  const selectedCapability = useMemo(
    () => AI_CAPABILITIES.find((c) => c.id === selectedCapId) ?? AI_CAPABILITIES[0]!,
    [selectedCapId]
  );

  const visibleCapabilities = useMemo(
    () =>
      categoryFilter === 'all'
        ? AI_CAPABILITIES
        : AI_CAPABILITIES.filter((c) => c.category === categoryFilter),
    [categoryFilter]
  );

  const pendingDraftCount = useMemo(
    () => drafts.items.filter((d) => !d.data.approved).length,
    [drafts.items]
  );

  const filteredDrafts = useMemo(() => {
    const sorted = [...drafts.items].sort((a, b) =>
      (b.data.createdAt ?? '').localeCompare(a.data.createdAt ?? '')
    );
    if (reviewFilter === 'pending') return sorted.filter((d) => !d.data.approved);
    if (reviewFilter === 'approved') return sorted.filter((d) => d.data.approved);
    return sorted;
  }, [drafts.items, reviewFilter]);

  const completedStepsCount = useMemo(
    () => logicState.notes.filter((n) => n.trim().length > 0).length,
    [logicState.notes]
  );

  const selectedWebLlmSpec = useMemo(
    () => WEBLLM_MODEL_CATALOG.find((m) => m.id === webLlmModelId) ?? WEBLLM_MODEL_CATALOG[1]!,
    [webLlmModelId]
  );

  // -------------------- Logic Trainer Actions --------------------
  const goToLogicStep = (targetIdx: number) => {
    const bounded = Math.min(Math.max(0, targetIdx), LOGIC_TRAINER_STEPS.length - 1);
    const gate = canAdvanceLogicStep(bounded, logicRef.current.notes, logicRef.current.solutionUnlocked);
    if (!gate.allowed) {
      setGateMessage(gate.reason ?? 'Complete your attempt in Step 6 before viewing the solution.');
      return;
    }
    setGateMessage(null);
    updateLogic((prev) => ({ ...prev, stepIdx: bounded }), true);
  };

  const unlockSolutionAnyway = () => {
    setGateMessage(null);
    updateLogic((prev) => ({ ...prev, solutionUnlocked: true, stepIdx: Math.max(prev.stepIdx, 7) }), true);
    notifyToast('Solution steps unlocked by explicit request.', 'success');
  };

  const saveLogicTraceToNotes = async () => {
    const formatted = formatLogicPatternNote({
      domainLabel: currentDomain.label,
      problem: logicRef.current.problem,
      stepNotes: logicRef.current.notes
    });
    const hash = await sha256Hex(`${formatted.title}\n${formatted.body}`);
    await notesCol.upsert({
      title: formatted.title,
      body: formatted.body,
      tags: formatted.tags,
      sha256: hash
    });
    notifyToast('Logic trace saved directly into Library Notes.', 'success');
  };

  const sendLogicTraceToReviewGate = async () => {
    const formatted = formatLogicPatternNote({
      domainLabel: currentDomain.label,
      problem: logicRef.current.problem,
      stepNotes: logicRef.current.notes
    });
    const pattern = (logicRef.current.notes[9] ?? '').trim();
    await drafts.upsert({
      prompt: `Logic Pattern: ${logicRef.current.problem.trim().slice(0, 60) || currentDomain.label}`,
      draft: pattern || formatted.body,
      approved: false,
      provider: '10-Step Logic Trainer (Self-Written)',
      isOffline: true,
      capabilityId: 'create-flashcards',
      language,
      difficulty,
      createdAt: new Date().toISOString()
    });
    notifyToast('Reasoning pattern queued in Human Review Gate.', 'success');
    setTab('review');
  };

  const resetLogicTrace = () => {
    setGateMessage(null);
    updateLogic(() => ({ ...DEFAULT_LOGIC_STATE, domainId: logicRef.current.domainId, notes: LOGIC_TRAINER_STEPS.map(() => '') }), true);
    notifyToast('Active logic trace cleared.', 'success');
  };

  // -------------------- AI Execution Actions --------------------
  const handleProviderChange = (nextProvider: AiProviderId) => {
    setProvider(nextProvider);
    // Clear ephemeral RAM key whenever leaving the custom endpoint provider.
    if (nextProvider !== 'openai-compatible') setApiKeyMemory('');
    let nextEndpoint = endpoint;
    let nextModel = modelName;
    if (nextProvider === 'ollama') {
      nextEndpoint = 'http://127.0.0.1:11434/api/generate';
      nextModel = 'llama3.2';
      setEndpoint(nextEndpoint);
      setModelName(nextModel);
    } else if (nextProvider === 'openai-compatible') {
      nextEndpoint = 'https://api.openai.com/v1/chat/completions';
      nextModel = 'gpt-4o-mini';
      setEndpoint(nextEndpoint);
      setModelName(nextModel);
    } else if (nextProvider === 'webllm') {
      nextModel = webLlmModelId;
      setModelName(nextModel);
    }
    persistPrefs({ provider: nextProvider, endpoint: nextEndpoint, modelName: nextModel });
  };

  const initiateGenerate = async () => {
    if (!promptInput.trim()) {
      notifyToast('Enter a topic, question, or excerpt first.', 'error');
      return;
    }
    const endpointCheck = validateAiEndpoint(provider, endpoint);
    if (!endpointCheck.valid) {
      notifyToast(endpointCheck.error ?? 'Invalid provider endpoint.', 'error');
      return;
    }
    if (provider === 'offline') {
      const result = await executeAiRequest({
        provider: 'offline',
        capabilityId: selectedCapId,
        input: promptInput,
        language,
        difficulty,
        contextSnippet,
        userApprovedOnce: false
      });
      await drafts.upsert({
        prompt: `[${selectedCapability.title}] ${promptInput.trim()}`,
        draft: result.text,
        approved: false,
        provider: result.providerLabel,
        isOffline: true,
        capabilityId: selectedCapId,
        language,
        difficulty,
        createdAt: new Date().toISOString()
      });
      setPromptInput('');
      setContextSnippet('');
      notifyToast('Offline structured draft queued for review (0 network calls).', 'success');
      return;
    }
    setConsentOpen(true);
  };

  const runConsentedExecution = async () => {
    setConsentOpen(false);
    const curPrompt = promptInput.trim();
    if (!curPrompt) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setWebLlmProgress(null);

    try {
      const hostLoader =
        typeof window !== 'undefined'
          ? (window as unknown as { __SYNADEX_WEBLLM_LOADER__?: () => Promise<WebLlmModuleLike | null> })
              .__SYNADEX_WEBLLM_LOADER__
          : undefined;

      const result = await executeAiRequest(
        {
          provider,
          capabilityId: selectedCapId,
          input: curPrompt,
          language,
          difficulty,
          contextSnippet,
          endpoint,
          model: provider === 'webllm' ? webLlmModelId : modelName,
          apiKeyMemoryOnly: provider === 'openai-compatible' ? apiKeyMemory : undefined,
          userApprovedOnce: true,
          signal: controller.signal
        },
        {
          webLlmLoader: hostLoader,
          onWebLlmProgress: (pct, text) => setWebLlmProgress({ pct, text })
        }
      );

      await drafts.upsert({
        prompt: `[${selectedCapability.title}] ${curPrompt}`,
        draft: result.text,
        approved: false,
        provider: result.providerLabel,
        isOffline: result.isOffline,
        capabilityId: selectedCapId,
        language,
        difficulty,
        createdAt: new Date().toISOString()
      });
      setPromptInput('');
      setContextSnippet('');
      notifyToast(`${result.providerLabel} draft queued in Human Review Gate.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('abort')) {
        notifyToast('Request cancelled.', 'success');
      } else {
        await drafts.upsert({
          prompt: `[${selectedCapability.title}] ${curPrompt}`,
          draft: `Provider request could not complete: ${msg}\n\nFallback: Switch to Offline Structured Mode or check local Ollama (OLLAMA_ORIGINS) / endpoint settings.`,
          approved: false,
          provider: `${provider} (Unavailable)`,
          isOffline: true,
          capabilityId: selectedCapId,
          language,
          difficulty,
          createdAt: new Date().toISOString()
        });
        notifyToast('Provider unavailable — notice logged locally.', 'error');
      }
    } finally {
      abortRef.current = null;
      setIsRunning(false);
      setWebLlmProgress(null);
    }
  };

  // -------------------- Review Gate Actions --------------------
  const promoteDraftToFlashcards = async (id: string, record: AiDraftRecord) => {
    const parsed = parseFlashcardDrafts(record.draft);
    if (parsed.length > 0) {
      for (const card of parsed) {
        await flashcardsCol.upsert({
          deck: 'AI Reviewed Drafts',
          kind: 'qa',
          front: card.front,
          back: card.back,
          fsrsState: EMPTY_FSRS_STATE()
        });
      }
      await drafts.upsert({ ...record, approved: true }, id);
      notifyToast(`Approved & promoted ${parsed.length} flashcard(s) to FSRS!`, 'success');
      return;
    }
    await flashcardsCol.upsert({
      deck: 'AI Reviewed Drafts',
      kind: 'qa',
      front: record.prompt,
      back: record.draft,
      fsrsState: EMPTY_FSRS_STATE()
    });
    await drafts.upsert({ ...record, approved: true }, id);
    notifyToast('Approved & promoted to FSRS Flashcards!', 'success');
  };

  const saveDraftToNotes = async (record: AiDraftRecord) => {
    const body = `${AI_ATTRIBUTION_WARNING}\nSource: ${record.provider}\n\n${record.draft}`;
    const hash = await sha256Hex(`${record.prompt}\n${body}`);
    await notesCol.upsert({
      title: record.prompt.slice(0, 80),
      body,
      tags: `ai-draft,${record.capabilityId ?? 'general'},${record.language ?? 'en'}`,
      sha256: hash
    });
    notifyToast('Saved draft into Library Notes with SHA-256 provenance hash.', 'success');
  };

  const saveInlineEdit = async (id: string, record: AiDraftRecord) => {
    await drafts.upsert({ ...record, draft: editingDraftText }, id);
    setEditingDraftId(null);
    setEditingDraftText('');
    notifyToast('Draft edited locally.', 'success');
  };

  const currentStep = LOGIC_TRAINER_STEPS[logicState.stepIdx]!;
  const domainHintText = getLogicDomainGuidance(logicState.domainId, logicState.stepIdx);
  const stepTransition = prefersReduced ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
          paddingBottom: 16,
          borderBottom: '1px solid var(--sx-border-hairline)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <PageIconFrame>
            <Sparkles size={20} strokeWidth={1.75} />
          </PageIconFrame>
          <div>
            <span className="sx-eyebrow">Phase 7 · Optional &amp; Consent-Gated</span>
            <h1 className="sx-display" style={{ margin: '2px 0 4px', fontSize: 'clamp(1.8rem, 2.8vw, 2.3rem)' }}>
              Logic &amp; AI Lab
            </h1>
            <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.9rem' }}>
              10-step gated Logic Trainer across 8 domains + 16 multilingual capabilities + mandatory human review gate.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge tone={aiEnabled ? 'warning' : 'info'}>
            {aiEnabled ? `AI Active (${provider})` : 'AI Disabled by Default'}
          </Badge>
        </div>
      </header>

      <AnimatedTabs
        layoutGroup="assistant-tabs"
        ariaLabel="Logic and AI sections"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'logic', label: '10-Step Logic Trainer', count: completedStepsCount },
          { id: 'ai', label: '16 AI Capabilities' },
          { id: 'review', label: 'Human Review Gate', count: pendingDraftCount }
        ]}
      />

      {/* ===================== TAB 1: 10-STEP LOGIC TRAINER ===================== */}
      {tab === 'logic' && (
        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          onKeyDown={(e) => {
            if (!e.altKey) return;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              goToLogicStep(logicState.stepIdx + 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              goToLogicStep(logicState.stepIdx - 1);
            }
          }}
        >
          <Card padding={22}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
              <Select
                aria-label="Reasoning domain"
                value={logicState.domainId}
                onChange={(e) => updateLogic((prev) => ({ ...prev, domainId: e.target.value }), true)}
              >
                {LOGIC_TRAINER_DOMAINS.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </Select>
              <Input
                aria-label="Problem statement"
                placeholder="Write or paste the problem you are reasoning through…"
                value={logicState.problem}
                onChange={(e) => updateLogic((prev) => ({ ...prev, problem: e.target.value }))}
                style={{ flex: 1, minWidth: 220 }}
              />
              <Button size="sm" variant="ghost" aria-label="Reset logic trace" onClick={resetLogicTrace}>
                <RotateCcw size={14} strokeWidth={1.75} /> Reset
              </Button>
            </div>

            {/* Progress Bar + Interactive 10-Step Stepper Rail */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="sx-eyebrow">
                  Progress · {completedStepsCount} / 10 steps filled
                </span>
                <span className="sx-mono sx-desktop-only-hint" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>
                  Alt + ← / → to navigate
                </span>
              </div>
              <div
                style={{
                  height: 4,
                  width: '100%',
                  borderRadius: 999,
                  background: 'var(--sx-border-hairline)',
                  overflow: 'hidden',
                  marginBottom: 12
                }}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={10}
                aria-valuenow={completedStepsCount}
                aria-label="Logic trainer completion"
              >
                <motion.div
                  style={{ height: '100%', background: 'var(--sx-accent-primary)' }}
                  initial={false}
                  animate={{ width: `${(completedStepsCount / 10) * 100}%` }}
                  transition={stepTransition}
                />
              </div>

              <div
                className="sx-logic-stepper"
                role="tablist"
                aria-label="Logic steps"
              >
                {LOGIC_TRAINER_STEPS.map((s) => {
                  const active = s.index === logicState.stepIdx;
                  const done = (logicState.notes[s.index] ?? '').trim().length > 0;
                  const locked = !canAdvanceLogicStep(s.index, logicState.notes, logicState.solutionUnlocked).allowed;
                  return (
                    <button
                      key={s.index}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`${s.title}${locked ? ' (locked until attempt)' : ''}`}
                      onClick={() => goToLogicStep(s.index)}
                      className="sx-focus-ring"
                      style={{
                        minHeight: 40,
                        borderRadius: 'var(--sx-radius-sm)',
                        border: active
                          ? '1.5px solid var(--sx-accent-primary)'
                          : '1px solid var(--sx-border-hairline)',
                        background: active
                          ? 'color-mix(in srgb, var(--sx-accent-primary) 14%, var(--sx-bg-surface))'
                          : done
                            ? 'color-mix(in srgb, var(--sx-accent-secondary) 12%, var(--sx-bg-canvas))'
                            : 'var(--sx-bg-canvas)',
                        color: locked ? 'var(--sx-text-muted)' : 'var(--sx-text-primary)',
                        fontSize: '0.78rem',
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3
                      }}
                    >
                      {locked ? (
                        <Lock size={11} strokeWidth={1.75} aria-hidden="true" />
                      ) : done ? (
                        <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                      ) : null}
                      <span className="sx-tabular">{s.index + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {gateMessage && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '10px 14px',
                  borderRadius: 'var(--sx-radius-md)',
                  border: '1px solid color-mix(in srgb, var(--sx-status-warning) 55%, transparent)',
                  background: 'color-mix(in srgb, var(--sx-status-warning) 10%, transparent)',
                  color: 'var(--sx-text-primary)',
                  fontSize: '0.82rem',
                  marginBottom: 14
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldAlert size={14} strokeWidth={1.9} />
                  {gateMessage}
                </span>
                <Button size="sm" onClick={unlockSolutionAnyway}>
                  <Unlock size={13} strokeWidth={1.75} /> Unlock Solution Anyway
                </Button>
              </div>
            )}

            {/* Animated Active Step Card */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${logicState.domainId}-${logicState.stepIdx}`}
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={stepTransition}
                style={{
                  padding: 18,
                  borderRadius: 'var(--sx-radius-md)',
                  background: 'var(--sx-bg-canvas)',
                  border: '1px solid var(--sx-border-hairline)',
                  marginBottom: 14
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  <span className="sx-eyebrow">
                    Step {logicState.stepIdx + 1} of 10 · {currentDomain.label}
                  </span>
                  {currentStep.isGate && <Badge tone="warning">Attempt Gate</Badge>}
                  {logicState.stepIdx >= 7 && logicState.solutionUnlocked && <Badge tone="info">Unlocked Manually</Badge>}
                </div>

                <h2 className="sx-display" style={{ margin: '0 0 8px', fontSize: '1.32rem' }}>
                  {currentStep.title}
                </h2>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '9px 12px',
                    borderRadius: 'var(--sx-radius-sm)',
                    border: '1px solid var(--sx-border-hairline)',
                    background: 'var(--sx-bg-surface)',
                    fontSize: '0.82rem',
                    color: 'var(--sx-text-secondary)',
                    marginBottom: 12
                  }}
                >
                  <Lightbulb size={15} strokeWidth={1.75} style={{ flexShrink: 0, marginTop: 1, color: 'var(--sx-accent-primary)' }} />
                  <span>{domainHintText}</span>
                </div>

                <textarea
                  aria-label="Your reasoning for this step"
                  rows={4}
                  value={logicState.notes[logicState.stepIdx] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateLogic((prev) => ({
                      ...prev,
                      notes: prev.notes.map((n, i) => (i === prev.stepIdx ? val : n))
                    }));
                    if (logicState.stepIdx === 5 && val.trim().length >= 6) setGateMessage(null);
                  }}
                  placeholder={
                    logicState.stepIdx === 5
                      ? 'Write your genuine attempt (≥ 6 characters unlocks Steps 8–10)…'
                      : 'Write your own structured reasoning here (auto-saved locally)…'
                  }
                  className="sx-input"
                  style={{ padding: 12, minHeight: 100, width: '100%', resize: 'vertical' }}
                />
              </motion.div>
            </AnimatePresence>

            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <Button size="sm" disabled={logicState.stepIdx === 0} onClick={() => goToLogicStep(logicState.stepIdx - 1)}>
                <ChevronLeft size={14} strokeWidth={1.75} /> Previous Step
              </Button>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" variant="ghost" onClick={() => void sendLogicTraceToReviewGate()}>
                  <Layers size={14} strokeWidth={1.75} /> Queue Pattern Card
                </Button>
                <Button size="sm" onClick={() => void saveLogicTraceToNotes()}>
                  <BookOpen size={14} strokeWidth={1.75} /> Save → Library Notes
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    if (logicState.stepIdx < 9) goToLogicStep(logicState.stepIdx + 1);
                    else void saveLogicTraceToNotes();
                  }}
                >
                  {logicState.stepIdx < 9 ? (
                    <>
                      Next Step <ChevronRight size={14} strokeWidth={1.75} />
                    </>
                  ) : (
                    <>
                      <Save size={14} strokeWidth={1.75} /> Finish &amp; Save Trace
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ===================== TAB 2: 16 AI CAPABILITIES ===================== */}
      {tab === 'ai' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card padding={20}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong>Optional Provider Layer</strong>
                <div style={{ fontSize: '0.8rem', color: 'var(--sx-text-secondary)' }}>
                  Core app works 100% with AI off. External calls require per-request consent. Zero API keys saved to disk.
                </div>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                <span>Enable AI tools</span>
                <Switch label="Enable optional AI panel" checked={aiEnabled} onChange={setAiEnabled} />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 10, marginBottom: 12 }}>
              <div>
                <label className="sx-eyebrow" htmlFor="sx-ai-provider" style={{ display: 'block', marginBottom: 4 }}>Provider</label>
                <Select
                  id="sx-ai-provider"
                  aria-label="AI Provider"
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as AiProviderId)}
                  style={{ width: '100%' }}
                >
                  <option value="offline">Offline Structured Mode (0 Network)</option>
                  <option value="ollama">Local Ollama (User-installed)</option>
                  <option value="webllm">WebGPU Browser Model (@mlc-ai/web-llm)</option>
                  <option value="openai-compatible">OpenAI-Compatible Endpoint</option>
                </Select>
              </div>

              <div>
                <label className="sx-eyebrow" htmlFor="sx-ai-lang" style={{ display: 'block', marginBottom: 4 }}>
                  <Languages size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
                  Language
                </label>
                <Select
                  id="sx-ai-lang"
                  aria-label="Output language"
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value as AiLanguage;
                    setLanguage(next);
                    persistPrefs({ language: next });
                  }}
                  style={{ width: '100%' }}
                >
                  {AI_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label} ({l.nativeLabel})</option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="sx-eyebrow" htmlFor="sx-ai-diff" style={{ display: 'block', marginBottom: 4 }}>Difficulty</label>
                <Select
                  id="sx-ai-diff"
                  aria-label="Explanation difficulty"
                  value={difficulty}
                  onChange={(e) => {
                    const next = e.target.value as AiDifficulty;
                    setDifficulty(next);
                    persistPrefs({ difficulty: next });
                  }}
                  style={{ width: '100%' }}
                >
                  {AI_DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </Select>
              </div>
            </div>

            {(provider === 'ollama' || provider === 'openai-compatible') && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 12 }}>
                <Input
                  aria-label="Provider endpoint"
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  placeholder="http://127.0.0.1:11434/api/generate"
                />
                <Input
                  aria-label="Model name"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="llama3.2"
                />
                {provider === 'openai-compatible' && (
                  <Input
                    type="password"
                    aria-label="Session API key (memory only)"
                    value={apiKeyMemory}
                    onChange={(e) => setApiKeyMemory(e.target.value)}
                    placeholder="API key (RAM only, never saved)"
                    autoComplete="off"
                  />
                )}
              </div>
            )}

            {provider === 'webllm' && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--sx-radius-md)',
                  border: '1px solid var(--sx-border-hairline)',
                  background: 'var(--sx-bg-canvas)',
                  marginBottom: 12
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.84rem' }}>
                    <Cpu size={15} strokeWidth={1.75} /> WebGPU Hardware &amp; Model License Gate
                  </span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <Badge tone={webGpuProbe?.supported ? 'success' : 'warning'}>
                      {webGpuProbe ? (webGpuProbe.supported ? 'WebGPU Ready' : 'WebGPU Unavailable') : 'Probing…'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setWebGpuProbe(null);
                        void probeWebGpuSupport().then(setWebGpuProbe);
                      }}
                    >
                      Re-probe GPU
                    </Button>
                  </div>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '0.79rem', color: 'var(--sx-text-secondary)' }}>
                  {webGpuProbe?.reason ?? 'Checking browser GPU capabilities…'}
                  {webGpuProbe?.adapterSummary ? ` (${webGpuProbe.adapterSummary})` : ''}
                </p>
                <Select
                  aria-label="WebLLM model"
                  value={webLlmModelId}
                  onChange={(e) => setWebLlmModelId(e.target.value)}
                  style={{ width: '100%', marginBottom: 8 }}
                >
                  {WEBLLM_MODEL_CATALOG.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — ~{m.approxDownloadGb} GB · {m.minVramGb} GB VRAM · {m.license}
                    </option>
                  ))}
                </Select>
                <div style={{ fontSize: '0.76rem', color: 'var(--sx-text-muted)' }}>
                  License: <strong>{selectedWebLlmSpec.license}</strong> · {selectedWebLlmSpec.notes}{' '}
                  <a href={selectedWebLlmSpec.licenseUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--sx-accent-primary)' }}>
                    View license
                  </a>
                  . Weights are NOT bundled into Synadex’s 200 KB core shell or auto-downloaded.
                </div>
                {webLlmProgress && (
                  <div className="sx-mono" style={{ marginTop: 8, fontSize: '0.75rem' }}>
                    Loading weights: {webLlmProgress.pct}% — {webLlmProgress.text}
                  </div>
                )}
              </div>
            )}

            {/* Category filter chips */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {CATEGORY_FILTERS.map((cat) => (
                <Button
                  key={cat.id}
                  size="sm"
                  variant={categoryFilter === cat.id ? 'primary' : 'ghost'}
                  onClick={() => setCategoryFilter(cat.id)}
                >
                  {cat.label}
                </Button>
              ))}
            </div>

            {/* 16 Capabilities Grid (memoized to prevent keystroke re-renders) */}
            <CapabilityGrid items={visibleCapabilities} selectedId={selectedCapId} onSelect={setSelectedCapId} />

            {/* Active Capability Input */}
            <div style={{ padding: 14, borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{selectedCapability.title}</span>
                <AIGeneratedBadge variant={provider === 'offline' ? 'offline-guide' : 'generated'} />
              </div>

              <Input
                aria-label="Prompt topic"
                placeholder={selectedCapability.placeholder}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                style={{ width: '100%', marginBottom: 8 }}
              />

              {selectedCapability.requiresContext && (
                <textarea
                  aria-label="Local context excerpt"
                  rows={3}
                  value={contextSnippet}
                  onChange={(e) => setContextSnippet(e.target.value)}
                  placeholder="Optional: paste your note, mistake summary, or diagram description…"
                  className="sx-input"
                  style={{ width: '100%', padding: 10, marginBottom: 8, resize: 'vertical' }}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--sx-text-muted)' }}>
                  <Globe size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  {provider === 'offline' ? '0 outbound network requests' : 'Consent modal opens before any request'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {isRunning && (
                    <Button size="sm" variant="ghost" onClick={() => abortRef.current?.abort()}>
                      <X size={14} strokeWidth={1.75} /> Cancel
                    </Button>
                  )}
                  <Button variant="primary" size="sm" disabled={!aiEnabled || isRunning} onClick={() => void initiateGenerate()}>
                    <Sparkles size={14} strokeWidth={1.75} />
                    {isRunning ? 'Running…' : `Run ${selectedCapability.title}`}
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ===================== TAB 3: HUMAN REVIEW GATE ===================== */}
      {tab === 'review' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['all', 'pending', 'approved'] as const).map((f) => (
                <Button key={f} size="sm" variant={reviewFilter === f ? 'primary' : 'ghost'} onClick={() => setReviewFilter(f)}>
                  {f === 'all' ? `All (${drafts.items.length})` : f === 'pending' ? `Pending (${pendingDraftCount})` : `Approved (${drafts.items.length - pendingDraftCount})`}
                </Button>
              ))}
            </div>
            <AIGeneratedBadge variant="generated" label="Mandatory Human Review Gate" />
          </div>

          {filteredDrafts.length === 0 ? (
            <StateEmpty
              title="No drafts matching filter"
              description="Drafts from the 16 AI Capabilities or Logic Trainer land here. Zero cards enter FSRS without explicit human approval."
            />
          ) : (
            <div ref={reviewListRef} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredDrafts.map((d) => {
                const isEditing = editingDraftId === d.id;
                const parsedCardCount = parseFlashcardDrafts(d.data.draft).length;
                return (
                  <Card key={d.id} padding={16}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <AIGeneratedBadge variant={d.data.isOffline ? 'offline-guide' : 'generated'} />
                        <Badge>{d.data.provider}</Badge>
                        {d.data.language && <Badge>{d.data.language}</Badge>}
                        {d.data.approved && <Badge tone="success">Approved</Badge>}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {!isEditing && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Edit draft"
                            onClick={() => {
                              setEditingDraftId(d.id);
                              setEditingDraftText(d.data.draft);
                            }}
                          >
                            <Edit3 size={14} strokeWidth={1.75} /> Edit
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => void saveDraftToNotes(d.data)}>
                          <BookOpen size={14} strokeWidth={1.75} /> Save → Note
                        </Button>
                        {!d.data.approved && (
                          <>
                            <Button size="sm" onClick={() => void promoteDraftToFlashcards(d.id, d.data)}>
                              <Check size={14} strokeWidth={1.75} />
                              {parsedCardCount > 1 ? `Approve → ${parsedCardCount} Cards` : 'Approve → Card'}
                            </Button>
                            <Button size="sm" variant="primary" onClick={() => void drafts.upsert({ ...d.data, approved: true }, d.id)}>
                              <Check size={14} strokeWidth={1.75} /> Approve
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost" aria-label="Delete draft" onClick={() => void drafts.remove(d.id)}>
                          <Trash2 size={14} strokeWidth={1.75} />
                        </Button>
                      </div>
                    </div>

                    <div style={{ fontWeight: 600, marginBottom: 6 }}>{d.data.prompt}</div>

                    {isEditing ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <textarea
                          aria-label="Edit draft text"
                          rows={6}
                          value={editingDraftText}
                          onChange={(e) => setEditingDraftText(e.target.value)}
                          className="sx-input"
                          style={{ width: '100%', padding: 10 }}
                        />
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <Button size="sm" variant="ghost" onClick={() => setEditingDraftId(null)}>Cancel</Button>
                          <Button size="sm" variant="primary" onClick={() => void saveInlineEdit(d.id, d.data)}>
                            <Save size={14} strokeWidth={1.75} /> Save Edit
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.84rem', color: 'var(--sx-text-secondary)', lineHeight: 1.5 }}>
                        {d.data.draft}
                      </pre>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================== CONSENT MODAL (REQ-130) ===================== */}
      <Dialog open={consentOpen} title="Outbound AI Consent Required" onClose={() => setConsentOpen(false)} maxWidth={520}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem', color: 'var(--sx-text-secondary)', marginBottom: 14 }}>
          <p style={{ margin: 0 }}>
            Synadex never sends study prompts externally or downloads model weights without your explicit approval.
          </p>
          <div style={{ padding: 10, borderRadius: 'var(--sx-radius-sm)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-hairline)', fontSize: '0.8rem' }}>
            <div><strong>Provider:</strong> {provider}</div>
            <div><strong>Capability:</strong> {selectedCapability.title} ({language} · {difficulty})</div>
            <div>
              <strong>Target:</strong>{' '}
              <code>{provider === 'webllm' ? selectedWebLlmSpec.id : `${endpoint} (${modelName})`}</code>
            </div>
            {provider === 'webllm' && (
              <div>
                <strong>Model download &amp; license:</strong> ~{selectedWebLlmSpec.approxDownloadGb} GB · {selectedWebLlmSpec.license}
              </div>
            )}
            <div style={{ marginTop: 6 }}>
              <strong>Prompt preview:</strong> {promptInput.trim().slice(0, 140)}
              {promptInput.trim().length > 140 ? '…' : ''}
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--sx-text-muted)' }}>
            {AI_ATTRIBUTION_WARNING}
          </p>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={() => setConsentOpen(false)}>Deny</Button>
          <Button variant="primary" onClick={() => void runConsentedExecution()}>Approve Once</Button>
        </div>
      </Dialog>
    </div>
  );
}
