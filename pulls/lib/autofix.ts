import { z } from 'zod';
import type { Card } from './card.ts';
import { LEFT_FOR_AGENT, type Api, type Target } from './feed.ts';
import { flush } from './kv.ts';
import type { Fetcher, Store } from './kv.ts';

const MAX_FIXES = 2;
export const GRACE_MS = 30 * 60_000;
const LOG_LINES = 60;
const LOG_CHARS = 6000;
const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);
const RERUN = new Set([...FAILED, 'cancelled']);
const SITE = 'CasHil/cashil.dev';

const record = z.object({ sha: z.string(), since: z.number(), fixes: z.number(), gaveUp: z.boolean(), why: z.string().optional(), refused: z.boolean().optional(), cancelled: z.boolean().optional() });
export type FixRecord = z.infer<typeof record>;
export type Step = 'rerun' | 'wait' | 'fix' | 'give-up';

const runList = z.object({ workflow_runs: z.array(z.object({ id: z.number(), workflow_id: z.number(), conclusion: z.string().nullable() })) });
const jobList = z.object({ jobs: z.array(z.object({ id: z.number(), name: z.string(), conclusion: z.string().nullable() })) });
const branchOf = z.object({ head: z.object({ ref: z.string() }) });
const stackedOn = z.array(z.object({ number: z.number() }));
const repoInfo = z.object({ private: z.boolean() });

export interface Fixer {
  api: Api;
  agent?: Api;
  store: Store;
  token: string;
  fetcher?: Fetcher;
  now?: number;
}

const fixKey = ({ repo, number }: Target): string => `fixing:${repo}#${number}`;

async function fixRecord(store: Pick<Store, 'get'>, target: Target): Promise<FixRecord | null> {
  const raw = await store.get(fixKey(target));
  return raw ? (record.safeParse(JSON.parse(raw)).data ?? null) : null;
}

export function nextStep(rec: FixRecord | null, sha: string, now: number): { step: Step; rec: FixRecord } {
  if (!rec || rec.sha !== sha) return { step: 'rerun', rec: { sha, since: now, fixes: rec?.fixes ?? 0, gaveUp: false } };
  if (rec.gaveUp) return { step: 'give-up', rec };
  if (now - rec.since < GRACE_MS) return { step: rec.refused ? 'rerun' : 'wait', rec };
  if (rec.fixes >= MAX_FIXES) return { step: 'give-up', rec };
  return { step: 'fix', rec: { ...rec, since: now, fixes: rec.fixes + 1, refused: false } };
}

type Run = z.infer<typeof runList>['workflow_runs'][number];

async function failedRuns(api: Api, repo: string, sha: string): Promise<Run[]> {
  const listed = runList.safeParse((await api(repo, `/actions/runs?head_sha=${sha}&per_page=100`)).data).data?.workflow_runs ?? [];
  const latest = new Map<number, (typeof listed)[number]>();
  for (const run of listed) if ((latest.get(run.workflow_id)?.id ?? -1) < run.id) latest.set(run.workflow_id, run);
  return [...latest.values()].filter((run) => RERUN.has(run.conclusion ?? ''));
}

const clean = (line: string): string => line.replace(/^\S+Z /, '').trimEnd();

export function logTail(log: string): string {
  const lines = log.split('\n').map(clean).filter(Boolean);
  const tail = lines.length - LOG_LINES / 2;
  return lines.filter((l, i) => i >= tail || /error|fail|panic|assert|expected/i.test(l)).slice(-LOG_LINES).join('\n').slice(-LOG_CHARS);
}

type Answer = Awaited<ReturnType<Api>>;
type Job = z.infer<typeof jobList>['jobs'][number];

async function jobsOf(api: Api, repo: string, runs: Run[]): Promise<Job[]> {
  const pages = await Promise.all(runs.map(({ id }) => api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)));
  return pages.flatMap(({ data }) => jobList.safeParse(data).data?.jobs ?? []);
}

const didFail = ({ conclusion }: Job): boolean => FAILED.has(conclusion ?? '');

