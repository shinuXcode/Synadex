import { describe, expect, it } from 'vitest';
import { examTemplateSchema, STARTER_EXAM_PACKS, STARTER_FORMULAS } from '@synadex/core';
import { EXPANDED_EXAM_PACKS, EXPANDED_FORMULA_PACKS } from '@synadex/core/packs';

describe('Phase 8 — Expanded Exam & Formula Packs (REQ-012..016, REQ-251)', () => {
  it('validates all 21 expanded exam packs with zero fabricated PYQs and unique IDs', () => {
    expect(EXPANDED_EXAM_PACKS.length).toBeGreaterThanOrEqual(21);
    const allIds = [...STARTER_EXAM_PACKS, ...EXPANDED_EXAM_PACKS].map((p) => p.id);
    expect(new Set(allIds).size).toBe(allIds.length);

    const categories = new Set(EXPANDED_EXAM_PACKS.map((p) => p.category));
    expect(categories.has('school')).toBe(true);
    expect(categories.has('engineering')).toBe(true);
    expect(categories.has('medical')).toBe(true);
    expect(categories.has('government')).toBe(true);
    expect(categories.has('higher-ed')).toBe(true);

    for (const pack of EXPANDED_EXAM_PACKS) {
      const parsed = examTemplateSchema.safeParse(pack);
      expect(parsed.success, `Pack ${pack.id} failed schema validation`).toBe(true);
      expect(pack.meta.containsPyqs).toBe(false);
      expect(pack.meta.source.length).toBeGreaterThan(5);
      expect(pack.meta.license.length).toBeGreaterThan(2);
    }
  });

  it('validates all expanded formula packs carry source and license metadata', () => {
    expect(EXPANDED_FORMULA_PACKS.length).toBeGreaterThanOrEqual(16);
    const allNames = [...STARTER_FORMULAS, ...EXPANDED_FORMULA_PACKS].map((f) => f.name);
    expect(new Set(allNames).size).toBe(allNames.length);

    for (const f of EXPANDED_FORMULA_PACKS) {
      expect(f.latex.length).toBeGreaterThan(0);
      expect(f.source?.length ?? 0).toBeGreaterThan(3);
      expect(f.license?.length ?? 0).toBeGreaterThan(2);
    }
  });
});
