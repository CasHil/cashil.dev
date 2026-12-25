import { z } from 'zod';
import { audience, AUDIENCES, type Audience } from './audience.ts';
import type { Card } from './card.ts';
import { hasSomethingToCompare } from './compare.ts';
import { filesOf, namesOf, type Api, type Target } from './feed.ts';
import { lastRead, type Undone } from './learn.ts';
import type { Numbers, Week } from './numbers.ts';
import type { Store } from './kv.ts';

const KEY = 'metrics';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const PAGE = 100;
const MAX_PAGES = 10;
const AT_ONCE = 10;

const time = z.string().transform((text) => Date.parse(text));
const search = z.object({ items: z.array(z.object({ number: z.number(), repository_url: z.string() })) });
const pull = z.object({ title: z.string(), body: z.string().nullish(), created_at: time, merged_at: time, merge_commit_sha: z.string().nullish(), head: z.object({ sha: z.string() }) });
const runs = z.object({ workflow_runs: z.array(z.object({ status: z.string(), updated_at: time })) });
const commits = z.array(z.object({ sha: z.string(), commit: z.object({ message: z.string() }) }));

const record = z.object({
  repo: z.string(),
  number: z.number(),
  audience: z.enum(AUDIENCES),
  created: z.number(),
  ready: z.number(),
  merged: z.number(),
  shas: z.array(z.string()),
  reverts: z.array(z.string()),
});
export type Merged = z.infer<typeof record>;

const saved = z.object({ at: z.number(), merged: z.array(record), open: z.record(z.string(), z.enum(AUDIENCES)) });
type Saved = z.infer<typeof saved>;

const keyOf = ({ repo, number }: Target): string => `${repo}#${number}`;

async function load(store: Pick<Store, 'get'>): Promise<Saved | null> {
  const text = await store.get(KEY);
  return text ? (saved.safeParse(JSON.parse(text)).data ?? null) : null;
}

export function readyAt(created: number, merged: number, finished: number[]): number {
  return Math.max(created, ...finished.filter((at) => at <= merged));
}

