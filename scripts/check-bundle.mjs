import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve(process.cwd(), 'apps/web/dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');
const BUDGET_BYTES = 200 * 1024; // 200 KB gzip core shell budget

if (!fs.existsSync(INDEX_HTML)) {
  console.error('Missing apps/web/dist/index.html. Run npm run build first.');
  process.exit(1);
}

const html = fs.readFileSync(INDEX_HTML, 'utf8');
const scriptMatches = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
const preloadMatches = [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
const cssMatches = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);

const initialFiles = [...new Set([...scriptMatches, ...preloadMatches, ...cssMatches])].filter(
  (href) => !href.includes('sqlite-wasm') && !href.includes('dexie')
);

let totalRaw = 0;
let totalGzip = 0;

console.log('Core shell initial assets (lazy DB chunks excluded):');
for (const href of initialFiles) {
  const filePath = path.join(DIST_DIR, href.replace(/^\//, ''));
  if (!fs.existsSync(filePath)) continue;
  const buf = fs.readFileSync(filePath);
  const gz = zlib.gzipSync(buf).length;
  totalRaw += buf.length;
  totalGzip += gz;
  console.log(`  - ${href}: ${(buf.length / 1024).toFixed(1)} KB raw / ${(gz / 1024).toFixed(1)} KB gzip`);
}

console.log(`Total core shell: ${(totalRaw / 1024).toFixed(1)} KB raw / ${(totalGzip / 1024).toFixed(1)} KB gzip (budget: ${(BUDGET_BYTES / 1024).toFixed(0)} KB gzip)`);

if (totalGzip > BUDGET_BYTES) {
  console.error(`FAIL: Core shell exceeded budget by ${((totalGzip - BUDGET_BYTES) / 1024).toFixed(1)} KB gzip.`);
  process.exit(1);
}
console.log('PASS: Core shell within 200 KB gzip budget.');
