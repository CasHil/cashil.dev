import { z } from 'zod';
import { digest, type Card, type State } from './card.ts';
import type { Fetcher } from './kv.ts';
import { hasSomethingToCompare } from './compare.ts';
import { audience, MAX_FILES, onlyLowered } from './audience.ts';
import { recorded, recordedAt, type Proof } from './doubletake.ts';
import { ownedIn, type Owned } from './owners.ts';
import { REPOS } from './repos.ts';
import { mixedWorkflows } from './workflows.ts';
import { BASELINE, MANIFEST, onlyVersionsMoved, weakenedTests } from '../../scripts/doors.ts';

export const OWNER = 'CasHil';
export const LEFT_FOR_AGENT = 'needs-agent';
const OWN_REPO = new RegExp(`^${OWNER}/(?!\\.\\.?$)[\\w.-]+$`);
const OPEN_PRS = `/search/issues?per_page=100&q=${encodeURIComponent(`is:pr is:open archived:false user:${OWNER}`)}`;
const RANK = ['ready', 'waiting', 'failing'];
const NO_CLIPS: Proof = { problems: [], none: null, criteria: [], allSame: false, showsNew: false };
const UPSTREAM_TIMEOUT_MS = 8000;
const CODEOWNERS = '/contents/.github/CODEOWNERS';
const FAILED = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

const pull = z.object({
  number: z.number(),
  title: z.string().optional(),
  body: z.string().nullish(),
  draft: z.boolean().optional(),
  changed_files: z.number().optional(),
  mergeable_state: z.string().optional(),
  labels: z.array(z.object({ name: z.string() })).optional(),
  requested_reviewers: z.array(z.object({ login: z.string() })).optional(),
  requested_teams: z.array(z.unknown()).optional(),
  head: z.object({ sha: z.string(), ref: z.string(), repo: z.object({ full_name: z.string() }).nullish() }),
  base: z.object({ ref: z.string(), sha: z.string().optional(), repo: z.object({ default_branch: z.string() }).nullish() }).optional(),
});
type Pull = z.infer<typeof pull>;

const runs = z.object({ workflow_runs: z.array(z.object({ id: z.number().optional(), workflow_id: z.number().optional(), status: z.string(), conclusion: z.string().nullable(), triggering_actor: z.object({ login: z.string() }).nullish() })).optional() });
const checkRuns = z.object({ total_count: z.number(), check_runs: z.array(z.object({ conclusion: z.string().nullable() })) });
const statuses = z.object({ state: z.string(), total_count: z.number() });
const jobList = z.object({ jobs: z.array(z.object({ name: z.string(), conclusion: z.string().nullable() })) });
type Job = z.infer<typeof jobList>['jobs'][number];
type Run = NonNullable<z.infer<typeof runs>['workflow_runs']>[number];
const search = z.object({ items: z.array(z.object({ number: z.number(), repository_url: z.string(), body: z.string().nullish() })) });
const message = z.object({ message: z.string() });
const numbers = z.array(z.object({ number: z.number() }));
const baselineCounts = z.record(z.string(), z.number());
const mergedAs = z.object({ sha: z.string() });
const contents = z.object({ content: z.string() });
const fileList = z.array(z.object({ filename: z.string(), status: z.string().optional(), previous_filename: z.string().optional(), additions: z.number().optional(), deletions: z.number().optional(), changes: z.number().optional(), patch: z.string().optional() }));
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
  sha?: string;
}

export interface Target {
  repo: string;
  number: number;
}

const SUMMARY_WORDS = 50;

function summarySection(body: string | null | undefined): string {
  const match = /^## Summary\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(body ?? '');
  return (match?.[1] ?? '').replace(/<!--[\s\S]*?-->/g, '').trim();
}

export function longSummary(body: string | null | undefined): string | null {
  const words = summarySection(body).replace(/^```[\s\S]*?^```/gm, '').split(/\s+/).filter((w) => /\w/.test(w)).length;
  return words > SUMMARY_WORDS ? `The summary is ${words} words. Keep it to ${SUMMARY_WORDS} (a sketch in a code block doesn't count): a change that needs more to explain is too big for one PR. Split it, or cut the summary.` : null;
}

