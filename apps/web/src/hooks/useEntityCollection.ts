import { useCallback, useEffect, useState } from 'react';
import { generateId } from '@synadex/shared';
import { useAppStore } from '../store';

export interface StoredEntity<T> {
  id: string;
  workspaceId: string;
  data: T;
  updatedAt: number;
}

/**
 * Reactive local-first persistence hook backed by the SINGLE active DatabaseAdapter
 * (SQLite WASM OPFS worker or Dexie IndexedDB fallback). Zero dual-write, zero fake memory mocks.
 */
export function useEntityCollection<T>(collection: string, workspaceScoped = false) {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const [items, setItems] = useState<Array<StoredEntity<T>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const scope = workspaceScoped ? activeWorkspaceId : undefined;

  const refresh = useCallback(async () => {
    if (!adapter) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await adapter.listEntities(collection, scope);
      const parsed: Array<StoredEntity<T>> = [];
      for (const r of rows) {
        try {
          parsed.push({
            id: r.id,
            workspaceId: r.workspace_id,
            data: JSON.parse(r.data_json) as T,
            updatedAt: r.updated_at
          });
        } catch {
          // Skip corrupt JSON record cleanly without crashing view.
        }
      }
      setItems(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [adapter, collection, scope]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const upsert = useCallback(
    async (data: T, existingId?: string, wsId?: string): Promise<string> => {
      if (!adapter) throw new Error('Storage is not ready.');
      const id = existingId ?? generateId();
      await adapter.upsertEntity(collection, id, JSON.stringify(data), wsId ?? activeWorkspaceId);
      await useAppStore.getState().refreshStorageEstimate();
      await refresh();
      return id;
    },
    [adapter, collection, activeWorkspaceId, refresh]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!adapter) return;
      await adapter.deleteEntity(collection, id);
      await useAppStore.getState().refreshStorageEstimate();
      await refresh();
    },
    [adapter, collection, refresh]
  );

  return { items, loading, error, refresh, upsert, remove };
}

/**
 * Write-only persistence hook for views that insert/update records without displaying them.
 * Avoids loading/parsing 10k+ rows into React state or subscribing to unrelated updates.
 */
export function useEntityWriter<T>(collection: string) {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);

  const upsert = useCallback(
    async (data: T, existingId?: string, wsId?: string): Promise<string> => {
      if (!adapter) throw new Error('Storage is not ready.');
      const id = existingId ?? generateId();
      await adapter.upsertEntity(collection, id, JSON.stringify(data), wsId ?? activeWorkspaceId);
      await useAppStore.getState().refreshStorageEstimate();
      return id;
    },
    [adapter, collection, activeWorkspaceId]
  );

  return { upsert };
}
