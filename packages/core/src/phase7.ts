/* ============================================================================
 * Phase 7 — Optional AI Assistant, 16 Capabilities, WebGPU Adapter & Logic Trainer
 * Implements REQ-112, REQ-130, REQ-131, REQ-132 from SYNADEX_MASTER.md §18.
 *
 * Core invariants:
 * - Zero mandatory AI or network dependency; core app works 100% with AI off.
 * - Zero fabricated sources, PYQ years, citations, or exam facts.
 * - Zero outbound network call without explicit per-request user consent.
 * - Zero persisted plaintext API keys (in-memory per-call header only).
 * - Zero auto-insertion into permanent flashcards (human review gate mandatory).
 * ============================================================================ */

export type AiLanguage = 'en' | 'hi' | 'hi-Latn';
export type AiDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type AiProviderId = 'offline' | 'ollama' | 'webllm' | 'openai-compatible';
export type AiCapabilityCategory = 'understand' | 'practice' | 'review' | 'plan' | 'language';

export const AI_LANGUAGES: ReadonlyArray<{ id: AiLanguage; label: string; nativeLabel: string }> = [
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'hi-Latn', label: 'Hinglish', nativeLabel: 'Hinglish' }
];

export const AI_DIFFICULTIES: ReadonlyArray<{ id: AiDifficulty; label: string; guidance: string }> = [
  { id: 'beginner', label: 'Foundation', guidance: 'Plain intuition, everyday analogies, zero skipped algebra steps.' },
  { id: 'intermediate', label: 'Exam Ready', guidance: 'Standard syllabus rigor, balanced derivation and shortcuts.' },
  { id: 'advanced', label: 'Deep / Olympiad', guidance: 'First-principles proof, edge cases, multi-concept synthesis.' }
];

export const AI_ATTRIBUTION_WARNING =
  'Generated Draft — Not verified fact. Cross-check formulas, sources, and exam rules against official textbooks.';

export type AiCapabilityId =
  | 'explain-concept'
  | 'explain-solution'
  | 'generate-hints'
  | 'generate-questions'
  | 'generate-notes'
  | 'summarize-document'
  | 'create-flashcards'
  | 'analyze-mistakes'
  | 'suggest-plan'
  | 'identify-gaps'
  | 'compare-approaches'
  | 'generate-formulas'
  | 'explain-diagram'
  | 'translate-explanation'
  | 'multilingual-teach'
  | 'adapt-difficulty';

export interface AiCapabilitySpec {
  id: AiCapabilityId;
  title: string;
  category: AiCapabilityCategory;
  description: string;
  inputLabel: string;
  placeholder: string;
  promotesTo: 'note' | 'flashcard' | 'none';
  requiresContext: boolean;
}

