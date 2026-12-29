import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve(process.cwd(), 'apps/web/dist/assets');
if (!fs.existsSync(DIST_ASSETS)) {
  console.error('Missing apps/web/dist/assets. Run npm run build first.');
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS).sort();
const chunks = files.map((file) => {
  const buf = fs.readFileSync(path.join(DIST_ASSETS, file));
  return {
    file,
    rawBytes: buf.length,
    gzipBytes: zlib.gzipSync(buf).length
  };
});

const report = {
  phase: 'Phase 1',
  measuredAt: new Date().toISOString(),
  nodeVersion: process.version,
  totalRawBytes: chunks.reduce((a, c) => a + c.rawBytes, 0),
  totalGzipBytes: chunks.reduce((a, c) => a + c.gzipBytes, 0),
  chunks
};

const outPath = path.resolve(process.cwd(), 'docs/bench-phase1.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log(`Wrote ${outPath}`);
console.log(`Total built assets: ${(report.totalRawBytes / 1024).toFixed(1)} KB raw / ${(report.totalGzipBytes / 1024).toFixed(1)} KB gzip`);