export function revertsIn(repo: string, texts: string[]): string[] {
  const text = texts.join('\n');
  const pulls = [...text.matchAll(/^Reverts (?:([\w.-]+\/[\w.-]+))?#(\d+)/gm)].map((m) => `${m[1] ?? repo}#${m[2]}`);
  const shas = [...text.matchAll(/^This reverts commit ([0-9a-f]{7,40})/gm)].map((m) => m[1] ?? '');
  return [...pulls, ...shas];
}

async function mergedSince(api: Api, since: number): Promise<Target[] | null> {
  const q = encodeURIComponent(`is:pr is:merged user:CasHil merged:>=${new Date(since).toISOString().slice(0, 19)}Z`);
  const found: Target[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const listed = search.safeParse((await api('', `/search/issues?q=${q}&sort=created&per_page=${PAGE}&page=${page}`)).data).data;
    if (!listed) return null;
    found.push(...listed.items.map((item) => ({ repo: item.repository_url.split('/repos/')[1] ?? '', number: item.number })));
    if (listed.items.length < PAGE) break;
  }
  return found;
}

async function measure(api: Api, target: Target, seen: Audience | undefined): Promise<Merged | null> {
  const { repo, number } = target;
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr) return null;
  const [ran, listed, changed] = await Promise.all([
    api(repo, `/actions/runs?head_sha=${pr.head.sha}&per_page=100`),
    api(repo, `/pulls/${number}/commits?per_page=100`),
    filesOf(api, repo, number),
  ]);
  const finished = runs.safeParse(ran.data).data;
  const history = commits.safeParse(listed.data).data;
  if (!finished || !history || !changed) return null;
  return {
    repo,
    number,
    audience: seen ?? audience({ repo, files: namesOf(changed), shown: hasSomethingToCompare({ repo, changed, total: changed.length, proof: null }), unseen: false, owned: null }),
    created: pr.created_at,
    ready: readyAt(pr.created_at, pr.merged_at, finished.workflow_runs.filter((r) => r.status === 'completed').map((r) => r.updated_at)),
    merged: pr.merged_at,
    shas: [...history.map((c) => c.sha), ...(pr.merge_commit_sha ? [pr.merge_commit_sha] : [])],
    reverts: revertsIn(repo, [pr.body ?? '', ...history.map((c) => c.commit.message)]),
  };
}

async function measureAll(api: Api, targets: Target[], open: Saved['open']): Promise<Merged[]> {
  const done: (Merged | null)[] = [];
  for (let i = 0; i < targets.length; i += AT_ONCE) {
    done.push(...(await Promise.all(targets.slice(i, i + AT_ONCE).map((t) => measure(api, t, open[keyOf(t)]).catch(() => null)))));
  }
  return done.filter((m) => m !== null);
}

export async function track(api: Api, store: Pick<Store, 'get' | 'put'>, cards: Card[], now = Date.now()): Promise<string> {
  const old = (await load(store)) ?? { at: now, merged: [], open: {} };
  const listed = await mergedSince(api, now - 2 * WEEK);
  if (!listed) return 'Numbers not updated: GitHub refused the search.';
  const known = new Set(old.merged.map(keyOf));
  const missing = listed.filter((t) => !known.has(keyOf(t)));
  const fresh = await measureAll(api, missing, old.open);
  const merged = [...old.merged, ...fresh].filter((m) => m.merged >= now - 2 * WEEK);
  const seen = Object.fromEntries(cards.map((c) => [keyOf(c), c.audience] as const));
  const waiting = Object.fromEntries(Object.entries(old.open).filter(([key]) => !merged.some((m) => keyOf(m) === key)));
  const next = { at: old.at, merged, open: { ...waiting, ...seen } } satisfies Saved;
  if (now - old.at >= HOUR || JSON.stringify(next) !== JSON.stringify(old)) await store.put(KEY, JSON.stringify({ ...next, at: now }));
  return `Numbers updated: ${fresh.length} of ${missing.length} newly merged PRs measured.`;
}

function percentile(values: number[], share: number): number | null {
  return values.toSorted((a, b) => a - b)[Math.max(0, Math.ceil(values.length * share) - 1)] ?? null;
}

const total = (values: number[]): number => values.reduce((sum, value) => sum + value, 0);
const waitOf = (m: Merged): number => m.ready < m.merged ? m.merged - m.ready : 0;

function undone(all: Merged[], target: Merged): boolean {
  return all.some((m) => m !== target && m.reverts.some((ref) => ref === keyOf(target) || (m.repo === target.repo && target.shas.some((sha) => sha.startsWith(ref)))));
}

export async function undoneLately(store: Pick<Store, 'get'>, now: number): Promise<Undone[]> {
  const all = (await load(store))?.merged ?? [];
  const lately = all.filter((m) => m.merged >= now - DAY);
  const found: Undone[] = [];
  for (const m of all.filter((one) => undone(lately, one))) {
    const [head = '', sha = ''] = m.shas.slice(-2);
    if (await store.get(lastRead({ ...m, sha: head })) === 'true') found.push({ repo: m.repo, number: m.number, sha });
  }
  return found;
}

function weekOf(all: Merged[], from: number, to: number): Week {
  const merged = all.filter((m) => m.merged >= from && m.merged < to);
  const needed = merged.filter((m) => m.audience === 'casper');
  const waits = needed.map(waitOf);
  const open = total(needed.map((m) => m.merged - m.created));
  return {
    needed: needed.length,
    merged: merged.length,
    reverted: merged.filter((m) => undone(all, m)).length,
    typical: percentile(waits, 0.5),
    slowest: percentile(waits, 0.9),
    unattended: percentile(merged.filter((m) => m.audience === 'auto').map(waitOf), 0.5),
    share: open > 0 ? total(waits) / open : null,
  };
}

export function numbersOf(all: Merged[], at: number): Numbers {
  return { at, now: weekOf(all, at - WEEK, at + 1), before: weekOf(all, at - 2 * WEEK, at - WEEK) };
}

export async function readNumbers(store: Pick<Store, 'get'>): Promise<Numbers | null> {
  const found = await load(store);
  return found ? numbersOf(found.merged, found.at) : null;
}