interface Compared {
  repo: string;
  pr: Pull;
  files: string[] | null;
}

const outsideComments = (text: string): string => text.split('<!--').map((part, i) => (i === 0 ? part : part.split('-->').slice(1).join('-->'))).join('');

const announces = (body: string | null | undefined): boolean => {
  const criteria = outsideComments((body ?? '').split(/^## Criteria\s*$/m)[1] ?? '').split(/^## /m)[0]?.trim() ?? '';
  return criteria !== '' && !/^None\b/.test(criteria);
};

const inConflict = ({ mergeable_state: state }: Pull): boolean => state === 'dirty';

const failingNow = (pr: Pull, failed: boolean): boolean => failed || inConflict(pr) || longSummary(pr.body) !== null;

const runFailed = (run: Run | undefined): boolean => run?.status === 'completed' && FAILED.has(run.conclusion ?? '');

function byWorkflow(list: Run[] | undefined): Run[][] {
  const groups = new Map<number, Run[]>();
  for (const run of list ?? []) groups.set(run.workflow_id ?? 0, [...(groups.get(run.workflow_id ?? 0) ?? []), run]);
  return [...groups.values()].map((group) => group.toSorted((a, b) => (a.id ?? 0) - (b.id ?? 0)));
}

export type JobsOf = (id: number) => Promise<Job[]>;

const newestOf = (group: Run[]): Run | undefined => group.at(-1);

async function latestJobs(group: Run[], jobsOf: JobsOf): Promise<Map<string, string>> {
  const latest = new Map<string, string>();
  for (const jobs of await Promise.all(group.map((run) => jobsOf(run.id ?? 0)))) {
    for (const job of jobs) if (job.conclusion !== 'skipped') latest.set(job.name, job.conclusion ?? 'running');
  }
  return latest;
}

async function stillFailing(group: Run[], jobsOf: JobsOf, counts: (conclusion: string) => boolean): Promise<boolean> {
  if (runFailed(newestOf(group))) return true;
  if (!group.some(runFailed)) return false;
  return [...(await latestJobs(group, jobsOf)).values()].some(counts);
}

async function mustHavePassed(names: string[], list: Run[] | undefined, jobsOf: JobsOf): Promise<boolean> {
  const latest = await Promise.all(byWorkflow(list).map((group) => latestJobs(group, jobsOf)));
  return names.length > 0 && names.every((name) => {
    const found = latest.flatMap((jobs) => jobs.get(name) ?? []);
    return found.length > 0 && found.every((conclusion) => conclusion === 'success');
  });
}

// https://github.blog/changelog/2026-06-11-bot-created-pull-requests-can-run-workflows-if-approved/
const heldByGithub = ({ conclusion, triggering_actor: actor }: Run): boolean => conclusion === 'action_required' && actor?.login === 'github-actions[bot]';
const GREEN = new Set(['success', 'neutral', 'skipped']);

async function nothingElseRed(api: Api, repo: string, sha: string): Promise<boolean> {
  const [checks, status] = await Promise.all([api(repo, `/commits/${sha}/check-runs?per_page=100`), api(repo, `/commits/${sha}/status`)]);
  const listed = checkRuns.safeParse(checks.data).data;
  const older = statuses.safeParse(status.data).data;
  if (!listed || !older || listed.total_count > listed.check_runs.length) return false;
  return listed.check_runs.every(({ conclusion }) => GREEN.has(conclusion ?? '')) && (older.total_count === 0 || older.state === 'success');
}

interface Checked {
  pr: Pull;
  list: Run[] | undefined;
}

const requiredFor = (repo: string, files: string[] | null): string[] => REPOS[repo]?.checks(files ?? []) ?? [];

async function withoutHeld(api: Api, { repo, files }: { repo: string; files: string[] | null }, { pr, list }: Checked): Promise<Checked> {
  if (pr.mergeable_state !== 'unstable' || !list?.some(heldByGithub)) return { pr, list };
  const others = list.filter((run) => !heldByGithub(run));
  const passed = await mustHavePassed(requiredFor(repo, files), others, jobsIn(api, repo)) && await nothingElseRed(api, repo, pr.head.sha);
  return passed ? { pr: { ...pr, mergeable_state: 'clean' }, list: others } : { pr, list };
}

const stillRunning = (list: Run[] | undefined): boolean => byWorkflow(list).some((group) => newestOf(group)?.status !== 'completed');

export async function checksFailed(list: Run[] | undefined, jobsOf: JobsOf, required: string[] = []): Promise<boolean> {
  const passed = (list ?? []).some(({ conclusion }) => conclusion === 'cancelled') && await mustHavePassed(required, list, jobsOf);
  const counts = (conclusion: string): boolean => FAILED.has(conclusion) && !(passed && conclusion === 'cancelled');
  return (await Promise.all(byWorkflow(list).map((group) => stillFailing(group, jobsOf, counts)))).some(Boolean);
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
  return byMergeState(waitsForOwner(pr) && !running ? 'clean' : pr.mergeable_state, running);
}

function waitsForOwner(pr: Pull): boolean {
  const reviewers = [...(pr.requested_reviewers ?? []), ...(pr.requested_teams ?? []).map(() => ({ login: null }))];
  return pr.mergeable_state === 'blocked' && reviewers.every(({ login }) => login === OWNER);
}

const WAITING = new Set(['blocked', 'unknown']);

function byMergeState(state: string | undefined, running: boolean): State {
  if (state === 'clean') return 'ready';
  return WAITING.has(state ?? '') || (running && state === 'unstable') ? 'waiting' : 'failing';
}

export function card({ repo, pr, files }: Compared, proof: Proof | null): Card {
  return {
    repo,
    number: pr.number,
    title: pr.title ?? '',
    files: files ?? [],
    description: digest(pr.body),
    sha: pr.head.sha,
    onto: stackedOn(pr),
    branch: pr.head.ref,
    base: pr.base?.ref,
    problems: [...(proof?.problems ?? []), ...[longSummary(pr.body)].filter((p) => p !== null)],
    needsMain: inConflict(pr),
    leftForAgent: (pr.labels ?? []).some(({ name }) => name === LEFT_FOR_AGENT),
    ownBranch: pr.head.repo?.full_name === repo,
    criteria: proof?.criteria ?? [],
    state: verdict(pr, proof),
    audience: 'casper',
  };
}

type Sleep = (ms: number) => Promise<unknown>;

const TRIES = 3;
const MOMENT_MS = 2_000;
const MINUTE_MS = 60_000;
const pause: Sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const undecided = z.object({ state: z.literal('open'), mergeable_state: z.literal('unknown') });

function busyFor(response: Response, data: unknown): number | null {
  if (response.status >= 500) return MOMENT_MS;
  const limited = response.status === 429 || (response.status === 403 && /rate limit/i.test(message.safeParse(data).data?.message ?? ''));
  return limited ? Math.min(Number(response.headers.get('retry-after') ?? 60) * 1_000, MINUTE_MS) : null;
}

const addressOf = (repo: string, path: string): string => `https://api.github.com${repo ? `/repos/${repo}` : ''}${path}`;

async function call(token: string | undefined, url: string, init: RequestInit, fetcher: Fetcher): Promise<{ answer: Answer; busy: number | null }> {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'cashil-pull-jobs',
      'x-github-api-version': '2022-11-28',
    },
  });
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  return { answer: { ok: response.ok, status: response.status, data, needs: response.headers.get('x-accepted-github-permissions') }, busy: busyFor(response, data) };
}

