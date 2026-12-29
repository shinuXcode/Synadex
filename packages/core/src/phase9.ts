/* ============================================================================
 * Phase 9 Lazy Subpath Engine (@synadex/core/phase9)
 * Implements REQ-121, REQ-210 (9 starter rules), REQ-220 (.synadex-pack signed bundles),
 * REQ-252 (9 interactive simulation domains), and REQ-257 (10 coding workspace tools).
 * Kept outside the core barrel so eager PWA shell stays comfortably under 200 KB gzip.
 * ============================================================================ */

export const SIM_DOMAINS = [
  { id: 'projectile', label: 'Physics Motion — Projectile (2D)' },
  { id: 'pendulum', label: 'Rotation / SHM — Simple Pendulum' },
  { id: 'electricity', label: 'Electricity — RC Circuit Charging' },
  { id: 'waves', label: 'Waves — Standing Wave Superposition' },
  { id: 'optics', label: 'Optics — Thin Lens Ray Formula' },
  { id: 'math', label: 'Math Graphs — Quadratic & Slope' },
  { id: 'geometry', label: 'Geometry — Regular Polygon & Angles' },
  { id: 'chemistry', label: 'Chemistry — Bohr Shells & VSEPR' },
  { id: 'biology', label: 'Biology — Hardy-Weinberg & Logistic Growth' }
] as const;

export type SimDomainId = (typeof SIM_DOMAINS)[number]['id'];

export function computeProjectile(v0: number, angleDeg: number, t: number, g = 9.81) {
  const rad = (angleDeg * Math.PI) / 180;
  const tFlight = (2 * v0 * Math.sin(rad)) / g;
  const range = (v0 * v0 * Math.sin(2 * rad)) / g;
  const maxH = (v0 * v0 * Math.sin(rad) ** 2) / (2 * g);
  const clampedT = Math.min(Math.max(0, t), tFlight);
  const x = v0 * Math.cos(rad) * clampedT;
  const y = Math.max(0, v0 * Math.sin(rad) * clampedT - 0.5 * g * clampedT * clampedT);
  return { tFlight, range, maxH, x, y, rad };
}

export function computeRcCharging(vSource: number, rOhms: number, cMicroF: number, tSec: number) {
  const cFarads = cMicroF * 1e-6;
  const tau = Math.max(1e-9, rOhms * cFarads);
  const vCap = vSource * (1 - Math.exp(-tSec / tau));
  const currentMa = ((vSource / Math.max(1, rOhms)) * Math.exp(-tSec / tau)) * 1000;
  return { tau, vCap, currentMa, pctCharged: vSource > 0 ? (vCap / vSource) * 100 : 0 };
}

export function computeThinLens(fCm: number, uCm: number) {
  // Cartesian sign convention: real object on left => u < 0
  const uSigned = -Math.abs(uCm);
  const denom = 1 / fCm + 1 / uSigned;
  if (Math.abs(denom) < 1e-9) {
    return { vCm: Infinity, magnification: Infinity, nature: 'Image at infinity', orientation: '—' };
  }
  const vCm = 1 / denom;
  const magnification = vCm / uSigned;
  return {
    vCm,
    magnification,
    nature: vCm > 0 ? 'Real' : 'Virtual',
    orientation: magnification < 0 ? 'Inverted' : 'Erect'
  };
}

export function computeQuadratic(a: number, b: number, c: number, xProbe = 0) {
  const disc = b * b - 4 * a * c;
  const slopeAtX = 2 * a * xProbe + b;
  const yAtX = a * xProbe * xProbe + b * xProbe + c;
  const vertexX = Math.abs(a) > 1e-9 ? -b / (2 * a) : 0;
  const vertexY = a * vertexX * vertexX + b * vertexX + c;
  const roots: number[] = [];
  if (Math.abs(a) > 1e-9 && disc >= 0) {
    const s = Math.sqrt(disc);
    roots.push((-b - s) / (2 * a));
    if (disc > 1e-9) roots.push((-b + s) / (2 * a));
  }
  return { disc, roots, slopeAtX, yAtX, vertexX, vertexY };
}

