import { z } from 'zod';
import type { Card, Shot, State } from './card.ts';
import type { Fetcher } from './gate.ts';
import type { Store } from './push.ts';
import { audience, MAX_FILES, onlyLowered } from './audience.ts';
import { recorded, recordedAt } from './doubletake.ts';
import { areasOf, checksOf } from './evidence.ts';
import { BASELINE } from '../../scripts/doors.ts';

const SITE = 'CasHil/cashil.dev';
const OWNER = 'CasHil';
const OWN_REPO = new RegExp(`^${OWNER}/(?!\\.\\.?$)[\\w.-]+$`);
const OPEN_PRS = `/search/issues?per_page=100&q=${encodeURIComponent(`is:pr is:open archived:false user:${OWNER}`)}`;
const RANK = ['ready', 'waiting', 'failing'];
const NO_CLIPS: Proof = { problems: [], none: null, criteria: [] };
const UPSTREAM_TIMEOUT_MS = 8000;
const FAILED = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

const pull = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string().nullish(),
  draft: z.boolean().optional(),
  mergeable_state: z.string().optional(),
  html_url: z.string(),
  head: z.object({ sha: z.string(), ref: z.string(), repo: z.object({ full_name: z.string() }).nullish() }),
  base: z.object({ ref: z.string(), sha: z.string().optional(), repo: z.object({ default_branch: z.string() }).nullish() }).optional(),
});
type Pull = z.infer<typeof pull>;

const proofSchema = z.object({
  problems: z.array(z.string()).default([]),
  none: z.string().nullable().default(null),
  criteria: z.array(
    z.object({
      n: z.number().optional(),
      title: z.string().optional(),
      ok: z.boolean(),
      error: z.string().nullish(),
      clip: z.string().nullish(),
      options: z.object({ phone: z.boolean().optional() }).optional(),
    }),
  ),
});
type Proof = z.infer<typeof proofSchema>;

const runs = z.object({ workflow_runs: z.array(z.object({ id: z.number().optional(), workflow_id: z.number().optional(), name: z.string().optional(), status: z.string(), conclusion: z.string().nullable() })).optional() });
const jobList = z.object({ jobs: z.array(z.object({ name: z.string(), conclusion: z.string().nullable() })) });
type Job = z.infer<typeof jobList>['jobs'][number];
type Run = NonNullable<z.infer<typeof runs>['workflow_runs']>[number];
const search = z.object({ items: z.array(z.object({ number: z.number(), repository_url: z.string() })) });
const changes = z.array(z.object({ page: z.string(), variant: z.string(), before: z.string().nullish(), after: z.string() }));
const message = z.object({ message: z.string() });
const numbers = z.array(z.object({ number: z.number() }));
const SETTLE_TRIES = 5;
const SETTLE_MS = 2000;
const baselineCounts = z.record(z.string(), z.number());
const fileList = z.array(z.object({ filename: z.string(), previous_filename: z.string().optional(), additions: z.number().optional(), deletions: z.number().optional() }));
type ChangedFiles = z.infer<typeof fileList>;

export interface Answer {
  ok: boolean;
  status: number;
  data: unknown;
  needs: string | null;
}

export type Api = (repo: string, path: string, init?: RequestInit) => Promise<Answer>;

export interface Outcome {
  ok: boolean;
  message: string;
  stale?: true;
}

export interface Target {
  repo: string;
  number: number;
}

const PREVIEW_HOSTS: Record<string, string> = {
  [SITE]: 'casperhildebrand.pages.dev',
  'CasHil/informatica': 'informatica-3jf.pages.dev',
  'CasHil/blog': 'blog-dz9.pages.dev',
};

function clipsDir(repo: string, pr: Pull): string {
  if (repo === SITE) return recordedAt(repo, pr.number, pr.head.sha);
  return `https://raw.githubusercontent.com/${repo}/proof-clips/pr-${pr.number}/${pr.head.sha.slice(0, 7)}`;
}

function previewOf(repo: string, pr: Pull): string | null {
  const host = PREVIEW_HOSTS[repo];
  return host ? `https://pr-${pr.number}.${host}` : null;
}

const SUMMARY_WORDS = 50;

