import { z } from 'zod';
import type { Card } from './card.ts';
import { OWNER, type Api } from './feed.ts';
import type { Store } from './kv.ts';
import { mergeWatched, type Jobs } from './unreviewed.ts';
import type { Watched } from './undo.ts';

const KEY = 'evening';
const REPO = 'CasHil/home';
export const HOUR = 22;

const item = z.object({ repo: z.string(), number: z.number(), sha: z.string() });
type Item = z.infer<typeof item>;
const request = z.object({ day: z.string(), issue: z.number(), body: z.string(), items: z.array(item), approved: z.boolean() });
type Request = z.infer<typeof request>;
const zones = z.object({ until: z.array(z.object({ day: z.string(), zone: z.string() })), after: z.string() });
const contents = z.object({ content: z.string() });
const issue = z.object({ number: z.number(), body: z.string().nullish() });
const reactions = z.array(z.object({ content: z.string(), user: z.object({ login: z.string() }) }));

const same = (a: Item, b: Item): boolean => a.repo === b.repo && a.number === b.number && a.sha === b.sha;

export function clockIn(zone: string, now: number): { day: string; hour: number } {
  const [day = '', hour = ''] = new Date(now).toLocaleString('sv-SE', { timeZone: zone }).split(/[ :]/);
  return { day, hour: Number(hour) };
}

export async function localZone(api: Api, now: number): Promise<string> {
  const file = contents.parse((await api(REPO, '/contents/docs/evening.json')).data);
  const { until, after } = zones.parse(JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')));
  const today = new Date(now).toISOString().slice(0, 10);
  return until.find(({ day }) => today < day)?.zone ?? after;
}

export async function savedRequest(store: Store): Promise<Request | null> {
  const saved = await store.get(KEY);
  return saved ? request.parse(JSON.parse(saved)) : null;
}

const lineOf = ({ repo, number, title }: Card): string => `- [${title.replaceAll(/[[\]<>]/g, '')}](https://github.com/${repo}/pull/${number}) (${repo.split('/')[1] ?? repo})`;

export const requestBody = (cards: Card[]): string => [
  'These change the guardrails themselves. Each is green, and an agent that didn\'t write it read it.',
  cards.map(lineOf).join('\n'),
  'Give this issue a 👍 and they all merge. To stop one, leave out the 👍 and say so in the project chat.',
].join('\n\n');

export async function approvedBy(agent: Api, { issue: number, body }: Request): Promise<boolean> {
  const found = issue.safeParse((await agent(REPO, `/issues/${number}`)).data).data;
  if (found?.body?.replaceAll('\r', '') !== body) return false;
  const given = reactions.safeParse((await agent(REPO, `/issues/${number}/reactions?content=%2B1&per_page=100`)).data).data ?? [];
  return given.some(({ content, user }) => content === '+1' && user.login === OWNER);
}

const close = async (agent: Api, number: number): Promise<unknown> => agent(REPO, `/issues/${number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });

async function carryOut(jobs: Jobs, open: Request, { passed, watching, said }: { passed: Card[]; watching: Watched[]; said: string[] }): Promise<Request | null> {
  if (!open.approved && !(await approvedBy(jobs.agent, open))) return open;
  if (!open.approved) await close(jobs.agent, open.issue);
  const items: Item[] = [];
  for (const wanted of open.items) {
    const ready = passed.some((c) => same(c, wanted));
    const { message, merged } = ready ? await mergeWatched(jobs, wanted, watching) : { message: '', merged: false };
    if (message) said.push(message);
    if (!merged) items.push(wanted);
  }
  return { ...open, approved: true, items };
}

async function ask(jobs: Jobs, day: string, waiting: Card[]): Promise<Request> {
  const body = requestBody(waiting);
  const title = `Guardrails: ${waiting.length} ${waiting.length === 1 ? 'change' : 'changes'} to approve`;
  const made = await jobs.agent(REPO, '/issues', { method: 'POST', body: JSON.stringify({ title, body, assignees: [OWNER] }) });
  if (!made.ok) throw new Error(`GitHub answered ${made.status} to the evening request`);
  const items = waiting.map(({ repo, number, sha }) => ({ repo, number, sha }));
  return { day, issue: issue.parse(made.data).number, body, items, approved: false };
}

async function askAgain(jobs: Jobs, passed: Card[], left: Request | null): Promise<Request | null> {
  const asked = (c: Card): boolean => left?.items.some((i) => same(c, i)) ?? false;
  const waiting = passed.filter((c) => c.audience === 'evening' && !(left?.approved && asked(c)));
  const { day, hour } = clockIn(await localZone(jobs.api, jobs.now), jobs.now);
  if (waiting.every(asked) || hour < HOUR || left?.day === day) return left;
  if (left && !left.approved) await close(jobs.agent, left.issue);
  return ask(jobs, day, waiting);
}

export async function evening(jobs: Jobs, passed: Card[], watching: Watched[], said: string[] = []): Promise<string[]> {
  const before = await savedRequest(jobs.store);
  const left = before ? await carryOut(jobs, before, { passed, watching, said }) : null;
  if (left) await jobs.store.put(KEY, JSON.stringify(left));
  const next = await askAgain(jobs, passed, left);
  if (next) await jobs.store.put(KEY, JSON.stringify(next));
  return said;
}