export function computeRegularPolygon(sides: number, radius = 1) {
  const n = Math.max(3, Math.min(20, Math.round(sides)));
  const interiorDeg = ((n - 2) * 180) / n;
  const exteriorDeg = 360 / n;
  const sideLen = 2 * radius * Math.sin(Math.PI / n);
  const area = 0.5 * n * radius * radius * Math.sin((2 * Math.PI) / n);
  return { sides: n, interiorDeg, exteriorDeg, sideLen, perimeter: n * sideLen, area };
}

export function computeBohrShells(atomicNumber: number): number[] {
  const z = Math.max(1, Math.min(20, Math.round(atomicNumber)));
  const caps = [2, 8, 8, 2];
  const out: number[] = [];
  let rem = z;
  for (const cap of caps) {
    if (rem <= 0) break;
    const take = Math.min(cap, rem);
    out.push(take);
    rem -= take;
  }
  return out;
}

export const VSEPR_SHAPES: ReadonlyArray<{ steric: string; shape: string; angle: string; example: string }> = [
  { steric: '2 (2 BP, 0 LP)', shape: 'Linear', angle: '180°', example: 'BeCl₂, CO₂' },
  { steric: '3 (3 BP, 0 LP)', shape: 'Trigonal Planar', angle: '120°', example: 'BF₃' },
  { steric: '3 (2 BP, 1 LP)', shape: 'Bent (Angular)', angle: '~117°', example: 'SO₂' },
  { steric: '4 (4 BP, 0 LP)', shape: 'Tetrahedral', angle: '109.5°', example: 'CH₄' },
  { steric: '4 (3 BP, 1 LP)', shape: 'Trigonal Pyramidal', angle: '~107°', example: 'NH₃' },
  { steric: '4 (2 BP, 2 LP)', shape: 'Bent', angle: '~104.5°', example: 'H₂O' },
  { steric: '5 (5 BP, 0 LP)', shape: 'Trigonal Bipyramidal', angle: '90° / 120°', example: 'PCl₅' },
  { steric: '6 (6 BP, 0 LP)', shape: 'Octahedral', angle: '90°', example: 'SF₆' }
];

export function computeHardyWeinberg(p: number) {
  const pc = Math.max(0, Math.min(1, p));
  const q = 1 - pc;
  return { p: pc, q, p2: pc * pc, twoPq: 2 * pc * q, q2: q * q };
}

export function computeLogisticGrowth(n0: number, capacityK: number, r: number, t: number): number {
  if (capacityK <= 0 || n0 <= 0) return 0;
  return capacityK / (1 + ((capacityK - n0) / n0) * Math.exp(-r * t));
}

/* ============================================================================
 * 10 Coding Workspace Sub-Tools (REQ-257 — Zero eval())
 * ============================================================================ */

export type LogicOp = 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'IMPLIES';

export function buildTruthTable(op: LogicOp): Array<{ a: boolean; b: boolean; out: boolean }> {
  const rows: Array<{ a: boolean; b: boolean; out: boolean }> = [];
  for (const a of [false, true]) {
    for (const b of [false, true]) {
      let out = false;
      if (op === 'AND') out = a && b;
      else if (op === 'OR') out = a || b;
      else if (op === 'XOR') out = a !== b;
      else if (op === 'NAND') out = !(a && b);
      else if (op === 'NOR') out = !(a || b);
      else out = !a || b;
      rows.push({ a, b, out });
    }
  }
  return rows;
}

export function computeComplexityRows(n: number) {
  const size = Math.max(1, Math.min(1_000_000, Math.round(n)));
  return [
    { notation: 'O(1)', ops: 1, label: 'Constant (hash lookup)' },
    { notation: 'O(log n)', ops: Math.ceil(Math.log2(size + 1)), label: 'Logarithmic (binary search)' },
    { notation: 'O(n)', ops: size, label: 'Linear (single pass)' },
    { notation: 'O(n log n)', ops: Math.round(size * Math.log2(size + 1)), label: 'Linearithmic (merge/tim sort)' },
    { notation: 'O(n²)', ops: size * size, label: 'Quadratic (nested loop)' }
  ];
}

