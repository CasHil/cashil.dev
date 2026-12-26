import { z } from 'zod';
import { whyStopped } from './alive.ts';
import type { Card } from './card.ts';
import { merge, passedHere, type Api } from './feed.ts';
import type { Fetcher, Store } from './kv.ts';
import { lastRead, stillToLearn } from './learn.ts';
import { REPOS } from './repos.ts';
import { fromTheGround, restingOn, startOf } from './stacks.ts';
import { busy, watch, type Watched } from './undo.ts';

export interface Jobs {
  api: Api;
  agent: Api;
  store: Store;
  fetcher: Fetcher;
  now: number;
  widely: boolean;
  stillReading?: boolean;
  nearlyReady?: boolean;
  open?: Card[];
  undone?: Watched[];
}

const verdict = z.object({ repo: z.string(), number: z.number(), sha: z.string(), description: z.string(), pass: z.boolean(), start: z.string().optional() });
type Verdict = z.infer<typeof verdict>;
export type Asked = Omit<Verdict, 'pass' | 'start'>;

const AT_ONCE = 5;
export const MAX_STOPS = 3;

const keyOf = ({ repo, number, sha, description }: Asked): string => `judged:${repo}#${number}@${sha}:${description}`;

const rereadKey = ({ repo, number }: Pick<Asked, 'repo' | 'number'>): string => `reread:${repo}#${number}`;

export const restedOn = (undone: Watched[], { repo, number }: Pick<Asked, 'repo' | 'number'>): boolean =>
  undone.some((w) => w.repo === repo && w.above?.includes(number));

export async function readAgainOnceUndone(store: Store, undone: Watched[], cards: Card[]): Promise<Card[]> {
  for (const { repo, above = [] } of undone) for (const number of above) await store.put(rereadKey({ repo, number }), 'true');
  return cards.filter((c) => !restedOn(undone, c));
}

const stopsKey = ({ repo, number }: Pick<Asked, 'repo' | 'number'>): string => `stops:${repo}#${number}`;
const stops = async (store: Store, target: Pick<Asked, 'repo' | 'number'>): Promise<number> => Number((await store.get(stopsKey(target))) ?? 0);

export async function remember(store: Store, text: string): Promise<void> {
  const found = verdict.parse(JSON.parse(text));
  await store.put(lastRead(found), String(found.pass));
  if (await store.get(rereadKey(found))) await store.put(rereadKey(found), '');
  await store.put(keyOf(found), found.pass ? found.start ?? 'true' : 'false');
  if (!found.pass) await store.put(stopsKey(found), String((await stops(store, found)) + 1));
}

export interface Sorted {
  ask: Asked[];
  passed: Card[];
}

const settled = (c: Card): boolean => c.state === 'ready' && c.audience !== 'casper';

async function judged({ api, store }: Pick<Jobs, 'api' | 'store'>, c: Card): Promise<'passed' | 'stopped' | 'unread' | 'unknown'> {
  const said = await store.get(keyOf(c));
  if (said === null || await store.get(rereadKey(c))) return 'unread';
  if (said === 'true') return 'passed';
  if (said === 'false') return 'stopped';
  const start = await startOf(api, c.repo, c.base ?? 'main', c.sha);
  if (!start) return 'unknown';
  return start === said ? 'passed' : 'unread';
}

export async function sorted({ api, store }: Pick<Jobs, 'api' | 'store'>, cards: Card[]): Promise<Sorted> {
  const found: Sorted = { ask: [], passed: [] };
  for (const c of fromTheGround(cards.filter(settled))) {
    if (!(await passedHere(api, c))) continue;
    const said = await judged({ api, store }, c);
    if (said === 'passed') found.passed.push(c);
    if (said === 'unread' && found.ask.length < AT_ONCE && (await stops(store, c)) < MAX_STOPS) found.ask.push({ repo: c.repo, number: c.number, sha: c.sha, description: c.description });
  }
  return found;
}

type Commit = Pick<Asked, 'repo' | 'number' | 'sha'>;

export interface Merging {
  merged: boolean;
  message: string;
}

export async function mergeWatched(jobs: Jobs, target: Commit, watching: Watched[]): Promise<Merging> {
  const name = `${target.repo}#${target.number}`;
  if (busy(watching, target.repo)) return { merged: false, message: `${name} waits: the merge before it isn't proven healthy yet.` };
  const watched = await watch(jobs, target);
  if (!watched) return { merged: false, message: `${name} waits: its live site can't be read, so a break wouldn't show.` };
  const { ok, message, sha } = await merge(jobs.api, target, jobs.fetcher);
  if (ok) watching.push({ ...watched, sha: sha ?? '', above: restingOn(target, jobs.open ?? []) });
  return { merged: ok, message };
}

const FROM_THE_START = new Set(['CasHil/cashil.dev', 'CasHil/home']);

function switchedOn({ repo, files }: Card, widely: boolean): boolean {
  return widely || (FROM_THE_START.has(repo) && !files.some((file) => REPOS[repo]?.harmless.some((pattern) => pattern.test(file))));
}

export async function whyHeldBack({ store, agent, now, widely }: Jobs, c: Card): Promise<string | null> {
  if (!switchedOn(c, widely)) return 'merging by itself is switched off for this (pulls/lib/switch.ts)';
  return await stillToLearn(store, now) ? 'an undone merge is only now becoming an exam question' : whyStopped(agent, c.repo, now);
}

async function mergeAlone(jobs: Jobs, c: Card, watching: Watched[]): Promise<string> {
  const { repo, number, sha } = c;
  const stopped = await whyHeldBack(jobs, c);
  if (stopped) return `${repo}#${number} waits: ${stopped}.`;
  return (await mergeWatched(jobs, { repo, number, sha }, watching)).message;
}

export async function mergeUnreviewed(jobs: Jobs, passed: Card[], watching: Watched[], said: string[] = []): Promise<string[]> {
  for (const c of passed.filter(({ audience, onto }) => audience === 'auto' && !onto)) {
    said.push(await mergeAlone(jobs, c, watching));
  }
  return said;
}
