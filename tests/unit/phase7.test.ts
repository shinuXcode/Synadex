import { describe, expect, it, vi } from 'vitest';
import {
  AI_CAPABILITIES,
  AI_DIFFICULTIES,
  AI_LANGUAGES,
  buildCapabilityPrompt,
  buildOfflineStructuredDraft,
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
  type WebLlmModuleLike
} from '@synadex/core';

describe('Phase 7 — AI Assistant (REQ-112, REQ-130, REQ-131)', () => {
  it('defines all 16 unique §18 capabilities and builds grounded prompts in EN, HI, and Hinglish', () => {
    expect(AI_CAPABILITIES).toHaveLength(16);
    expect(new Set(AI_CAPABILITIES.map((c) => c.id)).size).toBe(16);

    for (const cap of AI_CAPABILITIES) {
      for (const lang of AI_LANGUAGES) {
        const diff = AI_DIFFICULTIES[1]!.id;
        const built = buildCapabilityPrompt(cap.id, 'Newton second law', {
          language: lang.id,
          difficulty: diff
        });
        expect(built.system).toMatch(/Never fabricate sources/i);
        expect(built.prompt).toContain('Newton second law');

        const offline = buildOfflineStructuredDraft(cap.id, 'Newton second law', {
          language: lang.id,
          difficulty: diff
        });
        expect(offline.length).toBeGreaterThan(20);
      }
    }
  });

  it('blocks outbound requests unless userApprovedOnce is true (zero fetch calls)', async () => {
    const fetchSpy = vi.fn();
    await expect(
      executeAiRequest(
        {
          provider: 'ollama',
          capabilityId: 'explain-concept',
          input: 'Torque',
          language: 'en',
          difficulty: 'intermediate',
          userApprovedOnce: false
        },
        { fetchImpl: fetchSpy as unknown as typeof fetch }
      )
    ).rejects.toThrow(/Outbound consent required/i);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Offline mode runs with zero consent prompt and zero network calls.
    const offline = await executeAiRequest(
      {
        provider: 'offline',
        capabilityId: 'generate-hints',
        input: 'Find integral of x e^x',
        language: 'hi-Latn',
        difficulty: 'beginner',
        userApprovedOnce: false
      },
      { fetchImpl: fetchSpy as unknown as typeof fetch }
    );
    expect(offline.isOffline).toBe(true);
    expect(offline.text).toMatch(/Hint 1/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('supports consented Ollama and OpenAI-compatible mock providers with memory-only key', async () => {
    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.includes('11434')) {
        return new Response(JSON.stringify({ response: 'Ollama grounded explanation' }), { status: 200 });
      }
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer sk-memory-only');
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Endpoint grounded explanation' } }] }),
        { status: 200 }
      );
    });

    const ollamaRes = await executeAiRequest(
      {
        provider: 'ollama',
        capabilityId: 'explain-concept',
        input: 'Gauss law',
        language: 'en',
        difficulty: 'intermediate',
        endpoint: 'http://127.0.0.1:11434/api/generate',
        model: 'llama3.2',
        userApprovedOnce: true
      },
      { fetchImpl: mockFetch as unknown as typeof fetch }
    );
    expect(ollamaRes.text).toBe('Ollama grounded explanation');
    expect(ollamaRes.isOffline).toBe(false);

    const apiRes = await executeAiRequest(
      {
        provider: 'openai-compatible',
        capabilityId: 'summarize-document',
        input: 'Notes excerpt',
        language: 'en',
        difficulty: 'advanced',
        endpoint: 'https://example.invalid/v1/chat/completions',
        model: 'test-model',
        apiKeyMemoryOnly: 'sk-memory-only',
        userApprovedOnce: true
      },
      { fetchImpl: mockFetch as unknown as typeof fetch }
    );
    expect(apiRes.text).toBe('Endpoint grounded explanation');
  });

  it('probes WebGPU safely, validates catalog licenses, and runs optional WebLLM adapter with unload', async () => {
    const probe = await probeWebGpuSupport();
    expect(typeof probe.supported).toBe('boolean');
    expect(WEBLLM_MODEL_CATALOG.length).toBeGreaterThanOrEqual(4);
    for (const m of WEBLLM_MODEL_CATALOG) {
      expect(m.license.length).toBeGreaterThan(0);
      expect(m.approxDownloadGb).toBeGreaterThan(0);
    }

    // Missing loader throws honest message rather than faking output.
    await expect(
      executeAiRequest({
        provider: 'webllm',
        capabilityId: 'explain-concept',
        input: 'Entropy',
        language: 'en',
        difficulty: 'intermediate',
        userApprovedOnce: true
      })
    ).rejects.toThrow(/not attached in this build/i);

    const unload = vi.fn(async () => {});
    const onProgress = vi.fn();
    const fakeModule: WebLlmModuleLike = {
      CreateMLCEngine: async (_modelId, opts) => {
        opts?.initProgressCallback?.({ progress: 0.5, text: 'Halfway' });
        opts?.initProgressCallback?.({ progress: 1, text: 'Ready' });
        return {
          chat: {
            completions: {
              create: async () => ({ choices: [{ message: { content: 'WebGPU local output' } }] })
            }
          },
          unload
        };
      }
    };

    const res = await executeAiRequest(
      {
        provider: 'webllm',
        capabilityId: 'explain-concept',
        input: 'Entropy',
        language: 'en',
        difficulty: 'intermediate',
        model: WEBLLM_MODEL_CATALOG[1]!.id,
        userApprovedOnce: true
      },
      { webLlmLoader: async () => fakeModule, onWebLlmProgress: onProgress }
    );
    expect(res.text).toBe('WebGPU local output');
    expect(res.isOffline).toBe(true);
    expect(onProgress).toHaveBeenCalledWith(100, 'Ready');
    expect(unload).toHaveBeenCalledTimes(1);
  });

  it('parses Q:/A: and JSON flashcard drafts cleanly for Human Review Gate', () => {
    const qaDraft = buildOfflineStructuredDraft('create-flashcards', 'Mitochondria', {
      language: 'en',
      difficulty: 'intermediate'
    });
    const parsedQa = parseFlashcardDrafts(qaDraft);
    expect(parsedQa).toHaveLength(3);
    expect(parsedQa[0]?.front).toContain('Mitochondria');

    const jsonCards = parseFlashcardDrafts(JSON.stringify([{ front: 'SI unit of force', back: 'Newton (N)' }]));
    expect(jsonCards).toEqual([{ front: 'SI unit of force', back: 'Newton (N)' }]);

    const mdCards = parseFlashcardDrafts('**Q1:** Law of inertia?\n**A1:** Newton first law.\n\n**Q2:** Unit of power?\n**A2:** Watt (J/s).');
    expect(mdCards).toHaveLength(2);
    expect(mdCards[0]).toEqual({ front: 'Law of inertia?', back: 'Newton first law.' });

    const hiDraft = buildOfflineStructuredDraft('create-flashcards', 'ओम का नियम', {
      language: 'hi',
      difficulty: 'intermediate'
    });
    expect(hiDraft).toContain('की मुख्य परिभाषा या नियम क्या है?');
    expect(hiDraft).not.toContain('What is the');

    const hinglishDraft = buildOfflineStructuredDraft('create-flashcards', 'Ohm law', {
      language: 'hi-Latn',
      difficulty: 'intermediate'
    });
    expect(hinglishDraft).toContain('ka core rule ya definition kya hai?');
    expect(hinglishDraft).not.toContain('What is the');
  });

  it('validates provider endpoints and rejects unsafe protocols or remote plain HTTP', () => {
    expect(validateAiEndpoint('offline', '').valid).toBe(true);
    expect(validateAiEndpoint('ollama', 'http://127.0.0.1:11434/api/generate').valid).toBe(true);
    expect(validateAiEndpoint('ollama', 'not-a-url').valid).toBe(false);
    expect(validateAiEndpoint('ollama', 'javascript:alert(1)').valid).toBe(false);
    expect(validateAiEndpoint('openai-compatible', 'http://example.invalid/v1/chat/completions').valid).toBe(false);
    expect(validateAiEndpoint('openai-compatible', 'https://example.invalid/v1/chat/completions').valid).toBe(true);
  });
});

