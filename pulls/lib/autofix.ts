import { z } from 'zod';
import type { Card } from './card.ts';
import type { Api, Target } from './feed.ts';
import type { Fetcher, Store } from './kv.ts';
import { stoppedForGood } from './unreviewed.ts';

export const MAX_FIXES = 2;
export const GRACE_MS = 30 * 60_000;
const LOG_LINES = 60;
const LOG_CHARS = 6000;
const FAILED = new Set(['failure', 'timed_out', 'startup_failure']);
const LEFT_FOR_AGENT = 'needs-agent';
const SITE = 'CasHil/cashil.dev';

const handReason = z.enum(['main', 'failing']);
const record = z.object({ sha: z.string(), since: z.number(), fixes: z.number(), gaveUp: z.boolean(), commented: handReason.optional(), handed: handReason.optional() });
export type FixRecord = z.infer<typeof record>;
type HandOver = { because: z.infer<typeof handReason>; comment: string };
export type Step = 'rerun' | 'wait' | 'fix' | 'give-up' | 'done';

const runList = z.object({ workflow_runs: z.array(z.object({ id: z.number(), workflow_id: z.number(), conclusion: z.string().nullable() })) });
const jobList = z.object({ jobs: z.array(z.object({ id: z.number(), name: z.string(), conclusion: z.string().nullable() })) });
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
  if (rec.gaveUp) return { step: 'done', rec };
  if (now - rec.since < GRACE_MS) return { step: 'wait', rec };
  if (rec.fixes >= MAX_FIXES) return { step: 'give-up', rec: { ...rec, gaveUp: true } };
  return { step: 'fix', rec: { ...rec, since: now, fixes: rec.fixes + 1 } };
}

async function failedRuns(api: Api, repo: string, sha: string): Promise<number[]> {
  const listed = runList.safeParse((await api(repo, `/actions/runs?head_sha=${sha}&per_page=100`)).data).data?.workflow_runs ?? [];
  const latest = new Map<number, (typeof listed)[number]>();
  for (const run of listed) if ((latest.get(run.workflow_id)?.id ?? -1) < run.id) latest.set(run.workflow_id, run);
  return [...latest.values()].filter((run) => FAILED.has(run.conclusion ?? '')).map((run) => run.id);
}

const clean = (line: string): string => line.replace(/^\S+Z /, '').trimEnd();

export function logTail(log: string): string {
  const lines = log.split('\n').map(clean).filter(Boolean);
  const tail = lines.length - LOG_LINES / 2;
  return lines.filter((l, i) => i >= tail || /error|fail|panic|assert|expected/i.test(l)).slice(-LOG_LINES).join('\n').slice(-LOG_CHARS);
}

async function failureReport({ api, token, fetcher = fetch }: Fixer, c: Card, runs: number[]): Promise<string> {
  const { repo } = c;
  const jobs = (await Promise.all(runs.map(async (id) => jobList.safeParse((await api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)).data).data?.jobs ?? []))).flat();
  const failed = jobs.filter((j) => FAILED.has(j.conclusion ?? ''));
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

async function rerun(api: Api, repo: string, runs: number[]): Promise<string> {
  const answers = await Promise.all(runs.map((id) => api(repo, `/actions/runs/${id}/rerun-failed-jobs`, { method: 'POST' })));
  const refused = answers.filter((a) => !a.ok).map((a) => a.status);
  return refused.length ? ` (GitHub refused ${refused.length} rerun(s): ${refused.join(', ')})` : '';
}

function dispatchFor(c: Target, hidden: boolean, reason: string): { repo: string; body: string } {
  if (hidden) return { repo: c.repo, body: JSON.stringify({ event_type: 'fix-pr', client_payload: { number: c.number, reason } }) };
  return { repo: SITE, body: JSON.stringify({ event_type: 'send-back', client_payload: { repo: c.repo, number: c.number, reason } }) };
}

async function labelPr(api: Api, { repo, number }: Target): Promise<{ ok: boolean; note: string }> {
  const { ok, status } = await api(repo, `/issues/${number}/labels`, { method: 'POST', body: JSON.stringify({ labels: [LEFT_FOR_AGENT] }) });
  return { ok, note: ok ? `left for the next quality run, as ${LEFT_FOR_AGENT}` : `not labelled ${LEFT_FOR_AGENT}: GitHub answered ${status}` };
}

