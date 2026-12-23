import { z } from 'zod';
import type { Card, State } from './card.ts';
import type { Fetcher } from './kv.ts';
import { audience, MAX_FILES, onlyLowered, type Doors } from './audience.ts';
import { onlyAddsTests, TEST_RULES, type FileChange, type TestRules } from './added-tests.ts';
import { recorded, recordedAt, type Proof } from './doubletake.ts';
import { BASELINE, MANIFEST, onlyVersionsMoved, weakenedTests } from '../../scripts/doors.ts';

const SITE = 'CasHil/cashil.dev';
const OWNER = 'CasHil';
const OWN_REPO = new RegExp(`^${OWNER}/(?!\\.\\.?$)[\\w.-]+$`);
const OPEN_PRS = `/search/issues?per_page=100&q=${encodeURIComponent(`is:pr is:open archived:false user:${OWNER}`)}`;
const RANK = ['ready', 'waiting', 'failing'];
const FILMED = new Set([SITE, 'CasHil/informatica', 'CasHil/blog']);
const NO_CLIPS: Proof = { problems: [], none: null, criteria: [], allSame: false };
const UPSTREAM_TIMEOUT_MS = 8000;
const HOME = 'CasHil/home';
const HOME_DOORS = '/contents/tooling/scripts/doors.json?ref=main';
const MUST_PASS: Record<string, string[]> = { [SITE]: ['check', 'doubletake'], [HOME]: ['checks'], 'CasHil/blog': ['checks', 'proof / doubletake'], 'CasHil/informatica': ['checks', 'proof / doubletake'], 'CasHil/olaf-rs': ['check', 'cli', 'no-new-js'] };
const APPROVES = new Set([SITE, HOME]);
const QUALITY_BRANCH = /^quality\//;
const FAILED = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure']);

const pull = z.object({
  number: z.number(),
  body: z.string().nullish(),
  draft: z.boolean().optional(),
  mergeable_state: z.string().optional(),
  requested_reviewers: z.array(z.object({ login: z.string() })).optional(),
  requested_teams: z.array(z.unknown()).optional(),
  head: z.object({ sha: z.string(), ref: z.string(), repo: z.object({ full_name: z.string() }).nullish() }),
  base: z.object({ ref: z.string(), sha: z.string().optional(), repo: z.object({ default_branch: z.string() }).nullish() }).optional(),
});
type Pull = z.infer<typeof pull>;

const runs = z.object({ workflow_runs: z.array(z.object({ id: z.number().optional(), workflow_id: z.number().optional(), status: z.string(), conclusion: z.string().nullable() })).optional() });
const jobList = z.object({ jobs: z.array(z.object({ name: z.string(), conclusion: z.string().nullable() })) });
type Job = z.infer<typeof jobList>['jobs'][number];
type Run = NonNullable<z.infer<typeof runs>['workflow_runs']>[number];
const search = z.object({ items: z.array(z.object({ number: z.number(), repository_url: z.string() })) });
const message = z.object({ message: z.string() });
const numbers = z.array(z.object({ number: z.number() }));
const baselineCounts = z.record(z.string(), z.number());
const doorList = z.object({ doors: z.array(z.string()).min(1), except: z.array(z.string()) });
const contents = z.object({ content: z.string() });
const fileList = z.array(z.object({ filename: z.string(), status: z.string().optional(), previous_filename: z.string().optional(), additions: z.number().optional(), deletions: z.number().optional() }));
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

const failingNow = (pr: Pull, failed: boolean): boolean => failed || longSummary(pr.body) !== null;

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

async function stillFailing(group: Run[], jobsOf: JobsOf): Promise<boolean> {
  if (runFailed(newestOf(group))) return true;
  if (!group.some(runFailed)) return false;
  return [...(await latestJobs(group, jobsOf)).values()].some((conclusion) => FAILED.has(conclusion));
}

async function mustHavePassed(names: string[], list: Run[] | undefined, jobsOf: JobsOf): Promise<boolean> {
  const latest = await Promise.all(byWorkflow(list).map((group) => latestJobs(group, jobsOf)));
  return names.length > 0 && names.every((name) => {
    const found = latest.flatMap((jobs) => jobs.get(name) ?? []);
    return found.length > 0 && found.every((conclusion) => conclusion === 'success');
  });
}

const stillRunning = (list: Run[] | undefined): boolean => byWorkflow(list).some((group) => newestOf(group)?.status !== 'completed');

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
  return byMergeState(waitsForOwner(pr) && !running ? 'clean' : pr.mergeable_state, running);
}

function waitsForOwner(pr: Pull): boolean {
  const [reviewer, ...others] = [...(pr.requested_reviewers ?? []), ...(pr.requested_teams ?? []).map(() => ({ login: null }))];
  return pr.mergeable_state === 'blocked' && reviewer?.login === OWNER && others.length === 0;
}