export const PSEUDOCODE_LIBRARY: ReadonlyArray<{ id: string; title: string; complexity: string; code: string }> = [
  {
    id: 'binary-search',
    title: 'Binary Search',
    complexity: 'Time O(log n) · Space O(1)',
    code: 'lo ← 0, hi ← len(A) - 1\nwhile lo ≤ hi:\n  mid ← lo + ⌊(hi - lo) / 2⌋\n  if A[mid] == target: return mid\n  else if A[mid] < target: lo ← mid + 1\n  else: hi ← mid - 1\nreturn -1'
  },
  {
    id: 'two-pointers',
    title: 'Two Pointers (Sorted Pair Sum)',
    complexity: 'Time O(n) · Space O(1)',
    code: 'l ← 0, r ← len(A) - 1\nwhile l < r:\n  s ← A[l] + A[r]\n  if s == target: return (l, r)\n  else if s < target: l ← l + 1\n  else: r ← r - 1\nreturn none'
  },
  {
    id: 'bfs',
    title: 'Breadth-First Search (BFS)',
    complexity: 'Time O(V + E) · Space O(V)',
    code: 'queue ← [start]; visited ← {start}\nwhile queue not empty:\n  u ← dequeue(queue)\n  for v in adj[u]:\n    if v not in visited:\n      add v to visited; enqueue(v)'
  },
  {
    id: 'dfs',
    title: 'Depth-First Search (Iterative)',
    complexity: 'Time O(V + E) · Space O(V)',
    code: 'stack ← [start]; visited ← {}\nwhile stack not empty:\n  u ← pop(stack)\n  if u in visited: continue\n  add u to visited\n  push unvisited neighbors of u'
  },
  {
    id: 'knapsack',
    title: '0/1 Knapsack DP',
    complexity: 'Time O(nW) · Space O(W)',
    code: 'dp[0..W] ← 0\nfor each (weight w, value v):\n  for cap from W down to w:\n    dp[cap] ← max(dp[cap], dp[cap - w] + v)\nreturn dp[W]'
  }
];

export const DEBUGGING_CHECKLIST: ReadonlyArray<{ id: string; title: string; check: string }> = [
  { id: 'empty', title: 'Empty / 1-element input', check: 'Does the code survive n = 0 and n = 1 without index errors?' },
  { id: 'offbyone', title: 'Off-by-one bounds', check: 'Check < vs ≤, mid = lo + floor((hi - lo) / 2), and loop termination.' },
  { id: 'base', title: 'Missing recursion base case', check: 'Verify every recursive branch strictly reduces problem size.' },
  { id: 'overflow', title: 'Numeric overflow / precision', check: 'Guard sums/products and compare floats with |a - b| < eps.' },
  { id: 'dup', title: 'Duplicates & ties', check: 'Trace arrays with all identical elements or negative values.' },
  { id: 'mut', title: 'Unintended input mutation', check: 'Clone arrays before sorting if caller expects original order.' },
  { id: 'complex', title: 'Hidden O(n²) inside loop', check: 'Avoid linear .includes()/.shift() inside an outer loop.' },
  { id: 'state', title: 'Stale state / unreset vars', check: 'Reset accumulators, visited sets, and pointers between test cases.' }
];

export function getFlowchartSteps(pseudoId: string): [string, string, string, string] {
  switch (pseudoId) {
    case 'binary-search':
      return ['lo=0, hi=n-1', 'lo ≤ hi ?', 'Halve range', 'Return mid/-1'];
    case 'two-pointers':
      return ['l=0, r=n-1', 'l < r & sum?', 'Move l++ / r--', 'Return (l, r)'];
    case 'bfs':
      return ['Enqueue start', 'Queue empty?', 'Visit neighbors', 'Done'];
    case 'dfs':
      return ['Push start', 'Stack empty?', 'Pop & push adj', 'Done'];
    case 'knapsack':
      return ['dp[0..W] = 0', 'For item & cap', 'max(skip, take)', 'Return dp[W]'];
    default:
      return ['Init State', 'Loop / Check', 'Update Bounds', 'Return'];
  }
}