function summarySection(body: string | null | undefined): string {
  const match = /^## Summary\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(body ?? '');
  return (match?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim();
}

export function summary(body: string | null | undefined): string {
  return summarySection(body).split(/\n\s*\n/)[0]?.trim() ?? '';
}

export function longSummary(body: string | null | undefined): string | null {
  const words = summarySection(body).replace(/^```[\s\S]*?^```/gm, '').split(/\s+/).filter((w) => /\w/.test(w)).length;
  return words > SUMMARY_WORDS ? `The summary is ${words} words. Keep it to ${SUMMARY_WORDS} (a sketch in a code block doesn't count): a change that needs more to explain is too big for one PR. Split it, or cut the summary.` : null;
}

const failingNow = (pr: Pull, failed: boolean): boolean => failed || longSummary(pr.body) !== null;

const runFailed = (run: Run | undefined): boolean => run?.status === 'completed' && FAILED.has(run.conclusion ?? '');

function byWorkflow(list: Run[] | undefined): Run[][] {
  const groups = new Map<number, Run[]>();
  for (const run of list ?? []) groups.set(run.workflow_id ?? 0, [...(groups.get(run.workflow_id ?? 0) ?? []), run]);
  return [...groups.values()].map((group) => group.toSorted((a, b) => (a.id ?? 0) - (b.id ?? 0)));
}

export type JobsOf = (id: number) => Promise<Job[]>;

async function stillFailing(group: Run[], jobsOf: JobsOf): Promise<boolean> {
  if (runFailed(group.at(-1))) return true;
  if (!group.some(runFailed)) return false;
  const latest = new Map<string, string>();
  for (const jobs of await Promise.all(group.map((run) => jobsOf(run.id ?? 0)))) {
    for (const job of jobs) if (job.conclusion !== 'skipped') latest.set(job.name, job.conclusion ?? 'running');
  }
  return [...latest.values()].some((conclusion) => FAILED.has(conclusion));
}

export async function checksFailed(list: Run[] | undefined, jobsOf: JobsOf): Promise<boolean> {
  return (await Promise.all(byWorkflow(list).map((group) => stillFailing(group, jobsOf)))).some(Boolean);
}

function holds(proof: Proof): boolean {
  return proof.problems.length === 0 && proof.criteria.every((c) => c.ok);
}

function stackedOn(pr: Pull): string | null {
  const base = pr.base?.ref;
  const main = pr.base?.repo?.default_branch;
  return base && main && base !== main ? base : null;
}

export function verdict(pr: Pull, proof: Proof | null, failed = false, running = false): State {
  if (pr.draft) return 'draft';
  if (failingNow(pr, failed)) return 'failing';
  if (!proof) return 'waiting';
  if (!holds(proof)) return 'failing';
  return byMergeState(pr.mergeable_state, running);
}

const WAITING = new Set(['blocked', 'unknown']);

function byMergeState(state: string | undefined, running: boolean): State {
  if (state === 'clean') return 'ready';
  return WAITING.has(state ?? '') || (running && state === 'unstable') ? 'waiting' : 'failing';
}

export function card(repo: string, pr: Pull, proof: Proof | null, shots: Shot[] = []): Card {
  const criteria = (proof?.criteria ?? []).map((c) => ({
    n: c.n,
    title: c.title,
    ok: c.ok,
    error: c.error ?? null,
    phone: Boolean(c.options?.phone),
    clip: c.clip ? `${clipsDir(repo, pr)}/${c.clip}` : null,
  }));
  return {
    repo,
    number: pr.number,
    title: pr.title,
    sha: pr.head.sha,
    head: pr.head.ref,
    base: pr.base?.ref,
    onto: stackedOn(pr),
    url: pr.html_url,
    preview: previewOf(repo, pr),
    summary: summary(pr.body),
    none: proof?.none ?? null,
    problems: [...(proof?.problems ?? []), ...[longSummary(pr.body)].filter((p) => p !== null)],
    criteria,
    shots,
    state: verdict(pr, proof),
    audience: 'casper',
  };
}

export function github(token: string | undefined, fetcher: Fetcher = fetch): Api {
  return async (repo, path, init = {}) => {
    const response = await fetcher(`https://api.github.com${repo ? `/repos/${repo}` : ''}${path}`, {
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      ...init,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'review.cashil.dev',
        'x-github-api-version': '2022-11-28',
      },
    });
    const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data, needs: response.headers.get('x-accepted-github-permissions') };
  };
}

interface Shown {
  proof: Proof | null;
  shots: Shot[] | null;
}

async function shownOn(repo: string, pr: Pull, fetcher: Fetcher): Promise<Shown> {
  if (!previewOf(repo, pr)) return { proof: NO_CLIPS, shots: null };
  const response = await fetcher(`${clipsDir(repo, pr)}/results.json`);
  const data: unknown = response.ok ? await response.json().catch(() => null) : null;
  if (repo === SITE) return recorded(data, pr.head.sha, clipsDir(repo, pr)) ?? { proof: null, shots: null };
  return { proof: proofSchema.safeParse(data).data ?? null, shots: await shotsOf(repo, pr, fetcher) };
}

