import { describe, expect, it } from 'vitest';
import {
  buildTruthTable,
  CODING_CHALLENGES,
  computeBohrShells,
  computeComplexityRows,
  computeHardyWeinberg,
  computeLogisticGrowth,
  computeProjectile,
  computeQuadratic,
  computeRcCharging,
  computeRegularPolygon,
  computeThinLens,
  createSignedPack,
  DEBUGGING_CHECKLIST,
  getFlowchartSteps,
  PACK_TYPES,
  PLUGIN_TYPES,
  PSEUDOCODE_LIBRARY,
  SIM_DOMAINS,
  STARTER_AUTOMATION_RULES,
  validatePluginManifest,
  verifyAndParsePack
} from '@synadex/core/phase9';

describe('Phase 9 — 9 Analytical Simulations (REQ-252)', () => {
  it('registers all 9 domains and matches exact analytical reference points', () => {
    expect(SIM_DOMAINS).toHaveLength(9);

    const p = computeProjectile(20, 45, 0, 10);
    expect(p.range).toBeCloseTo(40, 5);
    expect(p.maxH).toBeCloseTo(10, 5);
    expect(p.tFlight).toBeCloseTo(2 * Math.SQRT2, 5);

    const rcTau = computeRcCharging(10, 1000, 1000, 1); // tau = 1s
    expect(rcTau.tau).toBeCloseTo(1, 6);
    expect(rcTau.vCap).toBeCloseTo(10 * (1 - Math.exp(-1)), 4);

    // Thin lens: f=10, u=-20 => v=+20, m=-1 (Real, Inverted)
    const lens = computeThinLens(10, 20);
    expect(lens.vCm).toBeCloseTo(20, 5);
    expect(lens.magnification).toBeCloseTo(-1, 5);
    expect(lens.nature).toBe('Real');
    expect(lens.orientation).toBe('Inverted');

    // Quadratic x^2 - 2x - 3 = 0 => roots -1, 3
    const q = computeQuadratic(1, -2, -3, 1);
    expect(q.roots).toEqual([-1, 3]);
    expect(q.slopeAtX).toBe(0);

    // Hexagon interior angle = 120°
    const hex = computeRegularPolygon(6, 1);
    expect(hex.interiorDeg).toBeCloseTo(120, 5);

    // Carbon Z=6 => [2,4], Calcium Z=20 => [2,8,8,2]
    expect(computeBohrShells(6)).toEqual([2, 4]);
    expect(computeBohrShells(20)).toEqual([2, 8, 8, 2]);

    // Hardy-Weinberg p=0.6 => p²+2pq+q²=1
    const hw = computeHardyWeinberg(0.6);
    expect(hw.p2 + hw.twoPq + hw.q2).toBeCloseTo(1, 8);
    expect(computeLogisticGrowth(10, 100, 0.5, 100)).toBeCloseTo(100, 3);
  });
});

describe('Phase 9 — Coding Workspace, 9 Rules & Signed .synadex-pack (REQ-257, REQ-210, REQ-220)', () => {
  it('provides non-eval truth tables, complexity rows, pseudocode, checklist, challenges & 9 starter rules', () => {
    const xor = buildTruthTable('XOR');
    expect(xor.map((r) => r.out)).toEqual([false, true, true, false]);
    expect(computeComplexityRows(1024)[0]?.ops).toBe(1);
    expect(PSEUDOCODE_LIBRARY.length).toBeGreaterThanOrEqual(5);
    expect(DEBUGGING_CHECKLIST).toHaveLength(8);
    expect(CODING_CHALLENGES.length).toBeGreaterThanOrEqual(5);
    expect(STARTER_AUTOMATION_RULES).toHaveLength(9);
  });

  it('creates, verifies, and rejects tampered or wrong-passphrase .synadex-pack bundles', async () => {
    const bundle = await createSignedPack({
      title: 'Test Optics Pack',
      author: 'Student',
      permissionScope: ['read:notes', 'read:flashcards'],
      passphrase: 'secret-passphrase-123',
      payload: {
        notes: [{ title: 'Snell Law', body: 'n1 sin θ1 = n2 sin θ2' }]
      }
    });
    expect(bundle.signed).toBe(true);
    const raw = JSON.stringify(bundle);

    const ok = await verifyAndParsePack(raw, 'secret-passphrase-123');
    expect(ok.valid).toBe(true);
    expect(ok.signatureVerified).toBe(true);

    const wrongPass = await verifyAndParsePack(raw, 'wrong');
    expect(wrongPass.valid).toBe(false);
    expect(wrongPass.error).toMatch(/wrong passphrase/i);

    const tampered = JSON.stringify({ ...bundle, payload: { notes: [{ title: 'Hacked', body: 'x' }] } });
    const badHash = await verifyAndParsePack(tampered, 'secret-passphrase-123');
    expect(badHash.valid).toBe(false);
    expect(badHash.error).toMatch(/checksum mismatch/i);

    const badScope = JSON.stringify({ ...bundle, permissionScope: ['admin:delete-all'] });
    const badScopeRes = await verifyAndParsePack(badScope, 'secret-passphrase-123');
    expect(badScopeRes.valid).toBe(false);
    expect(badScopeRes.error).toMatch(/permission scope/i);
  });

  it('validates dynamic flowcharts, pack types, starter permissions, and §36 plugin manifests', () => {
    expect(PACK_TYPES).toHaveLength(9);
    expect(PLUGIN_TYPES).toHaveLength(9);
    expect(getFlowchartSteps('binary-search')).not.toEqual(getFlowchartSteps('bfs'));
    expect(STARTER_AUTOMATION_RULES.every((r) => Boolean(r.permission) && r.permissionGranted === true)).toBe(true);

    const valid = JSON.stringify({
      id: 'cbse-pack-ext',
      name: 'CBSE Pack Extension',
      type: 'exam-pack',
      version: '1.2.0',
      attribution: 'MIT · Test Author',
      compatibility: '>=0.1.0',
      permissions: ['read:notes', 'register:pack'],
      resourceLimits: { maxMemoryMb: 16, maxCpuMs: 250, network: false },
      signed: true
    });
    expect(validatePluginManifest(valid).ok).toBe(true);

    const unsigned = valid.replace('"signed":true', '"signed":false');
    expect(validatePluginManifest(unsigned).ok).toBe(false);

    const netAccess = valid.replace('"network":false', '"network":true');
    expect(validatePluginManifest(netAccess).ok).toBe(false);

    const hugeMem = valid.replace('"maxMemoryMb":16', '"maxMemoryMb":512');
    expect(validatePluginManifest(hugeMem).ok).toBe(false);

    const badPerm = valid.replace('"register:pack"', '"fs:write"');
    expect(validatePluginManifest(badPerm).ok).toBe(false);
  });
});