const WAITING = new Set(['blocked', 'unknown']);

function byMergeState(state: string | undefined, running: boolean): State {
  if (state === 'clean') return 'ready';
  return WAITING.has(state ?? '') || (running && state === 'unstable') ? 'waiting' : 'failing';
}

export function card(repo: string, pr: Pull, proof: Proof | null): Card {
  return {
    repo,
    number: pr.number,
    sha: pr.head.sha,
    onto: stackedOn(pr),
    problems: [...(proof?.problems ?? []), ...[longSummary(pr.body)].filter((p) => p !== null)],
    criteria: proof?.criteria ?? [],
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
        'user-agent': 'cashil-pull-jobs',
        'x-github-api-version': '2022-11-28',
      },
    });
    const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data, needs: response.headers.get('x-accepted-github-permissions') };
  };
}

async function proofOf(repo: string, pr: Pull, fetcher: Fetcher): Promise<Proof | null> {
  if (!FILMED.has(repo)) return NO_CLIPS;
  const response = await fetcher(`${recordedAt(repo, pr.number, pr.head.sha)}/results.json`);
  const data: unknown = response.ok ? await response.json().catch(() => null) : null;
  return recorded(data, pr.head.sha);
}

async function textAt(repo: string, sha: string | undefined, file: string, fetcher: Fetcher): Promise<string | null> {
  if (!sha) return null;
  const response = await fetcher(`https://raw.githubusercontent.com/${repo}/${sha}/${file}`);
  return response.ok ? response.text().catch(() => null) : null;
}

const siteFile = async (sha: string | undefined, file: string, fetcher: Fetcher): Promise<unknown> => parsed((await textAt(SITE, sha, file, fetcher)) ?? '');

interface Compared {
  repo: string;
  pr: Pull;
  files: string[] | null;
}

async function bothSides({ repo, pr, files }: Compared, file: string, fetcher: Fetcher): Promise<[before: unknown, after: unknown]> {
  if (repo !== SITE || !files?.includes(file)) return [null, null];
  return Promise.all([siteFile(pr.base?.sha, file, fetcher), siteFile(pr.head.sha, file, fetcher)]);
}

async function tightened(compared: Compared, fetcher: Fetcher): Promise<boolean> {
  const [before, after] = (await bothSides(compared, BASELINE, fetcher)).map((data) => baselineCounts.safeParse(data).data);
  return before !== undefined && after !== undefined && onlyLowered(before, after);
}

const bumped = async (compared: Compared, fetcher: Fetcher): Promise<boolean> => onlyVersionsMoved(...(await bothSides(compared, MANIFEST, fetcher)));

async function growsTests(rules: TestRules, { repo, pr, change }: { repo: string; pr: Pull; change: FileChange }, fetcher: Fetcher): Promise<boolean> {
  const [before, after] = await Promise.all([pr.base?.sha, pr.head.sha].map((sha) => textAt(repo, sha, change.filename, fetcher)));
  return onlyAddsTests(rules, change, { before: before ?? null, after: after ?? null });
}

async function addsTests({ repo, pr }: Compared, changed: ChangedFiles | null, { unseen, fetcher }: { unseen: boolean; fetcher: Fetcher }): Promise<boolean> {
  const rules = TEST_RULES[repo];
  if (!rules || !changed?.length || !QUALITY_BRANCH.test(pr.head.ref) || (rules.site && !unseen)) return false;
  return (await Promise.all(changed.map((change) => growsTests(rules, { repo, pr, change }, fetcher)))).every(Boolean);
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function homeDoors(api: Api, repo: string): Promise<Doors | null> {
  if (repo !== HOME) return null;
  const file = contents.safeParse((await api(HOME, HOME_DOORS)).data).data;
  return doorList.safeParse(parsed(Buffer.from(file?.content ?? '', 'base64').toString('utf8'))).data ?? null;
}

export async function filesOf(api: Api, repo: string, number: number): Promise<ChangedFiles | null> {
  return fileList.safeParse((await api(repo, `/pulls/${number}/files?per_page=${MAX_FILES}`)).data).data ?? null;
}

export const namesOf = (listed: ChangedFiles | null): string[] | null => (listed ? listed.flatMap((f) => [f.filename, ...(f.previous_filename ? [f.previous_filename] : [])]) : null);

const UNREACHABLE = (): Response => new Response(null, { status: 504 });

function patient(fetcher: Fetcher): Fetcher {
  return (url) => fetcher(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) }).catch(UNREACHABLE);
}

const jobsIn = (api: Api, repo: string): JobsOf => async (id) => jobList.safeParse((await api(repo, `/actions/runs/${id}/jobs?filter=latest&per_page=100`)).data).data?.jobs ?? [];