function onlyCancelled(c: Card, runs: Run[], jobs: Job[]): boolean {
  const noFailure = !jobs.some(didFail) && !runs.some((r) => FAILED.has(r.conclusion ?? ''));
  return jobs.some((j) => j.conclusion === 'cancelled') && noFailure && c.criteria.every((k) => k.ok) && c.problems.length === 0;
}

async function failureReport({ token, fetcher = fetch }: Fixer, c: Card, jobs: Job[]): Promise<string> {
  const { repo } = c;
  const failed = jobs.filter(didFail);
  const logs = await Promise.all(failed.map(async (j) => {
    const response = await fetcher(`https://api.github.com/repos/${repo}/actions/jobs/${j.id}/logs`, { headers: { authorization: `Bearer ${token}` } });
    return `### Job "${j.name}"\n\`\`\`\n${response.ok ? logTail(await response.text()) : '(log not readable)'}\n\`\`\``;
  }));
  const criteria = c.criteria.filter((k) => !k.ok).map((k) => `- Criterion ${k.n ?? ''} "${k.title ?? ''}": ${k.error ?? 'failed'}`);
  return [
    'This PR fails its checks and nobody can merge it. Make the checks pass without changing what the PR is for.',
    'Fix the cause in the code or the PR\'s own files. If the failure is not caused by this PR (a flaky runner, an outage), change nothing.',
    ...c.problems.map((p) => `- ${p}`),
    ...criteria,
    ...logs,
  ].join('\n\n');
}

async function rerun(api: Api, repo: string, runs: Run[]): Promise<Answer[]> {
  const answers = await Promise.all(runs.map(({ id }) => api(repo, `/actions/runs/${id}/rerun-failed-jobs`, { method: 'POST' })));
  return answers.filter((a) => !a.ok);
}

function refusalNote(refused: Answer[]): string {
  const each = refused.map(({ status, needs }) => (needs ? `${status}, needs ${needs}` : `${status}`));
  return refused.length ? ` (GitHub refused ${refused.length} rerun(s): ${each.join('; ')})` : '';
}

function dispatchFor(c: Target, hidden: boolean, reason: string): { repo: string; body: string } {
  if (hidden) return { repo: c.repo, body: JSON.stringify({ event_type: 'fix-pr', client_payload: { number: c.number, reason } }) };
  return { repo: SITE, body: JSON.stringify({ event_type: 'send-back', client_payload: { repo: c.repo, number: c.number, reason } }) };
}

async function labelForAgent(api: Api, { repo, number }: Target): Promise<Answer> {
  return api(repo, `/issues/${number}/labels`, { method: 'POST', body: JSON.stringify({ labels: [LEFT_FOR_AGENT] }) });
}

function labelNote({ ok, status }: Answer): string {
  return ok ? `left for the agent that opened it, as ${LEFT_FOR_AGENT}` : `not labelled ${LEFT_FOR_AGENT}: GitHub answered ${status}`;
}

export async function leaveForAgent(api: Api, target: Target): Promise<string> {
  return labelNote(await labelForAgent(api, target));
}

async function tellOpener(api: Api, { repo, number }: Target, why: string): Promise<Answer> {
  const body = `This pull request is stuck: ${why}. The agent that opened it finishes it, on this branch, and then removes the label \`${LEFT_FOR_AGENT}\`.`;
  return api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
}

async function holdsOthers(api: Api, { repo, number }: Target): Promise<boolean> {
  const branch = branchOf.safeParse((await api(repo, `/pulls/${number}`)).data).data?.head.ref;
  if (!branch) return false;
  return Boolean(stackedOn.safeParse((await api(repo, `/pulls?state=open&per_page=1&base=${encodeURIComponent(branch)}`)).data).data?.length);
}