export async function leaveForAgent(api: Api, target: Target): Promise<string> {
  return (await labelPr(api, target)).note;
}

export async function sendToFixer(api: Api, c: Target, report: string): Promise<{ sent: boolean; note: string }> {
  const hidden = repoInfo.safeParse((await api(c.repo, '')).data).data?.private !== false;
  const { repo, body } = dispatchFor(c, hidden, report);
  const sent = await api(repo, '/dispatches', { method: 'POST', body });
  const where = hidden ? 'its own fixer' : 'the fixer';
  return sent.ok ? { sent: true, note: `sent to ${where}` } : { sent: false, note: `${where} dispatch got ${sent.status}, so it stays failing` };
}

async function fix(fixer: Fixer, c: Card, rec: FixRecord, runs: number[]): Promise<string> {
  const { sent, note } = await sendToFixer(fixer.api, c, await failureReport(fixer, c, runs));
  if (!sent) await fixer.store.put(fixKey(c), JSON.stringify({ ...rec, fixes: rec.fixes - 1, gaveUp: true }));
  return `${c.repo}#${c.number}: fix ${rec.fixes} of ${MAX_FIXES}, ${note}.`;
}

async function handOver({ agent, api, store }: Fixer, c: Card, rec: FixRecord, { because, comment }: HandOver): Promise<{ note: string; rec: FixRecord }> {
  const asker = agent ?? api;
  let next = rec;
  if (rec.commented !== because) {
    const said = await asker(c.repo, `/issues/${c.number}/comments`, { method: 'POST', body: JSON.stringify({ body: comment }) });
    if (!said.ok) return { note: `not handed over: the comment got ${said.status}, so it is tried again`, rec };
    next = { ...rec, commented: because };
    await store.put(fixKey(c), JSON.stringify(next));
  }
  const { ok, note } = await labelPr(asker, c);
  return { note, rec: ok ? { ...next, handed: because } : next };
}

function stepFor(c: Card, before: FixRecord | null, now: number): ReturnType<typeof nextStep> {
  const next = nextStep(before, c.sha, now);
  const handed = next.rec.handed;
  if (c.needsMain) return handed === 'main' ? { step: 'done', rec: next.rec } : { step: 'give-up', rec: { ...next.rec, gaveUp: true } };
  if (next.step === 'done' && next.rec.fixes >= MAX_FIXES && handed !== 'failing') return { step: 'give-up', rec: next.rec };
  return next;
}

const HANDING = new Set<Step>(['give-up']);

async function act(fixer: Fixer, c: Card, step: Step, rec: FixRecord): Promise<{ line: string; rec: FixRecord }> {
  const label = `${c.repo}#${c.number}`;
  if (c.needsMain) {
    const over = await handOver(fixer, c, rec, { because: 'main', comment: `${c.needsMain} The fixer may not push that, so it needs an agent that can.` });
    return { line: `${label}: needs main merged in, ${over.note}.`, rec: over.rec };
  }
  const runs = await failedRuns(fixer.api, c.repo, c.sha);
  if (step === 'rerun') return { line: `${label}: reran ${runs.length} failed run(s)${await rerun(fixer.api, c.repo, runs)}.`, rec };
  if (step === 'fix') return { line: await fix(fixer, c, rec, runs), rec };
  const over = await handOver(fixer, c, rec, { because: 'failing', comment: `This PR still fails after ${MAX_FIXES} automatic fixes. The failing checks say why.` });
  return { line: `${label}: still failing after ${MAX_FIXES} fixes, ${over.note}.`, rec: over.rec };
}

export async function autofix(fixer: Fixer, cards: Card[]): Promise<string[]> {
  const done: string[] = [];
  for (const c of cards.filter((k) => k.state === 'failing')) {
    if (await stoppedForGood(fixer.store, c)) continue;
    const { step, rec } = stepFor(c, await fixRecord(fixer.store, c), fixer.now ?? Date.now());
    if (step === 'wait' || step === 'done') continue;
    const handing = c.needsMain || HANDING.has(step);
    if (!handing) await fixer.store.put(fixKey(c), JSON.stringify(rec));
    const { line, rec: after } = await act(fixer, c, step, rec);
    if (handing) await fixer.store.put(fixKey(c), JSON.stringify(after));
    done.push(line);
  }
  return done;
}