describe('Phase 7 — 10-Step Logic-Building Trainer (REQ-132)', () => {
  it('enforces exact 10 steps, 8 domains, and gates solution steps until Step 6 attempt', () => {
    expect(LOGIC_TRAINER_STEPS).toHaveLength(10);
    expect(LOGIC_TRAINER_DOMAINS).toHaveLength(8);

    const empty = LOGIC_TRAINER_STEPS.map(() => '');
    expect(canAdvanceLogicStep(5, empty, false).allowed).toBe(true);
    expect(canAdvanceLogicStep(7, empty, false).allowed).toBe(false);
    expect(canAdvanceLogicStep(7, empty, true).allowed).toBe(true);

    const withAttempt = [...empty];
    withAttempt[5] = 'Using energy conservation mgh = 1/2 mv^2';
    expect(canAdvanceLogicStep(7, withAttempt, false).allowed).toBe(true);

    expect(getLogicDomainGuidance('physics', 3)).toContain('Conservation Laws');
    expect(getLogicDomainGuidance('algorithmic', 8)).toMatch(/memoization/i);

    const formatted = formatLogicPatternNote({
      domainLabel: 'Physics reasoning',
      problem: 'Block sliding down frictionless incline',
      stepNotes: withAttempt
    });
    expect(formatted.title).toContain('Block sliding');
    expect(formatted.body).toContain('mgh = 1/2 mv^2');
    expect(formatted.tags).toBe('logic,Physics reasoning');
  });
});