export async function sendToFixer(api: Api, c: Target, report: string): Promise<{ sent: boolean; note: string; why?: string }> {
  if (await holdsOthers(api, c)) return { sent: false, note: 'not sent to the fixer, because others are stacked on it', why: 'others are stacked on it, so a fix has to be merged up through each of them, which the fixer may not do' };
  const hidden = repoInfo.safeParse((await api(c.repo, '')).data).data?.private !== false;
  const { repo, body } = dispatchFor(c, hidden, report);
  const sent = await api(repo, '/dispatches', { method: 'POST', body });
  const where = hidden ? 'its own fixer' : 'the fixer';
  return sent.ok ? { sent: true, note: `sent to ${where}` } : { sent: false, note: `${where} dispatch got ${sent.status}, so it stays failing`, why: `${where} could not be reached: GitHub answered ${sent.status}` };
}

async function giveUp({ store }: Fixer, c: Card, rec: FixRecord, why: string, cancelled = false): Promise<void> {
  await store.put(fixKey(c), JSON.stringify({ ...rec, fixes: rec.fixes - 1, gaveUp: true, why, cancelled }));
}

async function fix(fixer: Fixer, c: Card, rec: FixRecord): Promise<string> {
  const runs = await failedRuns(fixer.api, c.repo, c.sha);
  const jobs = await jobsOf(fixer.api, c.repo, runs);
  if (onlyCancelled(c, runs, jobs)) {
    await giveUp(fixer, c, rec, 'its checks were cancelled and none failed, so they only have to run again', true);
    return `${c.repo}#${c.number}: not sent to the fixer, because its checks were only cancelled.`;
  }
  const { sent, note, why } = await sendToFixer(fixer.api, c, await failureReport(fixer, c, jobs));
  if (!sent) await giveUp(fixer, c, rec, why ?? note);
  return `${c.repo}#${c.number}: fix ${rec.fixes} of ${MAX_FIXES}, ${note}.`;
}

async function again(fixer: Fixer, c: Card, rec: FixRecord): Promise<string> {
  const runs = await failedRuns(fixer.api, c.repo, c.sha);
  const refused = await rerun(fixer.api, c.repo, runs);
  if (refused.length || rec.refused) await fixer.store.put(fixKey(c), JSON.stringify({ ...rec, refused: refused.length > 0 }));
  return `${c.repo}#${c.number}: reran ${runs.length - refused.length} failed run(s)${refusalNote(refused)}.`;
}

async function handOver({ api, agent }: Fixer, c: Card, rec: FixRecord): Promise<string[]> {
  if (c.leftForAgent) return [];
  const why = c.needsMain ? `needs ${c.base ?? 'main'} merged in` : rec.why ?? 'the fixer couldn\'t solve it';
  const as = agent ?? api;
  const labelled = await labelForAgent(as, c);
  const told = labelled.ok ? await tellOpener(as, c, why) : labelled;
  const comment = labelled.ok && !told.ok ? `, but the comment failed: GitHub answered ${told.status}` : '';
  return [`${c.repo}#${c.number}: ${why}, ${labelNote(labelled)}${comment}.`];
}

async function stepFor(fixer: Fixer, c: Card, now: number): Promise<{ step: Step; rec: FixRecord }> {
  const next = nextStep(await fixRecord(fixer.store, c), c.sha, now);
  if (next.step !== 'give-up' || !next.rec.cancelled || c.needsMain) return next;
  const runs = await failedRuns(fixer.api, c.repo, c.sha);
  if (onlyCancelled(c, runs, await jobsOf(fixer.api, c.repo, runs))) return next;
  const { why: _why, ...rest } = next.rec;
  return nextStep({ ...rest, gaveUp: false, cancelled: false, since: now - GRACE_MS }, c.sha, now);
}

export async function autofix(fixer: Fixer, cards: Card[]): Promise<string[]> {
  const done: string[] = [];
  for (const c of cards.filter((k) => k.state === 'failing' && k.ownBranch)) {
    const { step, rec } = await stepFor(fixer, c, fixer.now ?? Date.now());
    if (c.needsMain || step === 'give-up') {
      done.push(...await handOver(fixer, c, rec));
      continue;
    }
    if (step === 'wait') continue;
    await fixer.store.put(fixKey(c), JSON.stringify(rec));
    await flush(fixer.store);
    done.push(await (step === 'rerun' ? again(fixer, c, rec) : fix(fixer, c, rec)));
  }
  return done;
}