export const CODING_CHALLENGES: ReadonlyArray<{ id: string; title: string; difficulty: string; prompt: string; hint: string; target: string }> = [
  { id: 'ch-1', title: 'First Occurrence in Sorted Array', difficulty: 'Easy', prompt: 'Modify binary search to return the smallest index of target (or -1).', hint: 'On match, save ans = mid and continue left with hi = mid - 1.', target: 'O(log n)' },
  { id: 'ch-2', title: 'Valid Balanced Brackets', difficulty: 'Easy', prompt: 'Return true if ()[]{} brackets open and close in strict LIFO order.', hint: 'Push openers to a stack; match every closer against stack top.', target: 'O(n)' },
  { id: 'ch-3', title: 'Two-Sum on Sorted Array', difficulty: 'Easy', prompt: 'Find indices (i, j) where A[i] + A[j] == K with O(1) extra memory.', hint: 'Start pointers at ends; move left up if sum too small, right down if too large.', target: 'O(n) / O(1)' },
  { id: 'ch-4', title: 'Minimum Coin Change', difficulty: 'Medium', prompt: 'Given coin values and amount M, compute minimum coins or -1.', hint: 'Build dp[0..M] with dp[0] = 0 and transition dp[a] = min(dp[a], 1 + dp[a-c]).', target: 'O(M × k)' },
  { id: 'ch-5', title: 'Cycle Detection in Directed Graph', difficulty: 'Medium', prompt: 'Detect if a prerequisite DAG contains a cycle.', hint: 'Use Kahn topological sort (in-degree queue) or 3-color DFS.', target: 'O(V + E)' }
];

/* ============================================================================
 * 9 Starter Automation Rules (REQ-210)
 * ============================================================================ */

export interface StarterAutomationRule {
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
  permission?: string;
  permissionGranted?: boolean;
}

export const STARTER_AUTOMATION_RULES: StarterAutomationRule[] = [
  { name: 'Backup Reminder', trigger: 'Every Sunday', condition: 'last_backup > 7d', action: 'Show local notification', enabled: true, permission: 'notifications', permissionGranted: true },
  { name: 'Mistake Review Prompt', trigger: 'Mock submitted', condition: 'mistakes > 0', action: 'Queue unresolved retry', enabled: true, permission: 'tasks', permissionGranted: true },
  { name: 'Low Energy Rest', trigger: 'Reflection saved', condition: 'energy == Low', action: 'Suggest 10 min break', enabled: false, permission: 'reflections', permissionGranted: true },
  { name: 'FSRS Due Digest', trigger: 'Daily 08:00', condition: 'due_cards > 10', action: 'Notify due revision count', enabled: true, permission: 'flashcards', permissionGranted: true },
  { name: 'Streak Recovery Guard', trigger: 'Missed day', condition: 'habit.recoveryDays > 0', action: 'Offer grace day prompt', enabled: true, permission: 'notifications', permissionGranted: true },
  { name: 'Exam Countdown Alert', trigger: 'Every Monday', condition: 'days_left <= 30', action: 'Pin countdown notice', enabled: true, permission: 'notifications', permissionGranted: true },
  { name: 'Crawler Staging Review', trigger: 'Crawl complete', condition: 'staged_items > 0', action: 'Badge Study Hub widget', enabled: true, permission: 'crawler', permissionGranted: true },
  { name: 'Weekly Reflection Prompt', trigger: 'Sunday 20:00', condition: 'reflections_week == 0', action: 'Suggest 2-min review', enabled: false, permission: 'reflections', permissionGranted: true },
  { name: 'Overdue Task Check', trigger: 'App launch', condition: 'overdue_tasks >= 3', action: 'Offer diff-preview reschedule', enabled: true, permission: 'tasks', permissionGranted: true }
];

/* ============================================================================
 * Signed .synadex-pack Shareable Bundles (REQ-220 — §28)
 * ============================================================================ */

