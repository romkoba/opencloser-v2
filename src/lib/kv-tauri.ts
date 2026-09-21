/**
 * src/lib/kv-tauri.ts
 *
 * Thin `KvBackend` implementation for `token-budget.ts` and any future
 * hardening client that needs a keyed durable store. Backs on to two
 * Tauri commands:
 *
 *   kv_get(key: string) -> Option<Value>
 *   kv_set(key: string, value: Value) -> ()
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P0 #2 supporting.
 * Wire target: `src/lib/kv-tauri.ts`.
 */

import type { KvBackend } from "./token-budget";

export interface TauriInvoke {
  <T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

export function makeTauriKv(invoke: TauriInvoke): KvBackend {
  return {
    async get<T>(key: string): Promise<T | null> {
      const raw = await invoke<string | null>("kv_get", { key });
      if (raw == null || raw === "") return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async set<T>(key: string, value: T): Promise<void> {
      const raw = JSON.stringify(value);
      await invoke<void>("kv_set", { key, value: raw });
    },
  };
}

/**
 * In-memory KV — for unit tests and offline fallback.
 */
export function makeMemoryKv(): KvBackend & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    async get<T>(k: string): Promise<T | null> {
      const raw = store.get(k);
      if (raw == null) return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async set<T>(k: string, v: T): Promise<void> {
      store.set(k, JSON.stringify(v));
    },
  };
}
