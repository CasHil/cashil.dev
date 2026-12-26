import { z } from 'zod';
import type { Store } from './kv.ts';

const KEY = 'pocket';
const BETWEEN_WRITES = 1_100;
const KEPT_FOR = 60 * 24 * 60 * 60_000;

const notes = z.record(z.string(), z.object({ text: z.string(), at: z.number() }));

export interface Pocket extends Store {
  save: () => Promise<void>;
}

export interface Pace {
  clock: () => number;
  sleep: (ms: number) => Promise<unknown>;
}

const realPace: Pace = { clock: Date.now, sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) };

export async function pocketIn(store: Store, now: number, pace: Pace = realPace): Promise<Pocket> {
  const kept = new Map(Object.entries(notes.parse(JSON.parse((await store.get(KEY)) ?? '{}'))));
  let changed = false;
  let wroteAt: number | null = null;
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
      if (wroteAt !== null) await pace.sleep(Math.max(0, wroteAt + BETWEEN_WRITES - pace.clock()));
      wroteAt = pace.clock();
      await store.put(KEY, JSON.stringify(Object.fromEntries(kept)));
      changed = false;
    },
  };
}

export const latestFrom = (store: Store): Pick<Store, 'get'> => ({ get: async (key) => (await pocketIn(store, 0)).get(key) });