async function shotsOf(repo: string, pr: Pull, fetcher: Fetcher): Promise<Shot[] | null> {
  const preview = previewOf(repo, pr);
  if (!preview) return null;
  const base = `${preview}/_proof`;
  const sha = await fetcher(`${base}/sha.txt`);
  if (!sha.ok || (await sha.text()).trim() !== pr.head.sha) return null;
  const manifest = await fetcher(`${base}/changes.json`);
  if (!manifest.ok) return null;
  const listed = changes.safeParse(await manifest.json().catch(() => null)).data;
  return listed ? listed.map((c) => ({
    page: c.page,
    variant: c.variant,
    before: c.before ? `${base}/${c.before}` : null,
    after: `${base}/${c.after}`,
  })) : null;
}

async function baselineAt(sha: string | undefined, fetcher: Fetcher): Promise<Record<string, number> | null> {
  if (!sha) return null;
  const response = await fetcher(`https://raw.githubusercontent.com/${SITE}/${sha}/${BASELINE}`);
  return response.ok ? (baselineCounts.safeParse(await response.json().catch(() => null)).data ?? null) : null;
}

async function tightened(repo: string, pr: Pull, files: string[] | null, fetcher: Fetcher): Promise<boolean> {
  if (repo !== SITE || !files?.includes(BASELINE)) return false;
  const [before, after] = await Promise.all([baselineAt(pr.base?.sha, fetcher), baselineAt(pr.head.sha, fetcher)]);
  return before !== null && after !== null && onlyLowered(before, after);
}

export async function filesOf(api: Api, repo: string, number: number): Promise<ChangedFiles | null> {
  return fileList.safeParse((await api(repo, `/pulls/${number}/files?per_page=${MAX_FILES}`)).data).data ?? null;
}

export const namesOf = (listed: ChangedFiles | null): string[] | null => (listed ? listed.flatMap((f) => [f.filename, ...(f.previous_filename ? [f.previous_filename] : [])]) : null);

const UNREACHABLE = (): Response => new Response(null, { status: 504 });

function patient(fetcher: Fetcher): Fetcher {
  return (url) => fetcher(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) }).catch(UNREACHABLE);
}

export async function cardFor(api: Api, { repo, number }: Target, fetcher: Fetcher = fetch): Promise<Card | null> {
  if (!OWN_REPO.test(repo)) return null;
  const proofFetch = patient(fetcher);
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr) return null;
  const [{ proof, shots }, checks, changed] = await Promise.all([
    shownOn(repo, pr, proofFetch),
    api(repo, `/actions/runs?head_sha=${pr.head.sha}&per_page=100`),
    filesOf(api, repo, number),
  ]);
  const jobsOf: JobsOf = async (id) => jobList.safeParse((await api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)).data).data?.jobs ?? [];
  const files = namesOf(changed);
  const workflowRuns = runs.safeParse(checks.data).data?.workflow_runs;
  const unseen = typeof proof?.none === 'string' && shots?.length === 0;
  const checkList = checksOf(workflowRuns);
  return {
    ...card(repo, pr, proof, shots ?? []),
    state: verdict(pr, proof, await checksFailed(workflowRuns, jobsOf), checkList.some((c) => c.state === 'running')),
    evidence: { checks: checkList, areas: areasOf(changed ?? []) },
    audience: audience({ repo, files, unseen, tightened: await tightened(repo, pr, files, proofFetch) }),
  };
}

export async function openPrs(api: Api): Promise<Target[]> {
  const found = await api('', OPEN_PRS);
  if (!found.ok) throw new Error(`GitHub answered ${found.status} to the PR search`);
  const open = search.parse(found.data).items.map((item) => ({ repo: item.repository_url.split('/repos/')[1] ?? '', number: item.number }));
  return open.filter(({ repo }) => OWN_REPO.test(repo));
}

