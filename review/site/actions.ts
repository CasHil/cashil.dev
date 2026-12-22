import { z } from 'zod/mini';
import { card, type Card } from '../../pulls/lib/card.ts';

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

export function tapAt(opened: { click: () => void } | null, x: number, step: (x: number) => void): void {
  if (opened) setTimeout(() => opened.click());
  else step(x);
}

export type Side = 'before' | 'after';

export interface Pair {
  before: string;
  after: string;
}

interface ZoomView {
  show: (pair: Pair, side: Side) => void;
  buzz: () => void;
}

export function zoomControl(view: ZoomView): { open: (pair: Pair, side: Side) => void; choose: (side: Side) => void; flip: () => void } {
  let now: { pair: Pair; side: Side } | null = null;
  const show = (pair: Pair, side: Side): void => {
    now = { pair, side };
    view.show(pair, side);
  };
  const choose = (side: Side): void => {
    if (!now || now.side === side) return;
    show(now.pair, side);
    view.buzz();
  };
  return { open: show, choose, flip: () => choose(now?.side === 'before' ? 'after' : 'before') };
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
function stackOf(start: Card, byHead: Map<string, Card>): Card[] {
  const chain = [start];
  for (let below = byHead.get(`${start.repo}:${start.base}`); below && !chain.includes(below); below = byHead.get(`${below.repo}:${below.base}`)) chain.unshift(below);
  return chain;
}

export function inStackOrder(cards: Card[]): Card[] {
  const byHead = new Map(cards.filter((c) => c.head).map((c) => [`${c.repo}:${c.head}`, c]));
  const root = new Map(cards.map((c) => [c, stackOf(c, byHead)[0] ?? c]));
  const groups = Map.groupBy(cards, (c) => root.get(c) ?? c);
  const placed = new Set<Card[]>();
  return cards.flatMap((c) => {
    const group = groups.get(root.get(c) ?? c) ?? [c];
    if (placed.has(group)) return [];
    placed.add(group);
    const ordered = group.toSorted((a, b) => stackOf(a, byHead).length - stackOf(b, byHead).length);
    return group.length > 1 ? ordered.map((member, i) => ({ ...member, stack: { at: i + 1, of: group.length } })) : ordered;
  });
}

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
  return { status: list.status, cards: inStackOrder(found.filter((c) => c.state !== 'draft' && c.audience !== 'auto' && !(c.approved && c.state !== 'failing') && !c.fixing).toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state))), missing: loaded.length - found.length };
}

export function snapTarget(scrollTop: number, tops: number[]): number | null {
  const nearest = tops.reduce<number | null>((best, top) => (best === null || Math.abs(top - scrollTop) < Math.abs(best - scrollTop) ? top : best), null);
  return nearest === null || Math.abs(nearest - scrollTop) <= 1 ? null : nearest;
}