export function github(token: string | undefined, fetcher: Fetcher = fetch, sleep: Sleep = pause): Api {
  return async function ask(repo, path, init = {}, left = TRIES): Promise<Answer> {
    const { answer, busy } = await call(token, addressOf(repo, path), init, fetcher);
    if (init.method !== undefined && init.method !== 'GET') return answer;
    if (busy === null && (left === 1 || !undecided.safeParse(answer.data).success)) return answer;
    if (left === 1) throw new Error(`GitHub kept answering ${answer.status}, and half an answer could hide a PR.`);
    await sleep(busy ?? MOMENT_MS);
    return ask(repo, path, init, left - 1);
  };
}

async function proofOf({ repo, pr, files }: Compared, fetcher: Fetcher): Promise<Proof | null> {
  if (!REPOS[repo]?.filmed(files ?? [])) return NO_CLIPS;
  const response = await fetcher(`${recordedAt(repo, pr.number, pr.head.sha)}/results.json`);
  const data: unknown = response.ok ? await response.json().catch(() => null) : null;
  return recorded(data, pr.head.sha);
}

async function jsonAt(repo: string, sha: string | undefined, file: string, fetcher: Fetcher): Promise<unknown> {
  if (!sha) return null;
  const response = await fetcher(`https://raw.githubusercontent.com/${repo}/${sha}/${file}`);
  return response.ok ? response.json().catch(() => null) : null;
}

