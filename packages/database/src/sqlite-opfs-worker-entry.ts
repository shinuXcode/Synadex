// Dedicated Web Worker for SQLite WASM OPFS (`opfs-sahpool` VFS).
// FileSystemSyncAccessHandle requires a Worker context in Chromium; opfs-sahpool
// does NOT require COOP/COEP cross-origin isolation headers.
import { MIGRATIONS } from './schema';

export type SqliteWorkerRequest =
  | { id: number; op: 'init'; dbFileName: string; deviceIdCandidate: string; latestVersion: number }
  | { id: number; op: 'exec'; sql: string; bind?: unknown[] }
  | { id: number; op: 'queryAll'; sql: string; bind?: unknown[] }
  | { id: number; op: 'execBatch'; statements: Array<{ sql: string; bind?: unknown[] }>; transactional?: boolean }
  | { id: number; op: 'close' };

export type SqliteWorkerResponse =
  | { id: number; ok: true; result: unknown }
  | { id: number; ok: false; error: string };

interface RawDb {
  exec(
    sql: string,
    opts?: { bind?: unknown[]; rowMode?: 'object'; callback?: (row: Record<string, unknown>) => void }
  ): void;
  close(): void;
}

let db: RawDb | null = null;

function queryAll(target: RawDb, sql: string, bind?: unknown[]): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = [];
  target.exec(sql, {
    bind,
    rowMode: 'object',
    callback: (row) => rows.push(row)
  });
  return rows;
}

function runMigrations(target: RawDb): void {
  target.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL);'
  );
  const applied = new Set(queryAll(target, 'SELECT version FROM schema_migrations').map((r) => Number(r.version)));
  for (const mig of MIGRATIONS) {
    if (applied.has(mig.version)) continue;
    target.exec('BEGIN TRANSACTION;');
    try {
      target.exec(mig.sql);
      target.exec('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);', {
        bind: [mig.version, mig.name, Date.now()]
      });
      target.exec('COMMIT;');
    } catch (err) {
      target.exec('ROLLBACK;');
      throw err;
    }
  }
}

self.addEventListener('message', async (event: MessageEvent<SqliteWorkerRequest>) => {
  const msg = event.data;
  const reply = (res: SqliteWorkerResponse) => {
    (self as unknown as { postMessage(message: unknown): void }).postMessage(res);
  };

  try {
    if (msg.op === 'init') {
      const mod = await import('@sqlite.org/sqlite-wasm');
      const sqlite3 = await mod.default();
      if (typeof sqlite3.installOpfsSAHPoolVfs !== 'function') {
        throw new Error('SQLite opfs-sahpool VFS is unavailable in this browser worker.');
      }
      const poolUtil = await sqlite3.installOpfsSAHPoolVfs({ name: 'synadex-sahpool-v1' });
      const opened = new poolUtil.OpfsSAHPoolDb(msg.dbFileName) as unknown as RawDb;
      runMigrations(opened);
      const row = queryAll(opened, 'SELECT value FROM storage_meta WHERE key = ?', ['device_id'])[0];
      let deviceId = row ? String(row.value) : '';
      if (!deviceId) {
        deviceId = msg.deviceIdCandidate;
        opened.exec('INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)', {
          bind: ['device_id', deviceId, Date.now()]
        });
      }
      opened.exec('INSERT OR REPLACE INTO storage_meta (key, value, updated_at) VALUES (?, ?, ?)', {
        bind: ['schema_version', String(msg.latestVersion), Date.now()]
      });
      db = opened;
      reply({ id: msg.id, ok: true, result: { deviceId } });
      return;
    }

    if (!db) {
      throw new Error('SQLite worker database is not initialized.');
    }

    if (msg.op === 'exec') {
      if (msg.bind && msg.bind.length > 0) db.exec(msg.sql, { bind: msg.bind });
      else db.exec(msg.sql);
      reply({ id: msg.id, ok: true, result: null });
      return;
    }

    if (msg.op === 'queryAll') {
      const rows = queryAll(db, msg.sql, msg.bind);
      reply({ id: msg.id, ok: true, result: rows });
      return;
    }

    if (msg.op === 'execBatch') {
      if (msg.transactional !== false) db.exec('BEGIN TRANSACTION;');
      try {
        for (const stmt of msg.statements) {
          if (stmt.bind && stmt.bind.length > 0) db.exec(stmt.sql, { bind: stmt.bind });
          else db.exec(stmt.sql);
        }
        if (msg.transactional !== false) db.exec('COMMIT;');
      } catch (err) {
        if (msg.transactional !== false) db.exec('ROLLBACK;');
        throw err;
      }
      reply({ id: msg.id, ok: true, result: null });
      return;
    }

    if (msg.op === 'close') {
      db.close();
      db = null;
      reply({ id: msg.id, ok: true, result: null });
      return;
    }
  } catch (err) {
    reply({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    });
  }
});
