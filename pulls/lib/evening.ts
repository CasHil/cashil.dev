import { z } from 'zod';
import type { Card } from './card.ts';
import { OWNER, type Api } from './feed.ts';
import type { Store } from './kv.ts';
import { mergeWatched, whyHeldBack, type Jobs } from './unreviewed.ts';
import { fromTheGround, restsOnNumbers } from './stacks.ts';
import { forgetVerdict } from './unreviewed.ts';
import type { Watched } from './undo.ts';

const KEY = 'evening';
const REPO = 'CasHil/home';
const FIRST_READY = 'evening-first-ready';
const MERGING_TAKES = 2 * 60 * 60_000;
const WAIT_FOR_OTHERS = 15 * 60_000;
const REFRESH_AFTER = 60 * 60_000;
const HELD_BACK_AT_MOST = 24 * 60 * 60_000;

const item = z.object({ repo: z.string(), number: z.number(), sha: z.string(), rests: z.array(z.number()).default([]) });
type Item = z.infer<typeof item>;
const request = z.object({ issue: z.number(), body: z.string(), items: z.array(item), approved: z.boolean(), approvedAt: z.number().default(0), askedAt: z.number().default(0), carried: z.array(item).default([]) });
type Request = z.infer<typeof request>;
const issue = z.object({ number: z.number(), body: z.string().nullish() });
const reactions = z.array(z.object({ content: z.string(), user: z.object({ login: z.string() }) }));

const same = (a: Item, b: Item): boolean => a.repo === b.repo && a.number === b.number && a.sha === b.sha;

export async function savedRequest(store: Store): Promise<Request | null> {
  const saved = await store.get(KEY);
  return saved ? request.parse(JSON.parse(saved)) : null;
}

const lineOf = ({ repo, number, title }: Card): string => `- [${title.replaceAll(/[[\]<>]/g, '')}](https://github.com/${repo}/pull/${number}) (${repo.split('/')[1] ?? repo})`;

const part = (intro: string, cards: Card[], audience: Card['audience']): string[] => {
  const lines = cards.filter((c) => c.audience === audience).map(lineOf);
  return lines.length > 0 ? [intro, lines.join('\n')] : [];
};

export const requestBody = (cards: Card[]): string => [
  'Each of these is green, and an agent that didn\'t write it read it.',
  ...part('These change the guardrails themselves:', cards, 'evening'),
  ...part('These change nothing anyone sees, but can\'t merge by themselves right now:', cards, 'auto'),
  'Give this issue a 👍 and they all merge. To stop one, leave out the 👍 and say so in the project chat.',
].join('\n\n');

export async function approvedBy(agent: Api, { issue: number, body }: Request): Promise<boolean> {
  const found = issue.safeParse((await agent(REPO, `/issues/${number}`)).data).data;
  if (found?.body?.replaceAll('\r', '') !== body) return false;
  const given = reactions.safeParse((await agent(REPO, `/issues/${number}/reactions?content=%2B1&per_page=100`)).data).data ?? [];
  return given.some(({ content, user }) => content === '+1' && user.login === OWNER);
}