export const PACK_TYPES = [
  'workspace-package',
  'study-plan',
  'question-set',
  'flashcards',
  'notes',
  'resource-collection',
  'challenge',
  'group-goal',
  'teacher-assignment'
] as const;
export type SynadexPackType = (typeof PACK_TYPES)[number];

export const PACK_ALLOWED_SCOPES = ['read:tasks', 'read:flashcards', 'read:notes', 'read:questions'] as const;
export type PackPermissionScope = (typeof PACK_ALLOWED_SCOPES)[number];

export interface SynadexPackPayload {
  tasks?: Array<{ title: string; subject: string }>;
  flashcards?: Array<{ deck: string; front: string; back: string }>;
  notes?: Array<{ title: string; body: string }>;
  questions?: Array<{ stem: string; subject: string; answer: string }>;
}

export interface SynadexPackBundle {
  format: 'synadex-pack';
  schemaVersion: 1;
  packId: string;
  packType?: SynadexPackType;
  title: string;
  author: string;
  description: string;
  permissionScope: PackPermissionScope[];
  createdAt: string;
  payloadSha256: string;
  signed: boolean;
  signatureHmac?: string;
  payload: SynadexPackPayload;
}

function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Text(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(digest);
}

async function hmacSha256(text: string, passphrase: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return bytesToHex(sig);
}

export async function createSignedPack(opts: {
  title: string;
  author: string;
  description?: string;
  packType?: SynadexPackType;
  permissionScope: PackPermissionScope[];
  payload: SynadexPackPayload;
  passphrase?: string;
}): Promise<SynadexPackBundle> {
  const canonical = JSON.stringify(opts.payload);
  const payloadSha256 = await sha256Text(canonical);
  const pass = opts.passphrase?.trim() ?? '';
  const signatureHmac = pass ? await hmacSha256(`${payloadSha256}:${opts.title}`, pass) : undefined;
  return {
    format: 'synadex-pack',
    schemaVersion: 1,
    packId: `pack-${Date.now().toString(36)}`,
    packType: opts.packType ?? 'workspace-package',
    title: opts.title.trim() || 'Untitled Study Pack',
    author: opts.author.trim() || 'Anonymous',
    description: opts.description?.trim() ?? '',
    permissionScope: opts.permissionScope.filter((s) => (PACK_ALLOWED_SCOPES as readonly string[]).includes(s)),
    createdAt: new Date().toISOString(),
    payloadSha256,
    signed: Boolean(signatureHmac),
    ...(signatureHmac ? { signatureHmac } : {}),
    payload: opts.payload
  };
}

export async function verifyAndParsePack(
  rawJson: string,
  passphrase?: string
): Promise<{ valid: boolean; error?: string; bundle?: SynadexPackBundle; signatureVerified?: boolean }> {
  let obj: unknown;
  try {
    obj = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.' };
  }
  const b = obj as Partial<SynadexPackBundle>;
  if (!b || b.format !== 'synadex-pack' || b.schemaVersion !== 1 || !b.payload || !b.payloadSha256) {
    return { valid: false, error: 'Not a valid .synadex-pack v1 manifest.' };
  }
  if (!Array.isArray(b.permissionScope) || b.permissionScope.some((s) => !(PACK_ALLOWED_SCOPES as readonly string[]).includes(s))) {
    return { valid: false, error: 'Rejected: unknown or excessive permission scope.' };
  }
  const expectedHash = await sha256Text(JSON.stringify(b.payload));
  if (expectedHash !== b.payloadSha256) {
    return { valid: false, error: 'Integrity failure: payload SHA-256 checksum mismatch (tampered).' };
  }
  let signatureVerified = false;
  if (b.signed && b.signatureHmac) {
    const pass = passphrase?.trim() ?? '';
    if (!pass) {
      return { valid: false, error: 'Pack is HMAC-signed — enter the sender passphrase to verify.' };
    }
    const check = await hmacSha256(`${b.payloadSha256}:${b.title ?? ''}`, pass);
    if (check !== b.signatureHmac) {
      return { valid: false, error: 'Signature verification failed — wrong passphrase or altered header.' };
    }
    signatureVerified = true;
  }
  return { valid: true, bundle: b as SynadexPackBundle, signatureVerified };
}

