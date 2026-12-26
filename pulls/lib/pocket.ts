import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import type { Store } from './kv.ts';

const KEY = 'pocket';
const BETWEEN_SAVES = 1_500;
const KEPT_FOR = 60 * 24 * 60 * 60_000;

const notes = z.record(z.string(), z.object({ text: z.string(), at: z.number() }));

export interface Pocket extends Store {
  save: () => Promise<void>;
}

export interface Clock {
  time: () => number;
  wait: (ms: number) => Promise<unknown>;
}

const REAL: Clock = { time: Date.now, wait: async (ms) => sleep(ms) };

export async function pocketIn(store: Store, now: number, { time, wait }: Clock = REAL): Promise<Pocket> {
  const kept = new Map(Object.entries(notes.parse(JSON.parse((await store.get(KEY)) ?? '{}'))));
  let changed = false;
  let savedAt = -Infinity;
  const live = (key: string): string | null => {
    const note = kept.get(key);
    return note && now - note.at < KEPT_FOR ? note.text : null;
  };
  return {
    get: async (key) => (kept.has(key) ? live(key) : store.get(key)),
    put: async (key, text) => {
      if (live(key) === text) return;
      kept.set(key, { text, at: now });
      changed = true;
    },
    save: async () => {
      if (!changed) return;
      const early = savedAt + BETWEEN_SAVES - time();
      if (early > 0) await wait(early);
      await store.put(KEY, JSON.stringify(Object.fromEntries(kept))).finally(() => { savedAt = time(); });
      changed = false;
    },
  };
}

export const latestFrom = (store: Store): Pick<Store, 'get'> => ({ get: async (key) => (await pocketIn(store, 0)).get(key) });