/** Exact 16 AI capabilities from docs/SYNADEX_MASTER.md §18. */
export const AI_CAPABILITIES: ReadonlyArray<AiCapabilitySpec> = [
  {
    id: 'explain-concept',
    title: 'Explain Concept',
    category: 'understand',
    description: 'Break down a concept with intuition, formal rule, and common traps.',
    inputLabel: 'Concept name or question',
    placeholder: 'e.g., Lenz law and conservation of energy',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'explain-solution',
    title: 'Step-by-Step Solution',
    category: 'understand',
    description: 'Walk through each derivation step with justifications and unit checks.',
    inputLabel: 'Problem & optional rough attempt',
    placeholder: 'Paste the problem and where you got stuck…',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'generate-hints',
    title: 'Generate Hints',
    category: 'practice',
    description: 'Produce 3 progressive hints without spoiling the final answer.',
    inputLabel: 'Problem statement',
    placeholder: 'e.g., Find min value of sin(x) + cos(x)…',
    promotesTo: 'none',
    requiresContext: false
  },
  {
    id: 'generate-questions',
    title: 'Generate Practice Questions',
    category: 'practice',
    description: 'Draft original practice prompts clearly marked as NOT official PYQs.',
    inputLabel: 'Topic & target format',
    placeholder: 'e.g., 3 conceptual MCQs on Thermodynamics first law',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'generate-notes',
    title: 'Generate Revision Notes',
    category: 'review',
    description: 'Create compact bulleted revision notes ready for Library Notes.',
    inputLabel: 'Chapter or topic',
    placeholder: 'e.g., Chemical Equilibrium quick sheet',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'summarize-document',
    title: 'Summarize Document',
    category: 'review',
    description: 'Condense pasted notes or excerpts into key takeaways and open questions.',
    inputLabel: 'Document / note excerpt',
    placeholder: 'Paste text from your own notes or textbook summary…',
    promotesTo: 'note',
    requiresContext: true
  },
  {
    id: 'create-flashcards',
    title: 'Create Flashcard Drafts',
    category: 'review',
    description: 'Draft Q/A pairs queued for mandatory human approval before entering FSRS.',
    inputLabel: 'Source topic or pasted note',
    placeholder: 'e.g., Organelles and functions in eukaryotic cells',
    promotesTo: 'flashcard',
    requiresContext: false
  },
  {
    id: 'analyze-mistakes',
    title: 'Analyze Mistakes',
    category: 'review',
    description: 'Diagnose recurring error patterns from your mistake summary.',
    inputLabel: 'Error description or mistake log',
    placeholder: 'Describe the wrong assumption or slip you repeated…',
    promotesTo: 'note',
    requiresContext: true
  },
  {
    id: 'suggest-plan',
    title: 'Suggest Study Plan',
    category: 'plan',
    description: 'Propose a balanced revision schedule (never auto-applies to Planner).',
    inputLabel: 'Exam, days left & weak areas',
    placeholder: 'e.g., 45 days left, 3h/day, weak in Optics & Calculus',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'identify-gaps',
    title: 'Identify Knowledge Gaps',
    category: 'plan',
    description: 'Map prerequisites that may be missing behind a weak chapter.',
    inputLabel: 'Chapter you struggle with',
    placeholder: 'e.g., Rotational dynamics torque problems',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'compare-approaches',
    title: 'Compare Solution Approaches',
    category: 'understand',
    description: 'Contrast two valid methods on speed, rigor, and error risk.',
    inputLabel: 'Problem & two methods to compare',
    placeholder: 'e.g., Energy conservation vs kinematics for incline',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'generate-formulas',
    title: 'Generate Formula Sheet',
    category: 'review',
    description: 'List core formulas with symbols, SI units, and validity conditions.',
    inputLabel: 'Subject & chapter',
    placeholder: 'e.g., Electrostatics formulas & boundary conditions',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'explain-diagram',
    title: 'Explain Diagram',
    category: 'understand',
    description: 'Describe what to inspect in a graph, circuit, FBD, or biological schematic.',
    inputLabel: 'Diagram description (axes, labels, components)',
    placeholder: 'e.g., Velocity-time graph rising linearly then flat…',
    promotesTo: 'note',
    requiresContext: true
  },
  {
    id: 'translate-explanation',
    title: 'Translate Explanation',
    category: 'language',
    description: 'Translate a study explanation accurately while preserving technical terms.',
    inputLabel: 'Text to translate',
    placeholder: 'Paste an explanation to translate into the chosen language…',
    promotesTo: 'note',
    requiresContext: true
  },
  {
    id: 'multilingual-teach',
    title: 'Teach in EN / HI / Hinglish',
    category: 'language',
    description: 'Explain any topic natively in English, हिन्दी, or Hinglish.',
    inputLabel: 'Topic to teach',
    placeholder: 'e.g., Photosynthesis light vs dark reactions',
    promotesTo: 'note',
    requiresContext: false
  },
  {
    id: 'adapt-difficulty',
    title: 'Adapt Difficulty',
    category: 'language',
    description: 'Rewrite an explanation at Foundation, Exam Ready, or Deep level.',
    inputLabel: 'Explanation or concept to adapt',
    placeholder: 'Paste text or name a concept to re-level…',
    promotesTo: 'note',
    requiresContext: false
  }
];

export interface PromptBuildOptions {
  language: AiLanguage;
  difficulty: AiDifficulty;
  contextSnippet?: string;
}

const LANGUAGE_INSTRUCTION: Record<AiLanguage, string> = {
  en: 'Respond in clear, concise English.',
  hi: 'स्पष्ट और सरल हिन्दी (Devanagari) में उत्तर दें; मानक वैज्ञानिक प्रतीक और इकाइयाँ यथावत रखें।',
  'hi-Latn': 'Clear Hinglish (Roman script Hindi + English technical terms) mein samjhao.'
};