/* ============================================================================
 * Controlled Plugin & Extension Manifest Validator (REQ-260 — §36)
 * ============================================================================ */

export const PLUGIN_TYPES = [
  'exam-pack',
  'subject-pack',
  'question-format',
  'analytics-widget',
  'ai-provider',
  'storage-provider',
  'document-importer',
  'simulation',
  'integration'
] as const;
export type PluginType = (typeof PLUGIN_TYPES)[number];

export const PLUGIN_ALLOWED_PERMISSIONS = [
  'read:notes',
  'read:flashcards',
  'read:tasks',
  'read:questions',
  'register:pack',
  'register:widget'
] as const;

export interface PluginManifestRecord {
  id: string;
  name: string;
  type: PluginType;
  version: string;
  attribution: string;
  compatibility: string;
  permissions: string[];
  resourceLimits: { maxMemoryMb: number; maxCpuMs: number; network: boolean };
  signed: boolean;
  enabled: boolean;
}

export function validatePluginManifest(rawJson: string): { ok: boolean; msg: string; manifest?: PluginManifestRecord } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, msg: 'Invalid JSON manifest.' };
  }
  const m = parsed as Partial<PluginManifestRecord>;
  if (!m || typeof m.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,48}$/.test(m.id)) {
    return { ok: false, msg: 'Rejected: invalid or missing plugin id (lowercase kebab-case, 3–49 chars).' };
  }
  if (!m.signed) {
    return { ok: false, msg: 'Rejected: unsigned plugin manifest.' };
  }
  if (!m.version || !/^\d+\.\d+\.\d+/.test(m.version)) {
    return { ok: false, msg: 'Rejected: version must follow semver (e.g. 1.0.0).' };
  }
  if (!m.type || !(PLUGIN_TYPES as readonly string[]).includes(m.type)) {
    return { ok: false, msg: `Rejected: unknown plugin type. Allowed: ${PLUGIN_TYPES.join(', ')}.` };
  }
  if (!m.attribution || !m.attribution.trim()) {
    return { ok: false, msg: 'Rejected: missing author/license attribution.' };
  }
  if (!m.compatibility || !m.compatibility.trim()) {
    return { ok: false, msg: 'Rejected: missing Synadex compatibility range.' };
  }
  if (!Array.isArray(m.permissions) || m.permissions.some((p) => !(PLUGIN_ALLOWED_PERMISSIONS as readonly string[]).includes(p))) {
    return { ok: false, msg: 'Rejected: excessive or unrecognized permission scope.' };
  }
  const limits = m.resourceLimits;
  if (!limits || typeof limits.maxMemoryMb !== 'number' || typeof limits.maxCpuMs !== 'number') {
    return { ok: false, msg: 'Rejected: missing resourceLimits ({ maxMemoryMb, maxCpuMs, network }).' };
  }
  if (limits.network === true) {
    return { ok: false, msg: 'Rejected: unrestricted network access not permitted for plugins.' };
  }
  if (limits.maxMemoryMb <= 0 || limits.maxMemoryMb > 64 || limits.maxCpuMs <= 0 || limits.maxCpuMs > 2000) {
    return { ok: false, msg: 'Rejected: resourceLimits exceed sandbox caps (max 64 MB RAM, 2000 ms CPU).' };
  }
  return {
    ok: true,
    msg: `Manifest valid: ${m.name?.trim() || m.id} v${m.version} (${m.type})`,
    manifest: {
      id: m.id,
      name: m.name?.trim() || m.id,
      type: m.type,
      version: m.version,
      attribution: m.attribution.trim(),
      compatibility: m.compatibility.trim(),
      permissions: m.permissions,
      resourceLimits: { maxMemoryMb: limits.maxMemoryMb, maxCpuMs: limits.maxCpuMs, network: false },
      signed: true,
      enabled: true
    }
  };
}
