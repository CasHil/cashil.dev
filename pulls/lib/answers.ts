import { z } from 'zod';
import type { Fetcher, Store } from './kv.ts';

const KEY = 'github-answers';
const LONGEST = 200_000;
const MOST = 15_000_000;
const DECIDES_LATER = /\/pulls\/\d+$/;

const known = z.record(z.string(), z.object({ etag: z.string(), body: z.string() }));
type Known = z.infer<typeof known>;

export interface Answers {
  fetcher: Fetcher;
  save: () => Promise<void>;
}

function parsed(saved: string | null): Known {
  try {
    return known.parse(JSON.parse(saved ?? '{}'));
  } catch {
    return {};
  }
}

const mayKeep = (url: string, { method = 'GET' }: RequestInit): boolean => method === 'GET' && !DECIDES_LATER.test(url);

export async function rememberedAnswers(store: Store, fetcher: Fetcher = fetch): Promise<Answers> {
  const before = parsed(await store.get(KEY).catch(() => null));
  const used: Known = {};
  let size = 0;
  const keep = (url: string, answer: Known[string]): void => {
    if (url in used || answer.body.length > LONGEST || size + answer.body.length > MOST) return;
    size += answer.body.length;
    used[url] = answer;
  };
  return {
    fetcher: async (url, init = {}) => {
      if (!mayKeep(url, init)) return fetcher(url, init);
      const old = used[url] ?? before[url];
      const headers = new Headers(init.headers);
      if (old) headers.set('if-none-match', old.etag);
      const response = await fetcher(url, { ...init, headers });
      if (old && response.status === 304) {
        keep(url, old);
        return new Response(old.body, { headers: response.headers });
      }
      const etag = response.headers.get('etag');
      if (response.status !== 200 || !etag) return response;
      const body = await response.text();
      delete used[url];
      keep(url, { etag, body });
      return new Response(body, { headers: response.headers });
    },
    save: async () => { await store.put(KEY, JSON.stringify(used)).catch((error: unknown) => { console.log(`Answers not saved: ${String(error)}`); }); },
  };
}