export function buildCapabilityPrompt(
  capabilityId: AiCapabilityId,
  userInput: string,
  options: PromptBuildOptions
): { system: string; prompt: string } {
  const spec = AI_CAPABILITIES.find((c) => c.id === capabilityId);
  const diff = AI_DIFFICULTIES.find((d) => d.id === options.difficulty) ?? AI_DIFFICULTIES[1]!;
  const system = [
    'You are Synadex optional study assistant.',
    'STRICT RULE: Never fabricate sources, official PYQ years, citations, rank predictions, or examination facts.',
    'If unsure, say "Verify against your textbook/official syllabus."',
    LANGUAGE_INSTRUCTION[options.language],
    `Target difficulty: ${diff.label} — ${diff.guidance}`
  ].join(' ');

  const taskLine = spec
    ? `Task (${spec.title}): ${spec.description}`
    : `Task: ${capabilityId}`;

  const parts = [taskLine, `User input:\n${userInput.trim()}`];
  if (options.contextSnippet?.trim()) {
    parts.push(`Local context supplied by user:\n${options.contextSnippet.trim()}`);
  }
  if (capabilityId === 'create-flashcards') {
    parts.push('Format each draft flashcard as:\nQ: <question>\nA: <concise answer>');
  }
  if (capabilityId === 'generate-hints') {
    parts.push('Give ONLY Hint 1 (nudge), Hint 2 (concept), and Hint 3 (setup). Do NOT reveal the final numeric answer.');
  }
  if (capabilityId === 'generate-questions') {
    parts.push('Explicitly label every item as "[Draft Practice — NOT an official PYQ]".');
  }

  return { system, prompt: parts.join('\n\n') };
}