async function bothSides({ repo, pr, files }: Compared, file: string, fetcher: Fetcher): Promise<[before: unknown, after: unknown]> {
  if (!files?.includes(file)) return [null, null];
  return Promise.all([pr.base?.sha, pr.head.sha].map((sha) => jsonAt(repo, sha, file, fetcher))).then(([before, after]) => [before, after]);
}

async function tightened(compared: Compared, fetcher: Fetcher): Promise<boolean> {
  const [before, after] = (await bothSides(compared, BASELINE, fetcher)).map((data) => baselineCounts.safeParse(data).data);
  return before !== undefined && after !== undefined && onlyLowered(before, after);
}

const bumped = async (compared: Compared, fetcher: Fetcher): Promise<boolean> => onlyVersionsMoved(...(await bothSides(compared, MANIFEST, fetcher)));

async function ownedOnMain(api: Api, repo: string): Promise<Owned | null> {
  const file = contents.safeParse((await api(repo, CODEOWNERS)).data).data;
  return file ? ownedIn(Buffer.from(file.content, 'base64').toString('utf8')) : null;
}

export async function filesOf(api: Api, repo: string, number: number): Promise<ChangedFiles | null> {
  return fileList.safeParse((await api(repo, `/pulls/${number}/files?per_page=${MAX_FILES}`)).data).data ?? null;
}

export const namesOf = (listed: ChangedFiles | null): string[] | null => (listed ? listed.flatMap((f) => [f.filename, ...(f.previous_filename ? [f.previous_filename] : [])]) : null);

const UNREACHABLE = (): Response => new Response(null, { status: 504 });

function patient(fetcher: Fetcher): Fetcher {
  return (url) => fetcher(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) }).catch(UNREACHABLE);
}

const runsOn = async (api: Api, repo: string, sha: string): Promise<Run[] | undefined> => runs.safeParse((await api(repo, `/actions/runs?head_sha=${sha}&per_page=100`)).data).data?.workflow_runs;

const jobsIn = (api: Api, repo: string): JobsOf => async (id) => jobList.safeParse((await api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)).data).data?.jobs ?? [];

export async function passedHere(api: Api, { repo, sha, files }: Card): Promise<boolean> {
  return mustHavePassed(requiredFor(repo, files), await runsOn(api, repo, sha), jobsIn(api, repo));
}

export async function cardFor(api: Api, { repo, number }: Target, fetcher: Fetcher = fetch): Promise<Card | null> {
  if (!OWN_REPO.test(repo)) return null;
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  return pr ? unlessMixed(api, pr, await looked(api, { repo, number }, pr, fetcher)) : null;
}

async function unlessMixed(api: Api, pr: Pull, c: Card): Promise<Card> {
  if (c.state !== 'ready' || c.onto) return c;
  const mixed = await mixedWorkflows(api, c.repo, { main: pr.base?.ref ?? 'main', head: c.sha, files: c.files });
  return mixed.length > 0 ? { ...c, state: 'failing', needsMain: true } : c;
}

async function looked(api: Api, { repo, number }: Target, seen: Pull, fetcher: Fetcher): Promise<Card> {
  const proofFetch = patient(fetcher);
  const [checks, changed, owned] = await Promise.all([
    runsOn(api, repo, seen.head.sha),
    filesOf(api, repo, number),
    ownedOnMain(api, repo),
  ]);
  const jobsOf = jobsIn(api, repo);
  const files = namesOf(changed);
  const { pr, list: workflowRuns } = await withoutHeld(api, { repo, files }, { pr: seen, list: checks });
  const compared = { repo, pr, files };
  const [proof, lowered, versions] = await Promise.all([proofOf(compared, proofFetch), tightened(compared, proofFetch), bumped(compared, proofFetch)]);
  const shown = hasSomethingToCompare({ repo, changed, total: pr.changed_files, proof });
  const unseen = typeof proof?.none === 'string' && proof.allSame;
  return {
    ...card(compared, proof),
    state: verdict(pr, proof, await checksFailed(workflowRuns, jobsOf, requiredFor(repo, files)), stillRunning(workflowRuns)),
    audience: audience({ repo, files: pr.head.repo?.full_name === repo ? files : null, shown, unseen, tightened: lowered, bumped: versions, weakensTest: weakenedTests(changed ?? []).length > 0, announced: announces(pr.body), owned }),
  };
}

