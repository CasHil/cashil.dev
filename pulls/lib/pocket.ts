import { z } from 'zod';
import type { Store } from './kv.ts';

const KEY = 'pocket';
const KEPT_FOR = 60 * 24 * 60 * 60_000;

const notes = z.record(z.string(), z.object({ text: z.string(), at: z.number() }));

export interface Pocket extends Store {
  save: () => Promise<void>;
}

export async function pocketIn(store: Store, now: number): Promise<Pocket> {
  const kept = new Map(Object.entries(notes.parse(JSON.parse((await store.get(KEY)) ?? '{}'))));
  let changed = false;
  return {
    get: async (key) => kept.get(key)?.text ?? store.get(key),
    put: async (key, text) => {
      if (kept.get(key)?.text === text) return;
      kept.set(key, { text, at: now });
      changed = true;
    },
    save: async () => {
      if (!changed) return;
      await store.put(KEY, JSON.stringify(Object.fromEntries([...kept].filter(([, { at }]) => now - at < KEPT_FOR))));
      changed = false;
    },
  };
}

export const latestFrom = (store: Store): Pick<Store, 'get'> => ({ get: async (key) => (await pocketIn(store, 0)).get(key) });