async function passedHere(api: Api, { repo, sha }: Card): Promise<boolean> {
  const listed = runs.safeParse((await api(repo, `/actions/runs?head_sha=${sha}&per_page=100`)).data).data?.workflow_runs;
  return mustHavePassed(MUST_PASS[repo] ?? [], listed, jobsIn(api, repo));
}

export async function cardFor(api: Api, { repo, number }: Target, fetcher: Fetcher = fetch): Promise<Card | null> {
  if (!OWN_REPO.test(repo)) return null;
  const proofFetch = patient(fetcher);
  const pr = pull.safeParse((await api(repo, `/pulls/${number}`)).data).data;
  if (!pr) return null;
  const [proof, checks, changed] = await Promise.all([
    proofOf(repo, pr, proofFetch),
    api(repo, `/actions/runs?head_sha=${pr.head.sha}&per_page=100`),
    filesOf(api, repo, number),
  ]);
  const jobsOf = jobsIn(api, repo);
  const files = namesOf(changed);
  const workflowRuns = runs.safeParse(checks.data).data?.workflow_runs;
  const compared = { repo, pr, files };
  const unseen = typeof proof?.none === 'string' && proof.allSame;
  const [lowered, versions, doors, tests] = await Promise.all([
    tightened(compared, proofFetch),
    bumped(compared, proofFetch),
    homeDoors(api, repo),
    addsTests(compared, changed, { unseen, fetcher: proofFetch }),
  ]);
  return {
    ...card(repo, pr, proof),
    state: verdict(pr, proof, await checksFailed(workflowRuns, jobsOf), stillRunning(workflowRuns)),
    audience: audience({ repo, files: pr.head.repo?.full_name === repo ? files : null, unseen, tightened: lowered, bumped: versions, weakensTest: weakenedTests(changed ?? []).length > 0, doors, addsTests: tests }),
  };
}

async function openPrs(api: Api): Promise<Target[]> {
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
  if (!pr || pr.head.sha !== sha) return { refused: { ok: false, message: `#${number} got new commits. The next run looks again.` } };
  const state = verdict(pr, await proofOf(repo, pr, fetcher));
  return state === 'ready' ? { pr } : { refused: { ok: false, message: `Not ready to merge: ${state}.` } };
}

export function refusal(repo: string, answer: Answer): Outcome {
  if (answer.status !== 403) return { ok: false, message: message.safeParse(answer.data).data?.message ?? `GitHub answered ${answer.status}` };
  const needs = answer.needs ? ` It needs ${answer.needs.replaceAll(',', ', ')}.` : '';
  return { ok: false, message: `The review token may not write to ${repo}.${needs} Add the repo to REVIEW_GITHUB_TOKEN at github.com/settings/personal-access-tokens.` };
}

async function liftAbove(api: Api, repo: string, pr: Pull): Promise<void> {
  const listed = numbers.safeParse((await api(repo, `/pulls?state=open&per_page=100&base=${encodeURIComponent(pr.head.ref)}`)).data).data ?? [];
  const body = JSON.stringify({ base: pr.base?.ref });
  await Promise.all(listed.map(({ number }) => api(repo, `/pulls/${number}`, { method: 'PATCH', body })));
}

async function approve(api: Api, { repo, number, sha }: Target & { sha: string }): Promise<Outcome | null> {
  if (!APPROVES.has(repo)) return { ok: false, message: `#${number} needs ${OWNER}'s own review.` };
  const review = await api(repo, `/pulls/${number}/reviews`, { method: 'POST', body: JSON.stringify({ commit_id: sha, event: 'APPROVE' }) });
  return review.ok ? null : refusal(repo, review);
}

export async function merge(api: Api, target: Target & { sha: string }, fetcher: Fetcher = fetch): Promise<Outcome> {
  const { repo, number, sha } = target;
  const { pr, refused } = await mergeable(api, target, fetcher);
  if (refused) return refused;
  const onto = stackedOn(pr);
  if (onto) return { ok: false, message: `#${number} sits on ${onto}, not main. Merge the PR below it first.` };
  const unreviewed = waitsForOwner(pr) ? await approve(api, target) : null;
  if (unreviewed) return unreviewed;
  const merged = await api(repo, `/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'merge' }) });
  if (!merged.ok) return refusal(repo, merged);
  await liftAbove(api, repo, pr);
  if (pr.head.repo?.full_name === repo) await api(repo, `/git/refs/heads/${pr.head.ref}`, { method: 'DELETE' });
  return { ok: true, message: `Merged #${number}.` };
}

const mergesNow = (c: Card): boolean => c.state === 'ready' && !c.onto && c.audience === 'auto';

export async function mergeUnreviewed(api: Api, cards: Card[], fetcher: Fetcher = fetch): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  for (const c of cards.filter(mergesNow)) {
    if (await passedHere(api, c)) outcomes.push(await merge(api, { repo: c.repo, number: c.number, sha: c.sha }, fetcher));
  }
  return outcomes;
}