const close = async (agent: Api, number: number): Promise<unknown> => agent(REPO, `/issues/${number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });

const listed = (items: Card[] | Item[], wanted: Item): boolean => items.some((i) => same(i, wanted));

interface Round {
  passed: Card[];
  watching: Watched[];
  said: string[];
}

async function mergeAll(jobs: Jobs, items: Item[], { passed, watching, said }: Round): Promise<Item[]> {
  const left: Item[] = [];
  for (const wanted of items) {
    const { message, merged } = listed(passed, wanted) ? await mergeWatched(jobs, wanted, watching) : { message: '', merged: false };
    if (message) said.push(message);
    if (!merged) left.push(wanted);
  }
  return left;
}

async function noticeApproval(jobs: Jobs, open: Request): Promise<Request> {
  if (open.approved || !(await approvedBy(jobs.agent, open))) return open;
  await close(jobs.agent, open.issue);
  return { ...open, approved: true, approvedAt: jobs.now };
}

async function carryOut(jobs: Jobs, before: Request, round: Round): Promise<Request> {
  const open = await noticeApproval(jobs, before);
  const carried = await mergeAll(jobs, open.carried, round);
  return { ...open, carried, items: open.approved ? await mergeAll(jobs, open.items, round) : open.items };
}

async function ask(jobs: Jobs, waiting: Card[], carried: Item[], all: Card[]): Promise<Request> {
  const body = requestBody(waiting);
  const title = `Guardrails: ${waiting.length} ${waiting.length === 1 ? 'change' : 'changes'} to approve`;
  const made = await jobs.agent(REPO, '/issues', { method: 'POST', body: JSON.stringify({ title, body, assignees: [OWNER] }) });
  if (!made.ok) throw new Error(`GitHub answered ${made.status} to the request`);
  const items = waiting.map((c) => ({ repo: c.repo, number: c.number, sha: c.sha, rests: restsOnNumbers(c, all) }));
  return { issue: issue.parse(made.data).number, body, items, approved: false, approvedAt: 0, askedAt: jobs.now, carried };
}

function mayFollow({ items, approved, approvedAt, askedAt }: Request, passed: Card[], open: Card[], now: number): boolean {
  return !items.some((i) => listed(passed, i) || (approved && listed(open, i))) || now - (approved ? approvedAt : askedAt) >= (approved ? MERGING_TAKES : REFRESH_AFTER);
}

async function waitsForOthers({ store, now, nearlyReady }: Jobs): Promise<boolean> {
  const first = Number((await store.get(FIRST_READY)) ?? 0) || now;
  await store.put(FIRST_READY, String(first));
  return nearlyReady === true && now - first < WAIT_FOR_OTHERS;
}

async function startOver(store: Store): Promise<void> {
  if (Number((await store.get(FIRST_READY)) ?? 0) > 0) await store.put(FIRST_READY, '0');
}

async function replaced(jobs: Jobs, left: Request | null): Promise<Request | null> {
  if (!left || left.approved) return null;
  await close(jobs.agent, left.issue);
  const seen = await noticeApproval(jobs, left);
  return seen.approved ? seen : null;
}

const stillApproved = ({ approved, items, carried }: Request): Item[] => (approved ? [...carried, ...items] : carried);

async function heldBack(jobs: Jobs, cards: Card[]): Promise<Card[]> {
  const held: Card[] = [];
  for (const c of cards.filter(({ audience }) => audience === 'auto')) if (await whyHeldBack(jobs, c)) held.push(c);
  return held;
}

function worthAsking(left: Request | null, waiting: Card[], along: Card[], now: number): boolean {
  const isNew = (c: Card): boolean => !left?.items.some((i) => same(c, i));
  return waiting.some(isNew) || (now - (left?.askedAt ?? 0) >= HELD_BACK_AT_MOST && along.some(isNew));
}

async function askAgain(jobs: Jobs, passed: Card[], left: Request | null, standing: Card[]): Promise<Request | null> {
  if (jobs.stillReading || (left && !mayFollow(left, standing, jobs.open ?? [], jobs.now))) return left;
  const carried = left ? stillApproved(left) : [];
  const open = passed.filter((c) => !listed(carried, c));
  const waiting = open.filter(({ audience }) => audience === 'evening');
  const along = await heldBack(jobs, open);
  if (!worthAsking(left, waiting, along, jobs.now)) {
    await startOver(jobs.store);
    return left;
  }
  if (await waitsForOthers(jobs)) return left;
  const approvedJustNow = await replaced(jobs, left);
  if (approvedJustNow) return approvedJustNow;
  await startOver(jobs.store);
  return ask(jobs, [...waiting, ...along], carried, passed);
}

const restsOnUndone = (undone: Watched[]) => (i: Item): boolean => undone.some((w) => w.repo === i.repo && i.rests.includes(w.number));

async function forgetUndone(jobs: Jobs, saved: Request | null): Promise<Request | null> {
  const undone = jobs.undone ?? [];
  if (!saved || undone.length === 0) return saved;
  const dropped = [...saved.carried, ...saved.items].filter(restsOnUndone(undone));
  for (const i of dropped) await forgetVerdict(jobs.store, i);
  const kept = (items: Item[]): Item[] => items.filter((i) => !dropped.includes(i));
  return { ...saved, carried: kept(saved.carried), items: kept(saved.items) };
}

export async function evening(jobs: Jobs, passed: Card[], watching: Watched[], said: string[] = []): Promise<string[]> {
  const before = await forgetUndone(jobs, await savedRequest(jobs.store));
  const left = before ? await carryOut(jobs, before, { passed, watching, said }) : null;
  if (left) await jobs.store.put(KEY, JSON.stringify(left));
  const notMerging = passed.filter(({ repo, number }) => !watching.some((w) => w.repo === repo && w.number === number));
  const next = await askAgain(jobs, fromTheGround(notMerging), left, notMerging);
  if (next) await jobs.store.put(KEY, JSON.stringify(next));
  return said;
}