export async function openPrs(api: Api): Promise<(Target & { body: string })[]> {
  const found = await api('', OPEN_PRS);
  if (!found.ok) throw new Error(`GitHub answered ${found.status} to the PR search`);
  const open = search.parse(found.data).items.map((item) => ({ repo: item.repository_url.split('/repos/')[1] ?? '', number: item.number, body: item.body ?? '' }));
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
  const seen = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!seen || seen.head.sha !== sha) return { refused: { ok: false, message: `#${number} got new commits. The next run looks again.` } };
  const files = namesOf(await filesOf(api, repo, number));
  const { pr } = seen.mergeable_state === 'unstable' ? await withoutHeld(api, { repo, files }, { pr: seen, list: await runsOn(api, repo, sha) }) : { pr: seen };
  const state = verdict(pr, await proofOf({ repo, pr, files }, fetcher));
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export function refusal(repo: string, answer: Answer): Outcome {
  if (answer.status !== 403) return { ok: false, message: message.safeParse(answer.data).data?.message ?? `GitHub answered ${answer.status}` };
  const needs = answer.needs ? ` It needs ${answer.needs.replaceAll(',', ', ')}.` : '';
  const said = message.safeParse(answer.data).data?.message;
  return { ok: false, message: `The review token may not write to ${repo}.${needs} Add the repo to REVIEW_GITHUB_TOKEN at github.com/settings/personal-access-tokens.${said ? ` GitHub said: ${said}` : ''}` };
}

async function liftAbove(api: Api, repo: string, pr: Pull): Promise<void> {
  const listed = numbers.safeParse((await api(repo, `/pulls?state=open&per_page=100&base=${encodeURIComponent(pr.head.ref)}`)).data).data ?? [];
  const body = JSON.stringify({ base: pr.base?.ref });
  const moved = await Promise.all(listed.map(({ number }) => api(repo, `/pulls/${number}`, { method: 'PATCH', body })));
  const refused = moved.find(({ ok }) => !ok);
  if (refused) throw new Error(`GitHub answered ${refused.status} to moving a PR.`);
}

const ALREADY_GONE = 422;

async function tidy(api: Api, repo: string, pr: Pull): Promise<void> {
  await liftAbove(api, repo, pr);
  if (pr.head.repo?.full_name !== repo) return;
  const { ok, status } = await api(repo, `/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  if (!ok && status !== ALREADY_GONE) throw new Error(`GitHub answered ${status} to deleting the branch.`);
}

function leftover(repo: string, { number, head }: Pull): string {
  const branch = head.repo?.full_name === repo ? ', then delete its branch' : '';
  return `Still to do by hand: move the PRs on top of #${number} to the branch it went into${branch}.`;
}

export async function merge(api: Api, target: Target & { sha: string }, fetcher: Fetcher = fetch): Promise<Outcome> {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const onto = stackedOn(pr);
  if (onto) return { ok: false, message: `#${number} sits on ${onto}, not main. Merge the PR below it first.` };
  const review = waitsForOwner(pr) ? await api(repo, `/pulls/${number}/reviews`, { method: 'POST', body: JSON.stringify({ commit_id: sha, event: 'APPROVE' }) }) : null;
  if (review?.ok === false) return refusal(repo, review);
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return refusal(repo, merged);
  const untidy = await tidy(api, repo, pr).then(() => '', (error: unknown) => ` ${leftover(repo, pr)} ${String(error)}`);
  return { ok: true, message: `Merged ${repo}#${number}.${untidy}`, sha: mergedAs.parse(merged.data).sha };
}