function ranked(cards: (Card | null)[]): Card[] {
  return cards.filter((c): c is Card => c !== null && c.state !== 'draft').toSorted((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
}

export async function feed(api: Api, fetcher: Fetcher = fetch): Promise<Card[]> {
  return ranked(await Promise.all((await openPrs(api)).map((target) => cardFor(api, target, fetcher))));
}

function unknownRepo(repo: string): Outcome | null {
  return OWN_REPO.test(repo) ? null : { ok: false, message: `Not one of ${OWNER}'s repos: ${repo}.` };
}

async function mergeable(api: Api, { repo, number, sha }: Target & { sha: string }, fetcher: Fetcher): Promise<{ pr: Pull; refused?: never } | { refused: Outcome; pr?: never }> {
  const refused = unknownRepo(repo);
  if (refused) return { refused };
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr || pr.head.sha !== sha) return { refused: { ok: false, stale: true, message: `#${number} got new commits since you saw it. It is back with them.` } };
  const state = verdict(pr, (await shownOn(repo, pr, fetcher)).proof);
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export function refusal(repo: string, answer: Answer): Outcome {
  if (answer.status !== 403) return { ok: false, message: message.safeParse(answer.data).data?.message ?? `GitHub answered ${answer.status}` };
  const needs = answer.needs ? ` It needs ${answer.needs.replaceAll(',', ', ')}.` : '';
  return { ok: false, message: `The review token may not write to ${repo}.${needs} Add the repo to REVIEW_GITHUB_TOKEN at github.com/settings/personal-access-tokens.` };
}

export type Approvals = Pick<Store, 'get' | 'put' | 'delete'>;

export const approvalKey = ({ repo, number }: Target): string => `approved:${repo}#${number}`;

async function approveStacked(approvals: Approvals | null, target: Target & { sha: string }, onto: string): Promise<Outcome> {
  if (!approvals) return { ok: false, message: `#${target.number} sits on ${onto}, not main. Merge the PR below it first.` };
  await approvals.put(approvalKey(target), target.sha);
  return { ok: true, message: `Approved #${target.number}. It merges right after the PR below it.` };
}

async function liftAbove(api: Api, repo: string, pr: Pull): Promise<number[]> {
  const listed = numbers.safeParse((await api(repo, `/pulls?state=open&per_page=100&base=${encodeURIComponent(pr.head.ref)}`)).data).data ?? [];
  const body = JSON.stringify({ base: pr.base?.ref });
  await Promise.all(listed.map(({ number }) => api(repo, `/pulls/${number}`, { method: 'PATCH', body })));
  return listed.map(({ number }) => number);
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function settled(api: Api, repo: string, number: number): Promise<void> {
  for (let tries = 0; tries < SETTLE_TRIES; tries += 1) {
    const now = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
    if (!now || (now.mergeable_state !== 'unknown' && !stackedOn(now))) return;
    await pause(SETTLE_MS);
  }
}

async function mergeApproved(api: Api, target: Target, fetcher: Fetcher, approvals: Approvals): Promise<Outcome | null> {
  const sha = await approvals.get(approvalKey(target));
  if (!sha) return null;
  await settled(api, target.repo, target.number);
  const outcome = await merge(api, { ...target, sha }, fetcher, approvals);
  if (outcome.ok || outcome.stale) await approvals.delete(approvalKey(target));
  return outcome;
}

export async function merge(api: Api, target: Target & { sha: string }, fetcher: Fetcher = fetch, approvals: Approvals | null = null): Promise<Outcome> {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const onto = stackedOn(pr);
  if (onto) return approveStacked(approvals, target, onto);
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return refusal(repo, merged);
  const above = await liftAbove(api, repo, pr);
  if (pr.head.repo?.full_name === repo) await api(repo, `/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  const next = approvals ? await Promise.all(above.map((n) => mergeApproved(api, { repo, number: n }, fetcher, approvals))) : [];
  const followed = next.filter((o): o is Outcome => o?.ok === true).map((o) => o.message.replace(/^Merged /, '').replace(/\.$/, ''));
  return { ok: true, message: `Merged #${number}${followed.map((m) => `, then ${m}`).join('')}.` };
}

async function approvedAt(approvals: Approvals | null, c: Card): Promise<boolean> {
  return (await approvals?.get(approvalKey(c))) === c.sha;
}

async function mergesNow(c: Card, approvals: Approvals | null): Promise<boolean> {
  return c.state === 'ready' && (c.audience === 'auto' || (!c.onto && (await approvedAt(approvals, c))));
}

export async function mergeUnreviewed(api: Api, cards: Card[], fetcher: Fetcher = fetch, approvals: Approvals | null = null): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  for (const c of cards) {
    if (!(await mergesNow(c, approvals))) continue;
    const outcome = await merge(api, { repo: c.repo, number: c.number, sha: c.sha }, fetcher, approvals);
    if (outcome.ok && !c.onto) await approvals?.delete(approvalKey(c));
    outcomes.push(outcome);
  }
  return outcomes;
}

const repoInfo = z.object({ private: z.boolean() });

export async function sendBack(api: Api, { repo, number, reason }: Target & { reason: string }): Promise<Outcome> {
  const refused = unknownRepo(repo);
  if (refused) return refused;
  const text = reason.trim();
  if (!text) return { ok: false, message: 'Say what needs to change.' };
  const hidden = repoInfo.safeParse((await api(repo, '')).data).data?.private === true;
  const sent = hidden
    ? await api(repo, `/issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body: `**Sent back from review**\n\n${text.replace(/^/gm, '> ')}` }) })
    : await api(SITE, '/dispatches', { method: 'POST', body: JSON.stringify({ event_type: 'send-back', client_payload: { repo, number, reason: text } }) });
  return sent.ok ? { ok: true, message: hidden ? `Sent #${number} back.` : `Sent #${number} back. Claude is on it.` } : refusal(hidden ? repo : SITE, sent);
}
