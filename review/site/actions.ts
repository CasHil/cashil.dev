import { z } from 'zod/mini';
import { card, type Card } from '../lib/card.ts';

export interface PrRef {
  repo: string;
  number: number;
}

export interface Outcome {
  ok: boolean;
  message: string;
  stale?: boolean | undefined;
}

interface Sending<Body> {
  pr: PrRef;
  body: Body;
  bringBack: () => void;
}

interface Channel<Body> {
  post: (pr: PrRef, body: Body) => Promise<Outcome>;
  say: (result: Outcome) => void;
  pending: Set<string>;
  reload?: () => void;
}

export const keyOf = (pr: PrRef): string => `${pr.repo}#${pr.number}`;

export async function inBackground<Body>({ pr, body, bringBack }: Sending<Body>, { post, say, pending, reload = () => {} }: Channel<Body>): Promise<Outcome> {
  pending.add(keyOf(pr));
  const result = await post(pr, body).catch((): Outcome => ({ ok: false, message: 'No connection. Try again.' }));
  pending.delete(keyOf(pr));
  say(result);
  if (!result.ok) bringBack();
  if (result.stale) reload();
  return result;
}

export function sendAway(setAside: () => () => void, run: (bringBack: () => void) => Promise<unknown>): () => void {
  const bringBack = setAside();
  void run(bringBack);
  return bringBack;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface Loaded {
  status: number;
  cards: Card[] | null;
  missing: number;
}

export function atMost<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise.catch(() => null), new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

const RANK = ['ready', 'waiting', 'failing'];
const LIST_TIMEOUT_MS = 15000;
const CARD_TIMEOUT_MS = 20000;
const targets = z.array(z.object({ repo: z.string(), number: z.number() }));

async function cardOf(fetcher: Fetch, { repo, number }: PrRef): Promise<Card | null> {
  const response = await fetcher(`/api/prs/${number}?repo=${encodeURIComponent(repo)}`, { signal: AbortSignal.timeout(CARD_TIMEOUT_MS) }).catch(() => null);
  if (!response?.ok) return null;
  return card.safeParse(await response.json().catch(() => null)).data ?? null;
}

export async function loadCards(fetcher: Fetch, onProgress: (done: number, total: number) => void = () => {}): Promise<Loaded> {
  const list = await fetcher('/api/prs', { signal: AbortSignal.timeout(LIST_TIMEOUT_MS) }).catch(() => null);
  const open = list?.ok ? targets.safeParse(await list.json().catch(() => null)).data : undefined;
  if (!list || !open) return { status: list?.ok ? 502 : (list?.status ?? 0), cards: null, missing: 0 };
  let done = 0;
  onProgress(done, open.length);
  const loaded = await Promise.all(open.map(async (target) => {
    const one = await cardOf(fetcher, target);
    done += 1;
    onProgress(done, open.length);
    return one;
  }));
  const found = loaded.filter((c): c is Card => c !== null);
  return { status: list.status, cards: found.filter((c) => c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state)), missing: loaded.length - found.length };
}