/** Deterministic offline structured study outline — zero network call, zero fabricated facts. */
export function buildOfflineStructuredDraft(
  capabilityId: AiCapabilityId,
  userInput: string,
  options: PromptBuildOptions
): string {
  const topic = userInput.trim() || 'Selected topic';
  const lang = options.language;
  const diff = options.difficulty;

  const header =
    lang === 'hi'
      ? `[ऑफ़लाइन संरचित मार्गदर्शिका · स्तर: ${diff} · शून्य नेटवर्क कॉल]`
      : lang === 'hi-Latn'
        ? `[Offline Structured Guide · Level: ${diff} · Zero Network Call]`
        : `[Offline Structured Guide · Level: ${diff} · Zero Network Call]`;

  if (capabilityId === 'create-flashcards') {
    const shortTopic = topic.slice(0, 72);
    if (lang === 'hi') {
      return [
        header,
        '',
        `Q: "${shortTopic}" की मुख्य परिभाषा या नियम क्या है?`,
        'A: [FSRS में जोड़ने से पहले अपनी सत्यापित पाठ्यपुस्तक/नोट्स से उत्तर भरें।]',
        '',
        `Q: "${shortTopic}" कब लागू होता है और इसकी सीमाएँ/अपवाद क्या हैं?`,
        'A: [यहाँ मान्यताएँ, मात्रक और सीमा-शर्तें लिखें।]',
        '',
        `Q: "${shortTopic}" में कौन-सी सामान्य गलती बार-बार होती है?`,
        'A: [यदि लागू हो तो अपनी Mistake Notebook से प्रविष्टि जोड़ें।]'
      ].join('\n');
    }
    if (lang === 'hi-Latn') {
      return [
        header,
        '',
        `Q: "${shortTopic}" ka core rule ya definition kya hai?`,
        'A: [FSRS mein approve karne se pehle apni verified textbook/notes se answer bharo.]',
        '',
        `Q: "${shortTopic}" kab apply hota hai aur iske edge cases kya hain?`,
        'A: [Yahan assumptions, SI units aur boundary conditions likho.]',
        '',
        `Q: "${shortTopic}" mein sabse common mistake kya hoti hai?`,
        'A: [Agar applicable ho to apni Mistake Notebook ki entry se link karo.]'
      ].join('\n');
    }
    return [
      header,
      '',
      `Q: What is the core definition or rule for "${shortTopic}"?`,
      'A: [Fill from your verified textbook/notes before approving into FSRS.]',
      '',
      `Q: When does "${shortTopic}" apply (and what are its edge cases)?`,
      'A: [List assumptions, units, and boundary conditions here.]',
      '',
      `Q: Which common mistake occurs with "${shortTopic}"?`,
      'A: [Link to an entry in your Mistake Notebook if applicable.]'
    ].join('\n');
  }

  if (capabilityId === 'generate-hints') {
    return [
      header,
      '',
      `Hint 1 (Nudge): Restate "${topic.slice(0, 90)}" in symbols and units without computing yet.`,
      'Hint 2 (Concept): Which conservation law, identity, or definition connects the given and unknown?',
      'Hint 3 (Setup): Test an extreme value (0, 1, or ∞) to sanity-check direction and dimensions.',
      '',
      'Note: Answer intentionally withheld. Try first in the 10-Step Logic Trainer.'
    ].join('\n');
  }

  if (capabilityId === 'generate-formulas') {
    return [
      header,
      '',
      `Topic: ${topic}`,
      '- Formula: [Write equation from verified textbook]',
      '- Symbols & SI Units: [symbol — meaning — SI unit]',
      '- Validity / Assumptions: [e.g., constant acceleration / ideal gas / small angle]',
      '- Tip: Verify dimensions in Mastery → Formulas → Dimensional Checker.'
    ].join('\n');
  }

  if (capabilityId === 'suggest-plan') {
    return [
      header,
      '',
      `Planning frame for: ${topic}`,
      '1. Diagnostic (15%): Attempt 10 mixed questions to spot real weak subtopics.',
      '2. Core repair (45%): Study textbook concepts + log mistakes in Mistake Notebook.',
      '3. Active recall (25%): Review due FSRS flashcards daily before new topics.',
      '4. Consolidation (15%): Timed practice + weekly reflection in Study Hub.',
      '',
      'Note: Nothing is auto-added to your Planner. Add tasks manually once satisfied.'
    ].join('\n');
  }

  if (capabilityId === 'translate-explanation' || capabilityId === 'multilingual-teach') {
    const line =
      lang === 'hi'
        ? 'अवधारणा को अपने शब्दों में 2 पंक्तियों में लिखें; सूत्र व मात्रक अंग्रेज़ी/मानक प्रतीकों में रखें।'
        : lang === 'hi-Latn'
          ? 'Is topic ko 2 simple Hinglish lines mein apne shabdon mein likho; formulas aur SI units standard rakho.'
          : 'Summarize the idea in 2 plain-English lines, keeping standard scientific symbols unchanged.';
    return [
      header,
      '',
      `Source: ${topic}`,
      `• ${line}`,
      '• For automatic machine translation, switch provider to Local Ollama or a consented external endpoint.'
    ].join('\n');
  }

  const spec = AI_CAPABILITIES.find((c) => c.id === capabilityId);
  return [
    header,
    '',
    `Mode: ${spec?.title ?? capabilityId}`,
    `Input: ${topic}`,
    options.contextSnippet?.trim() ? `Context length: ${options.contextSnippet.trim().length} chars` : '',
    '',
    'Structured Checklist:',
    '1. State the exact definition, assumptions, and units/constraints.',
    '2. Identify the key principle connecting input to goal.',
    '3. Work one simple case and one boundary/exception case.',
    '4. Record any uncertainty to verify in your official textbook or syllabus.',
    '5. Enable Local Ollama / WebGPU / Consented API for live model prose generation.'
  ]
    .filter((l) => l !== '')
    .join('\n');
}

export interface ParsedFlashcardDraft {
  front: string;
  back: string;
}

/** Parses Q:/A: blocks (or JSON [{front, back}]) safely for the mandatory Human Review Gate. */
export function parseFlashcardDrafts(raw: string): ParsedFlashcardDraft[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed) as unknown;
      if (Array.isArray(arr)) {
        const out = arr
          .filter(
            (item): item is { front: string; back: string } =>
              Boolean(item && typeof item === 'object' && typeof (item as { front?: unknown }).front === 'string' && typeof (item as { back?: unknown }).back === 'string')
          )
          .map((item) => ({ front: item.front.trim(), back: item.back.trim() }))
          .filter((c) => c.front && c.back);
        if (out.length > 0) return out;
      }
    } catch {
      // fall through to Q:/A: text parser
    }
  }

  const cards: ParsedFlashcardDraft[] = [];
  const regex = /(?:^|\n)\s*\*{0,2}Q\d*\*{0,2}:\s*\*{0,2}\s*([\s\S]*?)\n\s*\*{0,2}A\d*\*{0,2}:\s*\*{0,2}\s*([\s\S]*?)(?=\n\s*\n\s*\*{0,2}Q\d*\*{0,2}:|\n\s*\*{0,2}Q\d*\*{0,2}:|$)/gi;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(trimmed)) !== null) {
    const front = (match[1] ?? '').trim();
    const back = (match[2] ?? '').trim();
    if (front && back) cards.push({ front, back });
  }
  return cards;
}

