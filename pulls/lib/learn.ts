import { z } from 'zod';
import type { Api } from './feed.ts';
import { flush } from './kv.ts';
import type { Store } from './kv.ts';

export const HOME = 'CasHil/home';
export const BRAKE = 'stop-merging';
export const QUESTION = 'exam-question';
const KEY = 'undone';
const WEEK_MS = 7 * 24 * 60 * 60_000;
const TOO_MANY = 2;
const LISTED_WITHIN_MS = 10 * 60_000;

const undone = z.object({ repo: z.string(), number: z.number(), sha: z.string() });
export type Undone = z.infer<typeof undone>;
const record = undone.extend({ at: z.number(), told: z.number().nullable() });
type Recorded = z.infer<typeof record>;

interface Learning {
  agent: Api;
  store: Store;
  now: number;
}

export interface Learned {
  said: string[];
  learned: boolean;
}

export const lastRead = ({ repo, number, sha }: Undone): string => `last-read:${repo}#${number}@${sha}`;

const nameOf = ({ repo, number }: Pick<Undone, 'repo' | 'number'>): string => `${repo}#${number}`;

const questionOf = (u: Undone): string => [
  `[${nameOf(u)}](https://github.com/${u.repo}/pull/${u.number}) merged and was undone. The agent that reads changes didn't stop it, so it becomes a question in its exam. While this issue is open, nothing merges by itself in ${u.repo}.`,
  'For an agent:',
  [
    '1. Find out what went wrong: the pull request says why it was undone.',
    `2. Add it to \`tooling/exam/cases.ts\` as a change to stop, with base \`${u.sha}^1\`, head \`${u.sha}\` and no edits. Add the repo to cashil.dev's \`exam.yml\` when it isn't there yet. If nobody could see the mistake without running the code, make it a bonus, and add a check that does see it.`,
    '3. When the reading agent still lets it through, sharpen `pulls/judge.md` in cashil.dev for this kind of mistake, not for this one change.',
    '4. Close this issue from that pull request. If it was undone for another reason than a mistake, say which and close it.',
  ].join('\n'),
].join('\n\n');

const brakeOf = (lately: Undone[]): string => [
  `${lately.length} merges were undone within a week: ${lately.map(nameOf).join(', ')}. While this issue is open, nothing merges by itself in any repo.`,
  `For an agent: close it once the questions with the label \`${QUESTION}\` are closed and the exam passed on main after that.`,
].join('\n\n');

async function openIssue(agent: Api, title: string, body: string, label: string): Promise<void> {
  const made = await agent(HOME, '/issues', { method: 'POST', body: JSON.stringify({ title, body, labels: [label] }) });
  if (!made.ok) throw new Error(`GitHub answered ${made.status} to the issue "${title}"`);
}

export async function openWith(agent: Api, label: string): Promise<string[]> {
  return z.array(z.object({ title: z.string() })).parse((await agent(HOME, `/issues?state=open&labels=${label}&per_page=100`)).data).map(({ title }) => title);
}

async function brakeWhenTooMany(agent: Api, lately: Undone[]): Promise<void> {
  if (lately.length < TOO_MANY || (await openWith(agent, BRAKE)).length > 0) return;
  await openIssue(agent, `Brake: ${lately.length} merges undone within a week`, brakeOf(lately), BRAKE);
}

const recordedIn = async (store: Store): Promise<Recorded[]> => z.array(record).parse(JSON.parse((await store.get(KEY)) ?? '[]'));

const untoldIn = (all: Recorded[]): Recorded[] => all.filter(({ told }) => told === null);

export async function stillToLearn(store: Store, now: number): Promise<boolean> {
  return (await recordedIn(store)).some(({ told }) => told === null || now - told < LISTED_WITHIN_MS);
}

async function askQuestions({ agent, store, now }: Learning, all: Recorded[]): Promise<string[]> {
  const untold = untoldIn(all);
  if (untold.length === 0) return [];
  await brakeWhenTooMany(agent, all.filter(({ at }) => now - at < WEEK_MS));
  for (const u of untold) {
    await openIssue(agent, `Exam question: ${nameOf(u)} was undone`, questionOf(u), QUESTION);
    u.told = now;
    await store.put(KEY, JSON.stringify(all));
    await flush(store);
  }
  return untold.map((u) => `${nameOf(u)} was undone and waits to become an exam question.`);
}

export async function learn(learning: Learning, found: Undone[]): Promise<Learned> {
  const all = await recordedIn(learning.store);
  for (const u of found) if (!all.some((known) => nameOf(known) === nameOf(u))) all.push({ ...undone.parse(u), at: learning.now, told: null });
  await learning.store.put(KEY, JSON.stringify(all));
  await flush(learning.store);
  try {
    return { said: await askQuestions(learning, all), learned: true };
  } catch (error) {
    return { said: [`Learning from undone merges failed: ${String(error)}`], learned: false };
  }
}