export function validateAiEndpoint(
  provider: AiProviderId,
  rawEndpoint: string
): { valid: boolean; error?: string; normalized?: string } {
  if (provider === 'offline' || provider === 'webllm') return { valid: true };
  const trimmed = rawEndpoint.trim();
  if (!trimmed) {
    return { valid: false, error: 'Provider endpoint URL is required.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid absolute URL (e.g., http://127.0.0.1:11434/api/generate).' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// endpoints are allowed.' };
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
  if (provider === 'openai-compatible' && parsed.protocol === 'http:' && !isLocal) {
    return { valid: false, error: 'Remote OpenAI-compatible endpoints must use https:// to protect your prompt and key.' };
  }
  return { valid: true, normalized: parsed.toString() };
}

/* ============================================================================
 * Outbound Consent Gate & Live Provider Execution (REQ-130)
 * ============================================================================ */

export interface AiExecutionRequest {
  provider: AiProviderId;
  capabilityId: AiCapabilityId;
  input: string;
  language: AiLanguage;
  difficulty: AiDifficulty;
  contextSnippet?: string;
  endpoint?: string;
  model?: string;
  /** Ephemeral in-memory key for the current call ONLY. Never persist to DB/storage. */
  apiKeyMemoryOnly?: string;
  /** Must be true for any non-offline provider request. */
  userApprovedOnce: boolean;
  signal?: AbortSignal;
}

export interface AiExecutionResult {
  text: string;
  providerLabel: string;
  isOffline: boolean;
}

export function assertOutboundConsent(req: Pick<AiExecutionRequest, 'provider' | 'userApprovedOnce'>): void {
  if (req.provider === 'offline') return;
  if (!req.userApprovedOnce) {
    throw new Error(`Outbound consent required before calling provider "${req.provider}".`);
  }
}

/* ============================================================================
 * WebGPU Capability Probe & Optional @mlc-ai/web-llm Catalog (REQ-130)
 * ============================================================================ */

export interface WebLlmModelSpec {
  id: string;
  label: string;
  params: string;
  approxDownloadGb: number;
  minVramGb: number;
  license: string;
  licenseUrl: string;
  notes: string;
}

/** Curated open-weight MLC browser models — NEVER auto-downloaded. */
export const WEBLLM_MODEL_CATALOG: ReadonlyArray<WebLlmModelSpec> = [
  {
    id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 1B Instruct (q4f16)',
    params: '1B',
    approxDownloadGb: 0.9,
    minVramGb: 2,
    license: 'Llama 3.2 Community License',
    licenseUrl: 'https://www.llama.com/llama3_2/license/',
    notes: 'Fastest download for entry laptops; best for short hints & summaries.'
  },
  {
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    label: 'Qwen 2.5 1.5B Instruct (q4f16)',
    params: '1.5B',
    approxDownloadGb: 1.0,
    minVramGb: 2.5,
    license: 'Apache-2.0',
    licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0',
    notes: 'Permissive Apache-2.0 license; strong multilingual (EN/HI) baseline.'
  },
  {
    id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    label: 'Llama 3.2 3B Instruct (q4f16)',
    params: '3B',
    approxDownloadGb: 2.2,
    minVramGb: 4,
    license: 'Llama 3.2 Community License',
    licenseUrl: 'https://www.llama.com/llama3_2/license/',
    notes: 'Better reasoning quality; requires dedicated GPU or Apple Silicon.'
  },
  {
    id: 'Phi-3.5-mini-instruct-q4f16_1-MLC',
    label: 'Phi-3.5 Mini Instruct (q4f16)',
    params: '3.8B',
    approxDownloadGb: 2.4,
    minVramGb: 4.5,
    license: 'MIT',
    licenseUrl: 'https://opensource.org/license/mit',
    notes: 'MIT licensed; strong math/STEM outline quality on Tier-2 GPUs.'
  }
];

export interface WebGpuProbeResult {
  supported: boolean;
  reason: string;
  adapterSummary?: string;
}

export async function probeWebGpuSupport(): Promise<WebGpuProbeResult> {
  if (typeof navigator === 'undefined') {
    return { supported: false, reason: 'Navigator API unavailable (non-browser runtime).' };
  }
  const gpu = (navigator as unknown as { gpu?: { requestAdapter?: () => Promise<{ info?: { vendor?: string; architecture?: string; description?: string } } | null> } }).gpu;
  if (!gpu || typeof gpu.requestAdapter !== 'function') {
    return {
      supported: false,
      reason: 'WebGPU is not exposed by this browser. Use Offline Structured Mode or Local Ollama.'
    };
  }
  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        reason: 'No compatible WebGPU adapter found on this hardware.'
      };
    }
    const info = adapter.info;
    const parts = [info?.vendor, info?.architecture, info?.description].filter(Boolean);
    return {
      supported: true,
      reason: 'WebGPU adapter available.',
      adapterSummary: parts.length > 0 ? parts.join(' · ') : 'Generic WebGPU Adapter'
    };
  } catch (err) {
    return {
      supported: false,
      reason: `WebGPU probe failed: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

export interface WebLlmEngineLike {
  chat: {
    completions: {
      create(args: {
        messages: Array<{ role: 'system' | 'user'; content: string }>;
        temperature?: number;
      }): Promise<{ choices?: Array<{ message?: { content?: string | null } }> }>;
    };
  };
  unload?: () => Promise<void>;
}

export interface WebLlmModuleLike {
  CreateMLCEngine(
    modelId: string,
    opts?: { initProgressCallback?: (report: { text?: string; progress?: number }) => void }
  ): Promise<WebLlmEngineLike>;
}

/** Runs an AI request through the selected provider with strict consent enforcement. */
export async function executeAiRequest(
  req: AiExecutionRequest,
  deps?: {
    fetchImpl?: typeof fetch;
    webLlmLoader?: () => Promise<WebLlmModuleLike | null>;
    onWebLlmProgress?: (progressPct: number, statusText: string) => void;
  }
): Promise<AiExecutionResult> {
  assertOutboundConsent(req);

  const built = buildCapabilityPrompt(req.capabilityId, req.input, {
    language: req.language,
    difficulty: req.difficulty,
    contextSnippet: req.contextSnippet
  });

  if (req.provider === 'offline') {
    return {
      text: buildOfflineStructuredDraft(req.capabilityId, req.input, {
        language: req.language,
        difficulty: req.difficulty,
        contextSnippet: req.contextSnippet
      }),
      providerLabel: 'Offline Structured Mode',
      isOffline: true
    };
  }

  const fetchFn = deps?.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);

  if (req.provider === 'ollama') {
    if (!fetchFn) throw new Error('Fetch API is unavailable in this environment.');
    const endpoint = req.endpoint?.trim() || 'http://127.0.0.1:11434/api/generate';
    const model = req.model?.trim() || 'llama3.2';
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        system: built.system,
        prompt: built.prompt,
        stream: false
      }),
      signal: req.signal
    });
    if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}`);
    const data = (await res.json()) as { response?: string };
    return {
      text: data.response?.trim() || 'Empty response returned by local Ollama.',
      providerLabel: `Local Ollama (${model})`,
      isOffline: false
    };
  }

  if (req.provider === 'openai-compatible') {
    if (!fetchFn) throw new Error('Fetch API is unavailable in this environment.');
    const endpoint = req.endpoint?.trim();
    if (!endpoint) throw new Error('Enter a valid HTTPS OpenAI-compatible chat completions endpoint.');
    const model = req.model?.trim() || 'gpt-4o-mini';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (req.apiKeyMemoryOnly?.trim()) {
      headers.Authorization = `Bearer ${req.apiKeyMemoryOnly.trim()}`;
    }
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: built.system },
          { role: 'user', content: built.prompt }
        ],
        temperature: 0.3
      }),
      signal: req.signal
    });
    if (!res.ok) throw new Error(`Provider returned HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return {
      text: data.choices?.[0]?.message?.content?.trim() || 'Empty response returned by endpoint.',
      providerLabel: `Custom Endpoint (${model})`,
      isOffline: false
    };
  }

  // WebGPU (@mlc-ai/web-llm) — strictly opt-in, never auto-bundled into core PWA precache.
  const modelId = req.model?.trim() || WEBLLM_MODEL_CATALOG[1]!.id;
  const loader = deps?.webLlmLoader;
  const mod = loader ? await loader() : null;
  if (!mod) {
    throw new Error(
      'WebLLM runtime is not attached in this build (kept out of the 200 KB core shell). Install @mlc-ai/web-llm locally in an optional plugin host, or use Local Ollama / Offline Structured Mode.'
    );
  }
  const engine = await mod.CreateMLCEngine(modelId, {
    initProgressCallback: (report) => {
      deps?.onWebLlmProgress?.(Math.round((report.progress ?? 0) * 100), report.text ?? 'Loading weights…');
    }
  });
  try {
    const out = await engine.chat.completions.create({
      messages: [
        { role: 'system', content: built.system },
        { role: 'user', content: built.prompt }
      ],
      temperature: 0.3
    });
    return {
      text: out.choices?.[0]?.message?.content?.trim() || 'Empty response returned by WebLLM.',
      providerLabel: `WebGPU (${modelId})`,
      isOffline: true
    };
  } finally {
    await engine.unload?.();
  }
}

/* ============================================================================
 * 10-Step Logic-Building Reasoning Trainer (REQ-132 — Exact §18 Spec)
 * ============================================================================ */

export interface LogicStepSpec {
  index: number;
  title: string;
  prompt: string;
  isGate?: boolean;
}

/** Exact 10 steps from docs/SYNADEX_MASTER.md §18 lines 998–1007. */
export const LOGIC_TRAINER_STEPS: ReadonlyArray<LogicStepSpec> = [
  { index: 0, title: '1. Understand the problem', prompt: 'Restate the problem in plain words and sketch the setup mentally or on paper.' },
  { index: 1, title: '2. Identify known information', prompt: 'List every given value, unit, condition, boundary, or constraint.' },
  { index: 2, title: '3. Identify the required result', prompt: 'Name the exact unknown variable, expression, proof target, or output format.' },
  { index: 3, title: '4. Suggest relevant concepts', prompt: 'Recall candidate laws, theorems, reactions, data structures, or patterns.' },
  { index: 4, title: '5. Provide a small hint', prompt: 'Capture one tiny nudge that opens the first move without jumping to the answer.' },
  { index: 5, title: '6. Let the user attempt', prompt: 'Write your genuine attempt here before unlocking progressive hints or the solution.', isGate: true },
  { index: 6, title: '7. Provide progressive hints', prompt: 'If stuck after attempting, note the intermediate bridge equation or sub-case.' },
  { index: 7, title: '8. Explain the complete solution', prompt: 'Complete the full derivation step by step with unit and sign verification.' },
  { index: 8, title: '9. Compare alternative approaches', prompt: 'Compare a second method (energy vs force, algebra vs geometry, DP vs greedy).' },
  { index: 9, title: '10. Extract reusable reasoning patterns', prompt: 'Write the 1–2 line trigger rule so you recognize this pattern next time.' }
];

/** Exact 8 domains from docs/SYNADEX_MASTER.md §18 lines 1011–1018. */
export const LOGIC_TRAINER_DOMAINS: ReadonlyArray<{
  id: string;
  label: string;
  hintNudge: string;
  concepts: string[];
  altAngle: string;
}> = [
  {
    id: 'math',
    label: 'Mathematical reasoning',
    hintNudge: 'Check symmetry, substitution, factoring, or extreme values (x = 0, 1, ∞).',
    concepts: ['Substitution', 'Inequalities (AM-GM / Cauchy)', 'Symmetry & Parity', 'Case splitting'],
    altAngle: 'Compare algebraic manipulation against a quick graphical / geometric view.'
  },
  {
    id: 'physics',
    label: 'Physics reasoning',
    hintNudge: 'Draw a Free Body Diagram, pick axes, and check whether energy or momentum is conserved.',
    concepts: ['Conservation Laws', 'Dimensional Analysis', 'Reference Frames', 'Limiting Cases'],
    altAngle: 'Compare Newton’s laws (vector/time) against Work-Energy (scalar/position).'
  },
  {
    id: 'chemistry',
    label: 'Chemistry reasoning',
    hintNudge: 'Track oxidation states, mole ratios, limiting reagent, or electronic effects (I/M/R).',
    concepts: ['Stoichiometry', 'Thermodynamics & Equilibrium', 'Sterics vs Electronics', 'Mechanistic Arrow Pushing'],
    altAngle: 'Compare qualitative trend reasoning against numerical equilibrium constants.'
  },
  {
    id: 'aptitude',
    label: 'Logical aptitude',
    hintNudge: 'Translate verbal statements into a truth table, Venn diagram, or ordered timeline.',
    concepts: ['Contrapositive', 'Elimination', 'Invariant Quantities', 'Relative Order'],
    altAngle: 'Verify by testing counterexamples against the surviving options.'
  },
  {
    id: 'coding',
    label: 'Coding logic',
    hintNudge: 'Trace a 3-element input by hand before writing loops; check empty & single-item edge cases.',
    concepts: ['Loop Invariants', 'State Transitions', 'Edge Cases', 'Off-by-one Bounds'],
    altAngle: 'Compare brute-force correctness check against an invariant-driven linear pass.'
  },
  {
    id: 'pattern',
    label: 'Pattern recognition',
    hintNudge: 'Compute first and second differences, ratios, modular remainders, or alternating sub-series.',
    concepts: ['Differences / Ratios', 'Periodic Cycles', 'Mapping Rules', 'Small-n Table'],
    altAngle: 'Validate whether the rule explains every term, not just the first three.'
  },
  {
    id: 'decomposition',
    label: 'Problem decomposition',
    hintNudge: 'Split the goal into 2–3 independent sub-questions with explicit inputs and outputs.',
    concepts: ['Sub-goals', 'Interface Boundaries', 'Independent Variables', 'Sanity Checks'],
    altAngle: 'Compare top-down goal splitting against bottom-up known-fact chaining.'
  },
  {
    id: 'algorithmic',
    label: 'Algorithmic thinking',
    hintNudge: 'Name the bottleneck step, then test whether hashing, sorting, two-pointers, or DP removes it.',
    concepts: ['Time/Space Complexity', 'Greedy Choice', 'Divide & Conquer', 'Dynamic Programming'],
    altAngle: 'Compare recursive top-down memoization against iterative bottom-up tabulation.'
  }
];

export interface LogicGateResult {
  allowed: boolean;
  reason?: string;
}

/** Step machine gate preventing skipping past user attempt (Step 6) straight to Solution (Step 8). */
export function canAdvanceLogicStep(
  targetIndex: number,
  stepNotes: ReadonlyArray<string>,
  solutionUnlocked: boolean
): LogicGateResult {
  if (targetIndex <= 6) return { allowed: true };
  if (solutionUnlocked) return { allowed: true };
  const attemptText = (stepNotes[5] ?? '').trim();
  if (attemptText.length >= 6) return { allowed: true };
  return {
    allowed: false,
    reason: 'Write your attempt in Step 6 (at least 6 characters) before opening progressive solution steps — or click "Unlock Solution Anyway".'
  };
}

export function getLogicDomainGuidance(domainId: string, stepIndex: number): string {
  const dom = LOGIC_TRAINER_DOMAINS.find((d) => d.id === domainId) ?? LOGIC_TRAINER_DOMAINS[0]!;
  if (stepIndex === 3) return `Suggested concepts: ${dom.concepts.join(' · ')}`;
  if (stepIndex === 4 || stepIndex === 6) return `Hint focus: ${dom.hintNudge}`;
  if (stepIndex === 8) return `Alternative angle: ${dom.altAngle}`;
  return LOGIC_TRAINER_STEPS[stepIndex]?.prompt ?? '';
}

export function formatLogicPatternNote(opts: {
  domainLabel: string;
  problem: string;
  stepNotes: ReadonlyArray<string>;
}): { title: string; body: string; tags: string } {
  const cleanTitle = opts.problem.trim().slice(0, 52) || opts.domainLabel;
  const lines = [
    `# Logic Pattern — ${cleanTitle}`,
    `Domain: ${opts.domainLabel}`,
    '',
    '## Problem',
    opts.problem.trim() || '—',
    '',
    '## 10-Step Reasoning Trace',
    ...LOGIC_TRAINER_STEPS.map((step, i) => `### ${step.title}\n${(opts.stepNotes[i] ?? '').trim() || '—'}`)
  ];
  return {
    title: `Logic Pattern: ${cleanTitle}`,
    body: lines.join('\n'),
    tags: `logic,${opts.domainLabel}`
  };
}
