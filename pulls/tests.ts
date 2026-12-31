import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join, matchesGlob } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { rememberedAnswers } from './lib/answers.ts';
import { autofix, GRACE_MS, logTail, nextStep } from './lib/autofix.ts';
import { whyStopped } from './lib/alive.ts';
import { audience, changesChecks, onlyLowered, type Change } from './lib/audience.ts';
import { hasSomethingToCompare, type ChangedFile } from './lib/compare.ts';
import { evening, moreToCome, requestBody } from './lib/evening.ts';
import { reverter } from './lib/git.ts';
import { openNotes } from './lib/notes.ts';
import { decide, describe, readAnswer, readCheck, tell } from './lib/judge.ts';
import { changedLive, livePages, visibleText } from './lib/live.ts';
import { recorded } from './lib/doubletake.ts';
import { fromTheGround } from './lib/stacks.ts';
import { REPOS } from './lib/repos.ts';
import { ownedIn } from './lib/owners.ts';
import { reasonToRun, startNextRun } from './lib/wait.ts';
import { mixedWorkflows, onePerWorkflow } from './lib/workflows.ts';
import { untilSettled } from './lib/settle.ts';
import { lookAfter, watchedMerges, type Watched, type Watching } from './lib/undo.ts';
import { mergeUnreviewed, remember, sorted, type Jobs } from './lib/unreviewed.ts';
import { behindPins, movedPins } from './lib/pins.ts';
import { lastUndos } from './lib/undone.ts';
import { onlyVersionsMoved } from '../scripts/doors.ts';
import { cleanBranches, CLOSED_FOR, finished, type Pulls } from './lib/branches.ts';
import { moveOldClips } from './lib/old-clips.ts';
import { digest, withoutFooter, type Card, type State } from './lib/card.ts';
import { card, cardFor, checksFailed, feed, github, longSummary, merge, refusal, verdict, type Answer, type Api } from './lib/feed.ts';
import { cleanDescriptions } from './lib/footer.ts';
import { kvStore, type Fetcher, type Store } from './lib/kv.ts';
import { numbersOf, readNumbers, readyAt, revertsIn, track, undoneLately, type Merged } from './lib/metrics.ts';
import { learn } from './lib/learn.ts';
import { duration, rowsOf, type Numbers, type Week } from './lib/numbers.ts';
import { latestFrom, pocketIn, type Clock } from './lib/pocket.ts';
import { publish, reportOf } from './lib/report.ts';
import { mergesWidely, WIDELY_UNTIL } from './lib/switch.ts';
import { versionsAt, type Version, type Versions } from './lib/versions.ts';

type Pull = Parameters<typeof verdict>[0];
type Proof = NonNullable<Parameters<typeof verdict>[1]>;
interface Found {
  number: number;
  repository_url: string;
}

const SITE_REPO = 'CasHil/cashil.dev';
const body = '## Summary\n\n<!-- hint -->\nThe copy button says Copied.\n\nMore detail.\n\n## Criteria\n\n1. x';
const judged = (repo: string, number: number, sha: string): Record<string, string> => ({ [`judged:${repo}#${number}@${sha}:${digest(body)}`]: '1@' });
const pr = (extra: Partial<Pull> = {}): Pull => ({
  number: 7,
  body,
  draft: false,
  mergeable_state: 'clean',
  head: { sha: 'abcdef1234', ref: 'feat/copy', repo: { full_name: 'CasHil/cashil.dev' } },
  base: { ref: 'main' },
  ...extra,
});
const GREEN = { check: 'success', doubletake: 'success' };
const held: Proof = { problems: [], none: null, criteria: [{ n: 1, title: 'Copied', ok: true, error: null }], allSame: false, showsNew: true };
const unchanged: Proof = { problems: [], none: 'types only', criteria: [], allSame: true, showsNew: false };

await test('verdict: ready only when clean and every criterion holds', () => {
  assert.equal(verdict(pr(), held), 'ready');
  assert.equal(verdict(pr(), null), 'waiting');
  assert.equal(verdict(pr({ draft: true }), held), 'draft');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), held), 'ready');
  assert.equal(verdict(pr({ mergeable_state: 'unknown' }), held), 'waiting');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held, false, true), 'waiting');
  assert.equal(verdict(pr(), { ...held, problems: ['no criteria'] }), 'failing');
  assert.equal(verdict(pr(), { ...held, criteria: [{ ok: false, error: null }] }), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), null, true), 'failing');
});

const SITE_OWNERS = fs.readFileSync('.github/CODEOWNERS', 'utf8');
const HOME_OWNERS = '/.github/ @CasHil\n/.claude/ @CasHil\nAGENTS.md @CasHil\nCLAUDE.md @CasHil\n/tooling/ @CasHil\n/tooling/evals/\n/tooling/projects/\n/tooling/global-rules/*.test.ts\n';
const BLOG_OWNERS = '/.github/ @CasHil\n/lint/ @CasHil\n/AGENTS.md @CasHil\n/package.json @CasHil\n';
const DOUBLETAKE_OWNERS = ['.github/', 'lint/', 'verify/', 'package.json', 'AGENTS.md'].map((path) => `/${path} @CasHil`).join('\n');
const ownersOf = (repo: string): string => ({ 'CasHil/doubletake': DOUBLETAKE_OWNERS, 'CasHil/cashil.dev': SITE_OWNERS, 'CasHil/home': HOME_OWNERS })[repo] ?? BLOG_OWNERS;
const text64 = (text: string): { content: string } => ({ content: Buffer.from(text).toString('base64') });

const answer = (data: unknown): Answer => ({ ok: true, status: 200, data, needs: null });

const mergedAs = (path: string): Answer => answer({ sha: `m${path.split('/').at(-2) ?? ''}` });

const mainAt = (date: string): object => ({ sha: 'tip', commit: { committer: { date } } });

function usualAnswer(repo: string, path: string): Answer | null {
  if (path === '/commits/HEAD') return answer(mainAt('2026-12-01T00:00:00Z'));
  if (path.startsWith('/actions/runs?head_sha=tip&')) return answer({ workflow_runs: [] });
  if (path === '/contents/.github/CODEOWNERS') return answer(text64(ownersOf(repo)));
  if (repo === 'CasHil/olaf-rs') return answer(pr({ number: 4, head: { sha: 'o', ref: 'fix', repo: { full_name: repo } } }));
  return /\/files\?|^\/pulls\?state=closed/.test(path) ? answer([]) : null;
}

function onBaseOf(path: string, all: Pull[]): Pull[] {
  const base = /[?&]base=([^&]+)/.exec(path)?.[1];
  return all.filter((p) => !base || p.base?.ref === decodeURIComponent(base));
}

function fakeApi(prs: Pull[], homePrs: Pull[] = [], others: Found[] = []): { api: Api; calls: string[] } {
  const items = [
    ...prs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/cashil.dev' })),
    ...homePrs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/home' })),
    ...others,
  ];
  const calls: string[] = [];
  const api: Api = async (repo, path, init = {}) => {
    if (repo === '') {
      calls.push(`GET search`);
      return answer({ items });
    }
    const usual = usualAnswer(repo, path);
    if (usual) return usual;
    calls.push(`${init.method ?? 'GET'} ${repo === 'CasHil/home' ? 'home' : 'site'}${path}`);
    if (path.endsWith('/merge')) return mergedAs(path);
    const open = repo === 'CasHil/home' ? homePrs : prs;
    if (path.startsWith('/pulls?')) return answer(onBaseOf(path, open).map(({ number }) => ({ number })));
    return answer(open.find((p) => path === `/pulls/${p.number}`) ?? {});
  };
  return { api, calls };
}
const looks = (look: string): object => ({ look });
const recordedFrom = ({ problems, none, criteria }: Proof, sha: string, pages: object[] = [looks('same')]): object => ({
  sha, problems, none, pages,
  criteria: criteria.map(({ n = 1, title = '', ok, error }) => ({ n, title, verdict: ok ? 'pass' : 'fail', reason: error })),
});
const shaAt = (url: string): string => (url.split('/').at(-2) ?? '').replace(/^abcdef1$/, 'abcdef1234');
const clips = (results: Proof | null, sha?: string, pages?: object[]): Fetcher => async (url) => {
  if (!results || !url.endsWith('/results.json')) return new Response(null, { status: 404 });
  return Response.json(recordedFrom(results, sha ?? shaAt(url), pages));
};
await test('feed covers both main repos, drops drafts and puts ready PRs first', async () => {
  const home = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const { api } = fakeApi([pr({ number: 1, mergeable_state: 'unknown' }), pr({ number: 2 }), pr({ number: 3, draft: true })], [home]);
  const cards = await feed(api, clips(held));
  assert.deepEqual(cards.map((c) => `${c.repo} ${c.number}`), ['CasHil/cashil.dev 2', 'CasHil/home 9', 'CasHil/cashil.dev 1']);
});

const WORKFLOW = { ci: 1, notify: 2 };
type Job = { name: string; conclusion: string | null };
const runOf = (id: number, workflow: keyof typeof WORKFLOW, conclusion: string | null, status = 'completed') => ({ id, workflow_id: WORKFLOW[workflow], status, conclusion });
const ciRun = (id: number, conclusion: string) => runOf(id, 'ci', conclusion);
const noJobs = async (): Promise<Job[]> => [];

await test('a failed workflow run marks the card failing, not waiting', async () => {
  assert.equal(await checksFailed([runOf(1, 'ci', 'failure'), runOf(2, 'notify', 'skipped')], noJobs), true);
  assert.equal(await checksFailed([runOf(1, 'ci', 'timed_out')], noJobs), true);
  assert.equal(await checksFailed([runOf(1, 'ci', null, 'in_progress'), runOf(2, 'notify', 'success')], noJobs), false);
  assert.equal(await checksFailed([runOf(1, 'ci', 'skipped'), runOf(2, 'notify', 'neutral')], noJobs), false);
  assert.equal(await checksFailed(undefined, noJobs), false);
  const { api, calls } = fakeApi([pr({ mergeable_state: 'unknown' })]);
  const failing: Api = async (repo, path, init) => (path.startsWith('/actions/runs?') ? answer({ workflow_runs: [{ status: 'completed', conclusion: 'failure' }] }) : api(repo, path, init));
  assert.equal((await feed(failing, clips(null)))[0]?.state, 'failing');
  assert.equal((await feed(api, clips(null)))[0]?.state, 'waiting');
  assert.ok(calls.includes('GET site/actions/runs?head_sha=abcdef1234&per_page=100'));
});

await test('a failed job that a later run of the same workflow passed no longer counts', async () => {
  const jobs: Record<number, Job[]> = {
    1: [{ name: 'size', conclusion: 'failure' }, { name: 'check', conclusion: 'success' }],
    2: [{ name: 'size', conclusion: 'success' }, { name: 'check', conclusion: 'skipped' }],
    3: [{ name: 'check', conclusion: 'failure' }],
    4: [{ name: 'check', conclusion: 'skipped' }, { name: 'clips', conclusion: 'cancelled' }],
    5: [{ name: 'clips', conclusion: 'success' }],
  };
  const jobsOf = async (id: number): Promise<Job[]> => jobs[id] ?? [];
  assert.equal(await checksFailed([ciRun(1, 'failure'), ciRun(2, 'success')], jobsOf), false);
  assert.equal(await checksFailed([ciRun(3, 'failure'), ciRun(4, 'success')], jobsOf), true);
  assert.equal(await checksFailed([ciRun(1, 'failure'), ciRun(5, 'success')], jobsOf), true);
  assert.equal(await checksFailed([ciRun(4, 'cancelled'), ciRun(5, 'success')], jobsOf), false);
  assert.equal(await checksFailed([ciRun(2, 'success'), ciRun(4, 'cancelled')], jobsOf), true);
  const rerun = async (id: number): Promise<Job[]> => (id === 6 ? [{ name: 'check', conclusion: null }] : jobsOf(id));
  assert.equal(await checksFailed([ciRun(3, 'failure'), runOf(6, 'ci', null, 'in_progress')], rerun), false);
});

await test('a job cancelled for a newer run is not a failure once the required checks passed, also when it has no job with the same name there', async () => {
  const jobs: Record<number, Job[]> = {
    1: ['check', 'docker', 'wasm-next'].map((name) => ({ name, conclusion: 'cancelled' })),
    2: [{ name: 'docker', conclusion: 'failure' }],
    3: [{ name: 'check', conclusion: 'success' }, { name: 'docker (arm64)', conclusion: 'success' }, { name: 'wasm-next', conclusion: 'skipped' }],
    4: [{ name: 'check', conclusion: 'skipped' }],
  };
  const jobsOf = async (id: number): Promise<Job[]> => jobs[id] ?? [];
  assert.equal(await checksFailed([ciRun(1, 'cancelled'), ciRun(3, 'success')], jobsOf, ['check']), false);
  assert.equal(await checksFailed([ciRun(1, 'cancelled'), ciRun(4, 'success')], jobsOf, ['check']), true, 'nothing checked it');
  assert.equal(await checksFailed([ciRun(1, 'cancelled'), ciRun(2, 'failure'), ciRun(3, 'success')], jobsOf, ['check']), true, 'this one really failed');
  assert.equal(await checksFailed([ciRun(1, 'cancelled'), ciRun(3, 'success')], jobsOf), true, 'nobody says which checks must pass');

  const { api } = fakeApi([pr()]);
  const cancelledFirst = (last: string): Api => async (repo, path, init) => {
    if (path.startsWith('/actions/runs?')) return answer({ workflow_runs: [ciRun(1, 'cancelled'), ciRun(2, 'success')] });
    if (path.startsWith('/actions/runs/1/')) return answer({ jobs: [{ name: 'docker', conclusion: 'cancelled' }] });
    if (path.startsWith('/actions/runs/2/')) return answer({ jobs: [{ name: 'check', conclusion: 'success' }, { name: 'doubletake', conclusion: last }] });
    return api(repo, path, init);
  };
  const stateOf = async (last: string) => (await cardFor(cancelledFirst(last), { repo: 'CasHil/cashil.dev', number: 7 }, clips(null)))?.state;
  assert.notEqual(await stateOf('success'), 'failing');
  assert.equal(await stateOf('skipped'), 'failing');
});

const sevenApi: Api = async (_repo, path) => answer(path === '/pulls/7' ? pr() : {});

await test('a site PR waits for the results of its own commit', async () => {
  const target = { repo: 'CasHil/informatica', number: 7 };
  assert.equal((await cardFor(sevenApi, target, clips(held)))?.state, 'ready');
  assert.equal((await cardFor(sevenApi, target, clips(held, 'abcdef1999')))?.state, 'waiting');
});

const stateReadingFrom = async (place: string): Promise<string | undefined> => {
  const only: Fetcher = async (url) => {
    const there = url === `https://raw.githubusercontent.com/CasHil/informatica/${place}/pr-7/abcdef1/results.json`;
    return there ? Response.json(recordedFrom(held, 'abcdef1234')) : new Response(null, { status: 404 });
  };
  return (await cardFor(sevenApi, { repo: 'CasHil/informatica', number: 7 }, only))?.state;
};

await test('results are read only from the ref of the pull request, not from the old branch with all clips', async () => {
  assert.equal(await stateReadingFrom('refs/doubletake/pr-7'), 'ready');
  assert.equal(await stateReadingFrom('doubletake-clips'), 'waiting');
  assert.equal(await stateReadingFrom('refs/doubletake/pr-8'), 'waiting');
});

const broken: Fetcher = async (url) => (url.endsWith('/results.json') ? Response.json({ criteria: 'nope' }) : new Response(null, { status: 404 }));

await test('a malformed proof file or PR leaves the rest of the feed standing', async () => {
  assert.deepEqual((await feed(fakeApi([pr()]).api, broken)).map((c) => c.state), ['waiting']);
  const { api } = fakeApi([pr({ number: 1 }), pr({ number: 2 })]);
  const odd: Api = async (repo, path, init) => (path === '/pulls/2' ? answer({ number: 2 }) : api(repo, path, init));
  assert.deepEqual((await feed(odd, clips(held))).map((c) => c.number), [1]);
});

await test('home PRs have no clips and are ready when GitHub says clean', async () => {
  const home = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const { api, calls } = fakeApi([], [home]);
  assert.equal((await merge(api, { repo: 'CasHil/home', number: 9, sha: 'h' }, clips(null))).ok, true);
  assert.deepEqual(calls.slice(1), ['PUT home/pulls/9/merge', 'GET home/pulls?state=open&per_page=100&base=kb%2Fx', 'DELETE home/git/refs/heads/kb/x']);
});

await test('the feed lists every open PR in any of Casper\'s repos, and only his', async () => {
  const others: Found[] = [
    { number: 4, repository_url: 'https://api.github.com/repos/CasHil/olaf-rs' },
    { number: 5, repository_url: 'https://api.github.com/repos/someone/else' },
  ];
  const cards = await feed(fakeApi([pr()], [], others).api, clips(held));
  assert.deepEqual(cards.map((c) => `${c.repo} ${c.number} ${c.state}`), ['CasHil/cashil.dev 7 ready', 'CasHil/olaf-rs 4 ready']);
  assert.deepEqual(cards[1]?.criteria, []);
});

await test('only Casper\'s repos can be merged', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.equal((await merge(api, { repo: 'someone/else', number: 7, sha: 'abcdef1234' }, clips(held))).ok, false);
  for (const repo of ['CasHil/../x', 'CasHil/..', 'CasHil/.']) assert.equal((await merge(api, { repo, number: 7, sha: 'abcdef1234' }, clips(held))).ok, false);
  assert.deepEqual(calls, []);
});

await test('merge refuses a PR that changed or is not ready', async () => {
  const site = { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' };
  assert.deepEqual(await merge(fakeApi([pr()]).api, { ...site, sha: 'other' }, clips(held)), { ok: false, message: '#7 got new commits. The next run looks again.' });
  const notReady = fakeApi([pr({ mergeable_state: 'unknown' })]);
  assert.match((await merge(notReady.api, site, clips(held))).message, /waiting/);
  assert.match((await merge(fakeApi([pr()]).api, site, clips(null))).message, /waiting/);
  assert.ok(!notReady.calls.some((c) => c.startsWith('PUT')));
});

await test('merge merges the seen commit and deletes the branch', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.deepEqual(await merge(api, { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' }, clips(held)), { ok: true, message: 'Merged CasHil/cashil.dev#7.', sha: 'm7' });
  assert.deepEqual(calls.slice(1), ['PUT site/pulls/7/merge', 'GET site/pulls?state=open&per_page=100&base=feat%2Fcopy', 'DELETE site/git/refs/heads/feat/copy']);
});

const doors = (...files: string[]): string => execFileSync('node', ['scripts/doors.ts', ...files], { encoding: 'utf8' }).trim();

await test('send back: a fix that touches checks, workflows or the baseline is not pushed', () => {
  assert.equal(doors('src/App.tsx', 'pulls/tests.ts'), '');
  assert.equal(doors('--any-repo', 'package.json', 'Cargo.toml'), '');
  assert.equal(doors('src/App.tsx', '.github/workflows/ci.yml', 'lint/baseline.json', 'doubletake/setup.ts'), '.github/workflows/ci.yml\nlint/baseline.json\ndoubletake/setup.ts');
  assert.equal(doors('--any-repo', 'src/a.ts', 'tooling/hooks/pre.py', 'tooling/scripts/merge_gate.py', 'informatica/baseline.json', '.pre-commit-config.yaml'), 'tooling/hooks/pre.py\ntooling/scripts/merge_gate.py\ninformatica/baseline.json\n.pre-commit-config.yaml');
});

const kvCalls: string[] = [];
async function kvFetch(url: string, init: RequestInit = {}): Promise<Response> {
  kvCalls.push(`${init.method ?? 'GET'} ${url.replace('https://api.cloudflare.com/client/v4/accounts/acc/storage/kv/namespaces', '')}`);
  if (url.endsWith('per_page=100')) return Response.json({ result: [{ title: 'cashil-doubletake', id: 'other' }, { title: 'cashil-pull-jobs', id: 'ns' }] });
  if (url.includes('missing')) return new Response('', { status: 404 });
  if (url.includes('broken')) return new Response('', { status: 403 });
  return new Response('v');
}

await test('kv: finds the namespace by title, reads, writes and fails loudly', async () => {
  const kv = await kvStore({ account: 'acc', token: 't' }, kvFetch);
  assert.equal(await kv.get('fixing:a'), 'v');
  assert.equal(await kv.get('missing'), null);
  await assert.rejects(kv.put('broken', 'x'), /Workers KV put broken: 403/);
  assert.deepEqual(kvCalls, ['GET ?per_page=100', 'GET /ns/values/fixing%3Aa', 'GET /ns/values/missing', 'PUT /ns/values/broken']);
});

void test('a value is saved only when it changed, because the free plan saves 1,000 a day', async () => {
  const saved: string[] = [];
  let full = false;
  const fetcher: Fetcher = async (url, init = {}) => {
    if (url.endsWith('?per_page=100')) return Response.json({ result: [{ title: 'cashil-pull-jobs', id: 'ns' }] });
    if (init.method !== 'PUT') return new Response('old');
    if (full) return new Response('', { status: 429 });
    saved.push(typeof init.body === 'string' ? init.body : '');
    return new Response('');
  };
  const kv = await kvStore({ account: 'acc', token: 't' }, fetcher);
  assert.equal(await kv.get('watched'), 'old');
  for (const text of ['old', 'new', 'new', 'old']) await kv.put('watched', text);
  await kv.put('never read', 'x');
  assert.deepEqual(saved, ['new', 'old', 'x']);
  full = true;
  await assert.rejects(kv.put('watched', 'newer'), /put watched: 429\. The free plan saves 1,000 values a day/);
  full = false;
  await kv.put('watched', 'newer');
  assert.equal(saved.at(-1), 'newer', 'a refused value isn\'t taken for saved');
});

void test('a write the token may not do says which repo and which permission', () => {
  const blocked = refusal('CasHil/blog', { ok: false, status: 403, needs: 'contents=write,pull_requests=write', data: { message: 'Resource not accessible by personal access token' } });
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /may not write to CasHil\/blog\. It needs contents=write, pull_requests=write\..*GitHub said: Resource not accessible/);
  assert.match(refusal('CasHil/blog', { ok: false, status: 403, needs: null, data: null }).message, /^The review token may not write to CasHil\/blog\. Add/);
  assert.equal(refusal('CasHil/blog', { ok: false, status: 405, needs: null, data: { message: 'Pull Request is not mergeable' } }).message, 'Pull Request is not mergeable');
  assert.equal(refusal('CasHil/blog', { ok: false, status: 500, needs: null, data: null }).message, 'GitHub answered 500');
});

const bodyOf = (init: RequestInit): string => (typeof init.body === 'string' ? init.body : '');
const batch = z.object({ batch: z.array(z.object({ sql: z.string(), params: z.array(z.string()) })) });

function fakeCloudflare(old: Record<string, string> = {}) {
  const kv = new Map(Object.entries(old));
  const databases: { name: string; uuid: string }[] = [{ name: 'cashil-pull-jobs-old', uuid: 'other' }];
  const db = new DatabaseSync(':memory:');
  const may = { d1: false, make: true, write: true };
  const kvWrites: string[] = [];
  const kvAnswer = (path: string, init: RequestInit): Response => {
    if (path.endsWith('?per_page=100')) return Response.json({ result: [{ title: 'cashil-pull-jobs', id: 'ns' }] });
    const key = decodeURIComponent(path.split('/values/')[1] ?? '');
    if (init.method !== 'PUT') return kv.has(key) ? new Response(kv.get(key)) : new Response('', { status: 404 });
    kvWrites.push(key);
    kv.set(key, bodyOf(init));
    return new Response('');
  };
  const d1Answer = (path: string, init: RequestInit): Response => {
    if (!may.d1) return Response.json({ success: false, errors: [{ message: 'Authentication error' }] }, { status: 403 });
    if (init.method !== 'POST') return Response.json({ result: databases });
    if (path.endsWith('/d1/database')) {
      if (!may.make) return Response.json({ success: false, errors: [] }, { status: 403 });
      databases.push({ name: z.object({ name: z.string() }).parse(JSON.parse(bodyOf(init))).name, uuid: 'new' });
      return Response.json({ result: { uuid: 'new' } });
    }
    if (!may.write) return Response.json({ success: false, errors: [{ message: 'daily limit exceeded' }] }, { status: 400 });
    assert.ok(path.endsWith('/new/query'));
    const result = batch.parse(JSON.parse(bodyOf(init))).batch.map(({ sql, params }) => ({ success: true, results: db.prepare(sql).all(...params) }));
    return Response.json({ success: true, result });
  };
  const fetcher: Fetcher = async (url, init = {}) => (url.includes('/d1/') ? d1Answer(url, init) : kvAnswer(url, init));
  return { may, kvWrites, db, databases, open: async () => openNotes({ account: 'acc', token: 't' }, fetcher) };
}

await test('the notes stay in KV until the token may use D1, move by themselves, and never fall back to the old ones', async () => {
  const { may, kvWrites, db, databases, open } = fakeCloudflare({ pocket: 'old', 'stops:1': '2' });
  await (await open()).put('pocket', 'newer');
  assert.deepEqual(kvWrites, ['pocket']);

  Object.assign(may, { d1: true, make: false });
  await (await open()).put('pocket', 'newer still');
  assert.deepEqual(kvWrites, ['pocket', 'pocket'], 'reading D1 is not enough');

  may.make = true;
  const moved = await open();
  assert.deepEqual([await moved.get('pocket'), await moved.get('stops:1'), await moved.get('never')], ['newer still', '2', null]);
  await moved.put('pocket', 'newest');
  const again = await open();
  assert.equal(await again.get('pocket'), 'newest');
  assert.deepEqual(kvWrites, ['pocket', 'pocket', 'moved-to-d1'], 'KV is written once more, to mark the move');
  assert.equal(databases.length, 2, 'made once');
  db.exec('DROP TABLE notes');
  assert.equal(await (await open()).get('pocket'), 'newer still', 'a database without its table is repaired');

  may.d1 = false;
  await assert.rejects(open(), /needs Account · D1 · Edit/);
});

await test('a note longer than one row of D1 comes back whole, also after it got shorter, and is written only when it changed', async () => {
  const { may, db, open } = fakeCloudflare();
  may.d1 = true;
  const store = await open();
  const long = `${'x'.repeat(499_999)}😀${'é'.repeat(600_000)}`;
  await store.put('answers', long);
  assert.equal(await (await open()).get('answers'), long);
  const lengths = (): unknown[] => db.prepare('SELECT length(text) AS n FROM notes ORDER BY part').all().map(({ n }) => n);
  assert.deepEqual(lengths(), [499_999, 499_999, 100_002]);
  await store.put('answers', 'short');
  assert.equal(await (await open()).get('answers'), 'short');
  assert.deepEqual(lengths(), [5]);
  await store.put('empty', '');
  assert.equal(await (await open()).get('empty'), '');

  may.write = false;
  await store.put('answers', 'short');
  await assert.rejects(store.put('answers', 'other'), /D1 query: 400 daily limit exceeded/);
  may.write = true;
  await store.put('answers', 'other');
  assert.equal(await (await open()).get('answers'), 'other', 'a refused note isn\'t taken for saved');
});

function memoryStore(entries: Record<string, string> = {}): Store & { data: Map<string, string> } {
  const data = new Map(Object.entries(entries));
  return { data, get: async (k) => data.get(k) ?? null, put: async (k, v) => { data.set(k, v); } };
}

function stackApi(prs: Pull[]): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const api: Api = async (_repo, path, init = {}) => {
    if (path.includes('/files?')) return answer([]);
    calls.push(`${init.method ?? 'GET'} ${path}`);
    if (path.endsWith('/merge')) return mergedAs(path);
    const onBase = /^\/pulls\?.*base=([^&]+)/.exec(path);
    if (onBase) return answer(prs.filter((p) => p.base?.ref === decodeURIComponent(onBase[1] ?? '')).map(({ number }) => ({ number })));
    const one = prs.find((p) => path === `/pulls/${p.number}`);
    if (one && init.method === 'PATCH') one.base = { ref: 'main', repo: { default_branch: 'main' } };
    return answer(one ?? {});
  };
  return { api, calls };
}

const onBranch = (number: number, head: string, base: string, sha = `sha${number}`): Pull => pr({ number, head: { sha, ref: head, repo: { full_name: 'CasHil/cashil.dev' } }, base: { ref: base, repo: { default_branch: 'main' } } });
const site7 = { repo: 'CasHil/cashil.dev', number: 7, sha: 'sha7' };

await test('a stacked PR is never merged into the branch below it, also when nobody needs to see it', async () => {
  const stacked = onBranch(7, 'feat/top', 'feat/low');
  const { api, calls } = stackApi([stacked]);
  const c: Card = { ...card({ repo: SITE_REPO, pr: stacked, files: ['docs/a.md'] }, held), audience: 'auto' };
  assert.deepEqual([c.state, c.onto], ['ready', 'feat/low']);
  assert.deepEqual(await sorted({ api: withJobs(api, GREEN), store: memoryStore(judged(SITE_REPO, 7, 'sha7')) }, [c]), { ask: [], passed: [] });
  assert.deepEqual(await merge(api, site7, clips(held)), { ok: false, message: '#7 sits on feat/low, not main. Merge the PR below it first.' });
  assert.ok(!calls.some((call) => call.startsWith('PUT')));
});

await test('merging the bottom PR moves the PRs above onto main before deleting its branch', async () => {
  const { api, calls } = stackApi([onBranch(6, 'feat/low', 'main'), onBranch(7, 'feat/mid', 'feat/low'), onBranch(9, 'feat/side', 'feat/low')]);
  assert.deepEqual(await merge(api, { ...site7, number: 6, sha: 'sha6' }, clips(held)), { ok: true, message: 'Merged CasHil/cashil.dev#6.', sha: 'm6' });
  assert.deepEqual(calls.filter((c) => !c.startsWith('GET')), ['PUT /pulls/6/merge', 'PATCH /pulls/7', 'PATCH /pulls/9', 'DELETE /git/refs/heads/feat/low']);
});

const answering = (...answers: (Response | Error)[]) => {
  const waited: number[] = [];
  let asked = 0;
  const next = async (): Promise<Response> => {
    asked += 1;
    const given = answers.shift() ?? Response.json({ content: 'x' });
    if (given instanceof Error) throw given;
    return given;
  };
  const ask = github('key', next, (ms) => { waited.push(ms); return Promise.resolve(); });
  return { ask, waited, asked: () => asked };
};
const limited = (headers = {}): Response => Response.json({ message: 'You have exceeded a secondary rate limit.' }, { status: 403, headers });

await test('a branch stays when a PR on top of it could not be moved, because deleting it would close that PR', async () => {
  const { api, calls } = stackApi([onBranch(6, 'feat/low', 'main'), onBranch(7, 'feat/mid', 'feat/low')]);
  const stuck: Api = async (repo, path, init) => (init?.method === 'PATCH' ? { ok: false, status: 502, data: null, needs: null } : api(repo, path, init));
  assert.match((await merge(stuck, { ...site7, number: 6, sha: 'sha6' }, clips(held))).message, /^Merged .*Still to do by hand.*GitHub answered 502 to moving a PR/);
  assert.ok(!calls.some((call) => call.startsWith('DELETE')));
});

const saidWhenDeleting = async (status: number): Promise<string> => {
  const { api } = stackApi([onBranch(6, 'feat/low', 'main')]);
  const refusing: Api = async (repo, path, init) => (init?.method === 'DELETE' ? { ok: false, status, data: null, needs: null } : api(repo, path, init));
  return (await merge(refusing, { ...site7, number: 6, sha: 'sha6' }, clips(held))).message;
};

await test('a branch that could not be deleted is named as left over, one that was already gone is not', async () => {
  assert.match(await saidWhenDeleting(403), /Still to do by hand.*GitHub answered 403 to deleting the branch/);
  assert.equal(await saidWhenDeleting(422), 'Merged CasHil/cashil.dev#6.');
});

await test('a merge counts as merged when GitHub is too busy to tidy up after it, and says what is left to do', async () => {
  const { api, calls } = stackApi([onBranch(6, 'feat/low', 'main')]);
  const { ask } = answering(limited(), limited(), limited());
  const busy: Api = async (repo, path, init) => (path.includes('base=') ? ask(repo, path, init) : api(repo, path, init));
  assert.deepEqual(await merge(busy, { ...site7, number: 6, sha: 'sha6' }, clips(held)), {
    ok: true,
    message: 'Merged CasHil/cashil.dev#6. Still to do by hand: move the PRs on top of #6 to the branch it went into, then delete its branch. Error: GitHub kept answering 403, and half an answer could hide a PR.',
    sha: 'm6',
  });
  assert.ok(!calls.some((call) => call.startsWith('DELETE')));
});

await test('a summary over 50 words fails the card and says why, so a PR stays small enough to read at a glance', () => {
  const long = `## Summary\n\n<!-- a hint that does not count -->\n${'word '.repeat(51)}\n\n## Criteria\n\n${'x '.repeat(300)}`;
  assert.match(longSummary(long) ?? '', /^The summary is 51 words\. Keep it to 50/);
  assert.equal(longSummary(`## Summary\n\n${'word '.repeat(50)}\n\n\`\`\`text\n${'sketch '.repeat(40)}\n\`\`\``), null);
  assert.equal(verdict(pr({ body: long }), held), 'failing');
  assert.equal(verdict(pr(), held), 'ready');
  assert.deepEqual(card({ repo: 'CasHil/home', pr: pr({ body: long }), files: [] }, null).problems, [longSummary(long)]);
});

const audienceIn = (repo: string, files: string[], unseen: boolean, extra: Partial<Change> = {}) => audience({ repo, files, unseen, shown: !unseen && hasSomethingToCompare({ repo, changed: files.map((filename) => ({ filename, changes: 1, patch: '+x' })), total: files.length, proof: null }), owned: ownedIn(ownersOf(repo)), ...extra });
const site = (files: string[], unseen = false, extra: Partial<Change> = {}) => audienceIn('CasHil/cashil.dev', files, unseen, extra);
const blog = (files: string[], unseen = false, extra: Partial<Change> = {}) => audienceIn('CasHil/blog', files, unseen, extra);
const home = (files: string[], extra: Partial<Change> = {}) => audienceIn('CasHil/home', files, false, extra);

await test('what no visitor sees needs no review: tests, tooling that decides nothing, and notes', () => {
  assert.equal(site(['pulls/README.md', 'pulls/tests.ts']), 'auto');
  assert.equal(site(['scripts/stats.ts', 'src/App.test.tsx', 'README.md'], true), 'auto');
  assert.equal(home(['money/banks.md', 'INDEX.md', 'me/voice.md']), 'auto');
  assert.equal(home(['tooling/projects/life-map/README.md', 'tooling/projects/xir-lineage/run.py']), 'auto');
  assert.equal(blog(['test/posts.test.ts', 'README.md'], true), 'auto');
  assert.equal(audienceIn('CasHil/informatica', ['scripts/status.py', 'scripts/vis-test-regels.ts', 'briefs/B.md'], true), 'auto');
  assert.equal(audienceIn('CasHil/olaf-rs', ['rust/olaf/src/reader.rs', 'rust/EXPERIMENTS.md'], false), 'auto');
});

await test('Casper sees what looks different, in every repo', () => {
  for (const file of ['src/components/Hero.tsx', 'public/robots.txt', 'index.html', 'functions/stats.ts', 'scripts/prerender.ts', 'vite.config.ts', 'wrangler.json']) assert.equal(site([file]), 'casper', file);
  assert.equal(site(['src/i18n/career.ts', '.github/workflows/ci.yml']), 'casper');
  assert.equal(blog(['posts/a/post.md']), 'casper');
  assert.equal(audienceIn('CasHil/informatica', ['lessen/B/les.md'], false), 'casper');
  assert.equal(audienceIn('CasHil/olaf-rs', ['README.md'], false), 'casper');
  assert.equal(audienceIn('CasHil/olaf-rs', ['targets/wasm/index.html'], false), 'casper');
});

await test('a change to what decides on merging, the rules, keys or permissions waits for the evening', () => {
  for (const file of ['pulls/run.ts', 'pulls/judge.ts', 'pulls/judge.md', 'pulls/lib/feed.ts', '.github/workflows/ci.yml', 'lint/baseline.json', 'agents/run.ts', 'agents/credit-run.md', 'scripts/check-runs.ts', 'pnpm-workspace.yaml', '.npmrc']) assert.equal(site([file], true), 'evening', file);
  for (const file of ['.github/x', '.claude/x', 'AGENTS.md', 'money/AGENTS.md', 'CLAUDE.md', 'tooling/scripts/check_kb.py', 'tooling/global-rules/rules.md', 'tooling/skills/sources.json']) assert.equal(home([file]), 'evening', file);
  for (const file of ['.github/workflows/publish.yml', 'lint/check.ts', 'package.json']) assert.equal(blog([file], true), 'evening', file);
  assert.equal(home(['me/voice.md'], { owned: null }), 'evening');
  assert.equal(site(['docs/a.md'], true, { weakensTest: true }), 'evening');
});

await test('protected files that decide nothing need the agent only', () => {
  for (const file of ['knip.json', 'stryker.config.json', 'scripts/screenshot.ts', 'LICENSE']) assert.equal(site([file], true), 'auto', file);
  assert.equal(blog(['lint/test/deploy.test.ts', 'lint/README.md'], true), 'auto');
  assert.equal(home(['tooling/global-rules/install.test.ts', 'tooling/global-rules/enforcement.md']), 'auto');
});

await test('code behind a site merges by itself only when the comparison found every page the same', () => {
  const files = ['src/i18n/career.ts', 'package.json', 'pnpm-lock.yaml'];
  assert.equal(site(files, true, { bumped: true }), 'auto');
  assert.equal(site(files, true), 'evening');
  assert.equal(site(files, false, { bumped: true }), 'casper');
  assert.equal(blog(['scripts/hero.ts', 'posts/a/visuals.ts', 'posts/a/proof/README.md', 'posts/a/proof/results.json'], true), 'auto');
  assert.equal(blog(['scripts/hero.ts', 'posts/a/visuals.ts']), 'casper');
});

await test('what the comparison can miss is never left out of sight: it waits for the evening', () => {
  for (const file of ['public/robots.txt', 'index.html', 'functions/stats.ts', 'src/components/layout/Masthead.tsx', 'src/index.css']) assert.equal(site([file], true), 'evening', file);
  assert.equal(site(['src/i18n/career.ts', 'public/robots.txt'], true), 'evening');
  assert.equal(audienceIn('CasHil/informatica', ['lessen/B/dia.md', 'scripts/vis-data.mjs'], true), 'evening');
  assert.equal(home(['tooling/projects/life-map/x.html']), 'evening');
  assert.equal(audienceIn('CasHil/olaf-rs', ['rust/cli/src/main.rs'], false, { announced: true }), 'evening');
});

await test('an unknown repo, and any PR whose files are unknown, waits for Casper', () => {
  assert.equal(audienceIn('CasHil/CasHil', ['README.md'], true), 'casper');
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files: null, shown: null, unseen: true, owned: () => false }), 'casper');
  assert.equal(site([]), 'casper');
  assert.equal(site(Array.from({ length: 100 }, (_, i) => `pulls/x${i}.ts`), true), 'evening', 'too many to tell');
});

const inApp = (repo: string, changed: ChangedFile[], proof: Proof | null = null, total = changed.length) => hasSomethingToCompare({ repo, changed, total, proof });

await test('Doubletake or the evening request, never neither: only what Doubletake can show goes to Doubletake', () => {
  const doc: ChangedFile = { filename: 'README.md', changes: 2, patch: '@@ -1 +1 @@\n-a\n+b' };
  assert.equal(inApp('CasHil/doubletake', [doc]), true);
  assert.equal(inApp('CasHil/doubletake', [doc, { filename: 'action/clip.ts' }]), false);
  assert.equal(inApp('CasHil/doubletake', [{ ...doc, changes: 900 }]), false, 'GitHub cut the diff off');
  assert.equal(inApp('CasHil/doubletake', [doc], null, 2), false, 'a file is missing from the list');
  assert.equal(inApp('CasHil/doubletake', [{ ...doc, filename: 'AGENTS.md' }]), false);
  const empty: ChangedFile = { filename: 'docs/pages/new.md', changes: 0 };
  assert.equal(inApp('CasHil/doubletake', [doc, empty]), false, 'GitHub shows no lines for a new empty file');
  assert.equal(inApp('CasHil/doubletake', [doc, { ...empty, previous_filename: 'docs/pages/old.md' }]), true, 'a file that only moved');
  assert.deepEqual([held, unchanged, null].map((proof) => inApp('CasHil/cashil.dev', [doc], proof)), [true, false, null]);
  const kept = { sha: 's', problems: [], none: null, criteria: [{ n: 1, title: 'T', verdict: 'pass', reason: null, options: { kept: true } }], pages: [{ look: 'same' }] };
  assert.equal(recorded(kept, 's')?.showsNew, false);
  const endsAs = (look: string) => recorded({ ...kept, criteria: kept.criteria.map((criterion) => ({ ...criterion, end: { look } })) }, 's')?.showsNew;
  assert.deepEqual(['same', 'unchecked', 'different'].map(endsAs), [false, false, true], 'a kept criterion that ends with a different picture');
});

const inDoubletake = (...changed: ChangedFile[]) => [held, unchanged, null].map((proof) => inApp('CasHil/doubletake', changed, proof));
const readable = (filename: string): ChangedFile => ({ filename, changes: 2, patch: '@@ -1 +1 @@\n-[a](/old)\n+[a](/new)' });

await test('documentation of Doubletake goes by its clips, also next to code that they leave alone', () => {
  const style = readable('docs/site.css');
  const page = readable('docs/pages/start.md');
  for (const changed of [[style], [page], [style, page, readable('docs/site.test.ts')], ...['keep/write.ts', 'CHANGELOG.md', 'review/server/proof.ts', 'action/record.test.ts'].map((other) => [page, readable(other)])]) assert.deepEqual(inDoubletake(...changed), [true, false, null], JSON.stringify(changed));
  assert.equal(audienceIn('CasHil/doubletake', ['docs/site.css', 'keep/write.ts'], false, { shown: true, announced: true }), 'casper');
  assert.equal(audienceIn('CasHil/doubletake', ['docs/site.css'], true), 'auto', 'every page the same');
  for (const alone of ['docs/deploy.ts', 'docs/site.test.ts']) assert.deepEqual(inDoubletake(readable(alone)), [false, false, false], alone);
});

await test('what Doubletake only puts online with its next version merges by itself, with its documentation', () => {
  for (const file of ['action/record.ts', 'demo/app/page.ts', 'review/app/list.ts', 'docs/deploy.ts']) {
    assert.deepEqual(inDoubletake(readable('docs/pages/start.md'), readable(file)), [false, false, false], file);
    for (const files of [[file], [file, 'docs/pages/start.md', 'docs/images/split.webp']]) {
      assert.equal(audienceIn('CasHil/doubletake', files, false, { shown: false }), 'auto', files.join());
      assert.equal(audienceIn('CasHil/doubletake', files, false, { shown: false, announced: true }), 'auto', files.join());
      assert.equal(audienceIn('CasHil/doubletake', [...files, 'README.md'], false, { shown: false }), 'evening', 'the README is on GitHub at once');
    }
  }
  for (const files of [['keep/write.ts'], ['action/record.ts', 'keep/write.ts']]) assert.equal(audienceIn('CasHil/doubletake', files, false, { shown: false, announced: true }), 'evening', files.join());
  assert.equal(audienceIn('CasHil/doubletake', Array.from({ length: 100 }, (_, i) => `action/x${i}.ts`), false, { shown: false }), 'evening', 'too many to tell');
  assert.equal(audienceIn('CasHil/doubletake', ['action/record.ts'], false, { shown: null }), 'casper', 'the list of files is missing');
});

await test('a change to the checks of Doubletake or a removed test is always asked for, also when its documentation looks different', () => {
  for (const shown of [true, false, null]) {
    for (const file of ['AGENTS.md', 'verify/prompt.md', 'package.json', '.github/workflows/docs.yml', 'lint/no-comments.ts']) assert.equal(audienceIn('CasHil/doubletake', ['docs/pages/start.md', 'action/record.ts', file], false, { shown }), 'evening', `${file} ${shown}`);
    assert.equal(audienceIn('CasHil/doubletake', ['docs/pages/start.md', 'action/record.ts'], false, { shown, weakensTest: true }), 'evening');
  }
});

await test('the README of Doubletake is never filmed and read as text', () => {
  assert.deepEqual(inDoubletake(readable('docs/pages/start.md'), readable('README.md')), [true, true, true]);
  assert.deepEqual(inDoubletake(readable('docs/site.css'), readable('README.md')), [false, false, false]);
});

await test('the text Casper reads in Doubletake is the same here as in the app\'s settings', () => {
  const { show, textProof } = z.object({ show: z.object({ repos: z.array(z.string()) }), textProof: z.record(z.string(), z.array(z.string())) }).parse(JSON.parse(fs.readFileSync(new URL('../doubletake/settings.json', import.meta.url), 'utf8')));
  assert.deepEqual(show.repos.filter((repo) => !REPOS[repo]), [], 'the app shows a repo that no job looks after');
  const paths = ['README.md', 'docs/a.md', 'docs/pages/b.md', 'action/README.md', 'rust/olaf/README.md', 'rust/cli/README.md', 'rust/wasm/README.md', 'me/voice.md'];
  for (const [repo, globs] of Object.entries(textProof)) {
    assert.deepEqual(paths.filter((file) => REPOS[repo]?.text.some((re) => re.test(file))), paths.filter((file) => globs.some((glob) => matchesGlob(file, glob))), repo);
  }
});

await test('owners are read the way GitHub reads them: the last match wins, and a line without an owner frees a file', () => {
  const owned = ownedIn('# checks\n/lint/ @me\n/lint/README.md\n*.toml @me\n/a/**/b.txt @me\n/scripts/* @me\nAGENTS.md @me # everywhere\n');
  for (const file of ['lint/a/b.ts', 'x/y.toml', 'a/b.txt', 'a/c/d/b.txt', 'scripts/x.ts', 'deep/AGENTS.md']) assert.equal(owned(file), true, file);
  for (const file of ['lint/README.md', 'src/lint/a.ts', 'scripts/deep/x.ts', 'aXtoml', 'xAGENTS.md']) assert.equal(owned(file), false, file);
});

function withFiles(api: Api, byNumber: Record<number, string[]>): Api {
  return async (repo, path, init) => {
    const n = /^\/pulls\/(\d+)\/files/.exec(path);
    return n ? answer((byNumber[Number(n[1])] ?? []).map((filename) => ({ filename }))) : api(repo, path, init);
  };
}

await test('the card says who it is for, counting both names of a renamed file', async () => {
  const { api } = fakeApi([pr()]);
  const internal = await cardFor(withFiles(api, { 7: ['pulls/tests.ts'] }), { repo: 'CasHil/cashil.dev', number: 7 }, clips(unchanged));
  assert.equal(internal?.audience, 'auto');
  const renamed: Api = async (repo, path, init) => (path.includes('/files') ? answer([{ filename: 'docs/old.ts', previous_filename: 'public/old.ts' }]) : api(repo, path, init));
  assert.equal((await cardFor(renamed, { repo: 'CasHil/cashil.dev', number: 7 }, clips(unchanged)))?.audience, 'evening');
  assert.equal((await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(unchanged)))?.audience, 'casper');
});

await test('site code counts as unseen only when Doubletake found every page the same and the criteria say None', async () => {
  const { api } = fakeApi([pr()]);
  const code = withFiles(api, { 7: ['src/i18n/career.ts'] });
  const audienceOf = async (proof: Proof, pages: object[], sha?: string) => (await cardFor(code, { repo: 'CasHil/cashil.dev', number: 7 }, clips(proof, sha, pages)))?.audience;
  assert.equal(await audienceOf(unchanged, [looks('same')]), 'auto');
  assert.equal(await audienceOf(unchanged, [looks('same'), looks('different')]), 'casper');
  assert.equal(await audienceOf(unchanged, [looks('same'), looks('unchecked')]), 'evening');
  assert.equal(await audienceOf(unchanged, []), 'evening');
  assert.equal(await audienceOf(unchanged, [looks('same')], 'older'), 'casper');
  assert.equal(await audienceOf(held, [looks('same')]), 'casper');
});

function withJobs(api: Api, jobs: Record<string, string>): Api {
  return async (repo, path, init) => {
    if (path.startsWith('/actions/runs?') && !path.includes('head_sha=tip&')) return answer({ workflow_runs: Object.keys(jobs).length ? [ciRun(1, 'success')] : [] });
    if (path.startsWith('/actions/runs/1/jobs')) return answer({ jobs: Object.entries(jobs).map(([name, conclusion]) => ({ name, conclusion })) });
    return api(repo, path, init);
  };
}

const TODAY = Date.parse('2026-12-24T12:00:00Z');
const LIVE = 'https://casperhildebrand.pages.dev';
const sitemapOf = (...paths: string[]): string => paths.map((path) => `<url><loc>https://cashil.dev${path}</loc></url>`).join('');

function siteFetcher(pages: Record<string, string>, results: Proof | null = held): Fetcher {
  return async (url) => {
    if (url === `${LIVE}/sitemap.xml`) return new Response(sitemapOf(...Object.keys(pages)));
    if (url.startsWith(`${LIVE}/`)) return new Response(pages[url.slice(LIVE.length)] ?? '', { status: url.slice(LIVE.length) in pages ? 200 : 404 });
    return clips(results)(url);
  };
}

interface Guards {
  brake?: object[];
  questions?: object[];
  exam?: object[];
  weekly?: object[];
  open?: object[];
}
const lastRun = (conclusion: string | null, hoursAgo = 24): object => ({ id: 5, status: conclusion ? 'completed' : 'in_progress', conclusion, created_at: new Date(TODAY - hoursAgo * 3_600_000).toISOString() });

function guards({ brake = [], questions = [], exam = [lastRun('success')], weekly = [lastRun('success')], open = [] }: Guards = {}): Api {
  return async (repo, path) => {
    if (path.includes('labels=stop-merging')) return answer(repo === 'CasHil/home' ? brake : []);
    if (path.includes('labels=exam-question')) return answer(repo === 'CasHil/home' ? questions : []);
    if (path.startsWith('/issues?')) return answer(open);
    return answer({ workflow_runs: path.includes('exam.yml') ? exam : weekly });
  };
}

const BEFORE_MERGE: Version = { id: 'old-site', commit: 'before' };
const MERGED: Version = { id: 'new-site', commit: 'merge' };

function pagesShowing(first: Version, { refuses = false } = {}): Versions & { shown: string[] } {
  let live = first;
  const shown: string[] = [];
  return {
    shown,
    live: async () => live,
    show: async (pagesProject, id) => {
      if (refuses) throw new Error('Cloudflare Pages answered 403');
      shown.push(`${pagesProject} ${id}`);
      live = [BEFORE_MERGE, MERGED].find((version) => version.id === id) ?? live;
    },
  };
}

const jobsFor = (api: Api, extra: Partial<Jobs> = {}): Jobs => ({ api, agent: guards(), store: memoryStore(), fetcher: siteFetcher({ '/': 'Home' }), versions: pagesShowing(BEFORE_MERGE), now: TODAY, widely: false, ...extra });

await test('a PR nobody has to see is read by an agent first, and merges only after it passed', async () => {
  const { api, calls } = fakeApi([pr({ number: 1 }), pr({ number: 2 }), pr({ number: 3, mergeable_state: 'unknown' })]);
  const files = withFiles(withJobs(api, GREEN), { 1: ['pulls/tests.ts'], 2: ['src/App.tsx'], 3: ['docs/a.md'] });
  const cards = await feed(files, (url) => clips(url.includes('/pr-2/') ? held : unchanged)(url));
  assert.deepEqual(cards.map((c) => `${c.number} ${c.state} ${c.audience}`), ['1 ready auto', '2 ready casper', '3 waiting auto']);
  const store = memoryStore();
  const first = await sorted({ api: files, store }, cards);
  assert.deepEqual(first, { ask: [{ repo: SITE_REPO, number: 1, sha: 'abcdef1234', description: digest(body) }], passed: [] });
  await remember(store, JSON.stringify({ repo: SITE_REPO, number: 1, sha: 'abcdef1234', description: digest(body), pass: false, at: 1, start: '' }));
  assert.deepEqual(await sorted({ api: files, store }, cards), { ask: [], passed: [] });
  assert.equal((await sorted({ api: files, store }, cards.map((c) => ({ ...c, description: 'rewritten' })))).ask.length, 1, 'a new description is read again');
  await remember(store, JSON.stringify({ repo: SITE_REPO, number: 1, sha: 'abcdef1234', description: digest(body), pass: true, at: 1, start: '' }));
  const { ask, passed } = await sorted({ api: files, store }, cards);
  assert.deepEqual([ask.length, passed.length], [0, 1]);
  const watching: Watched[] = [];
  assert.deepEqual(await mergeUnreviewed(jobsFor(files, { store }), passed, watching), ['Merged CasHil/cashil.dev#1.']);
  assert.deepEqual(calls.filter((c) => c.startsWith('PUT')), ['PUT site/pulls/1/merge']);
  assert.deepEqual(watching.map(({ number, sha, before, liveBefore }) => [number, sha, Object.keys(before), liveBefore]), [[1, 'm1', [`${LIVE}/`], 'old-site']]);
  await assert.rejects(remember(store, '{"pass":true}'));
});

await test('one merge at a time per repo, and none while its live site can not be read', async () => {
  const { api, calls } = fakeApi([pr()]);
  const [c] = await feed(withFiles(withJobs(api, GREEN), { 7: ['docs/a.md'] }), clips(unchanged));
  assert.ok(c);
  const busy: Watched = { repo: SITE_REPO, number: 1, sha: 'x', at: TODAY, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true };
  assert.match((await mergeUnreviewed(jobsFor(api), [c], [busy])).join(), /isn't proven healthy yet/);
  assert.match((await mergeUnreviewed(jobsFor(api, { fetcher: siteFetcher({}) }), [c], [])).join(), /can't be read/);
  const silent: Versions = { ...pagesShowing(BEFORE_MERGE), live: async () => Promise.reject(new Error('503')) };
  assert.match((await mergeUnreviewed(jobsFor(api, { versions: silent }), [c], [])).join(), /can't be read/);
  assert.ok(!calls.some((call) => call.startsWith('PUT')));
});

await test('a merge that fails halfway makes the run fail, and what was said about the merge before it stays', async () => {
  const { api } = fakeApi([pr({ number: 1 }), pr({ number: 2 })]);
  const files = withFiles(withJobs(api, GREEN), { 1: ['docs/a.md'], 2: ['docs/b.md'] });
  const [first, second] = await feed(files, clips(unchanged));
  assert.ok(first && second);
  const busy: Api = async (repo, path, init) => (path === '/pulls/9' ? Promise.reject(new Error('GitHub kept answering 403')) : files(repo, path, init));
  const watching: Watched[] = [];
  const said: string[] = [];
  await assert.rejects(mergeUnreviewed(jobsFor(busy), [first, { ...second, repo: 'CasHil/home', number: 9 }], watching, said), /GitHub kept answering 403/);
  assert.deepEqual(said, ['Merged CasHil/cashil.dev#1.']);
  assert.deepEqual(watching.map(({ number }) => number), [1]);
});

const say = async (repo: string, files: string[], widely: boolean, touchesProtected = false): Promise<string> => {
  const c: Card = { ...card({ repo, pr: pr(), files }, held), audience: 'auto', touchesProtected };
  return (await mergeUnreviewed(jobsFor(fakeApi([pr()]).api, { widely, fetcher: async () => new Response(null, { status: 404 }) }), [c], [])).join('');
};

await test('while the switch is off, nothing new merges by itself: only cashil.dev and home, and no protected file', async () => {
  for (const repo of ['CasHil/blog', 'CasHil/informatica', 'CasHil/olaf-rs', 'CasHil/doubletake']) assert.match(await say(repo, ['test/a.test.ts'], false), /switched off/, repo);
  assert.match(await say(SITE_REPO, ['knip.json'], false), /switched off/);
  assert.doesNotMatch(await say(SITE_REPO, ['docs/a.md'], false), /switched off/);
  assert.doesNotMatch(await say('CasHil/blog', ['test/a.test.ts'], true), /switched off/);
});

await test('while the switch is on, a protected file in another repo still waits for the request', async () => {
  assert.match(await say('CasHil/blog', ['lint/README.md'], true, true), /switched off/);
  assert.match(await say(SITE_REPO, ['knip.json'], true), /switched off/);
});

await test('the switch goes off by itself at its end date', () => {
  const end = Date.parse(WIDELY_UNTIL);
  assert.equal(mergesWidely(end - 1), true);
  assert.equal(mergesWidely(end), false);
});

const issueWith = (text: string, ...labels: string[]): object => ({ title: '', body: text, labels: labels.map((name) => ({ name })) });
const LISTED = 'Run: https://github.com/CasHil/blog/actions/runs/5';

await test('nothing merges by itself while a guard is broken, stale, running or unreadable, or while the brake is on', async () => {
  const why = async (found: Guards, repo = 'CasHil/blog'): Promise<string | null> => whyStopped(guards(found), repo, TODAY);
  assert.equal(await why({}), null);
  assert.match(await why({ brake: [issueWith('')] }) ?? '', /stop-merging/);
  assert.match(await why({ exam: [] }) ?? '', /exam never ran/);
  assert.match(await why({ exam: [lastRun('failure')], open: [issueWith(LISTED)] }) ?? '', /exam did not finish well/);
  assert.match(await why({ exam: [lastRun(null)] }) ?? '', /exam is still running/);
  assert.match(await why({ exam: [lastRun('success', 10 * 24)] }) ?? '', /over nine days old/);
  assert.match(await why({ weekly: [lastRun('failure')] }) ?? '', /mutation run did not finish well/);
  assert.match(await why({ weekly: [lastRun('failure')], open: [issueWith(LISTED, 'crashed')] }) ?? '', /mutation run did not finish well/);
  assert.match(await why({ weekly: [lastRun('cancelled')], open: [issueWith(LISTED)] }) ?? '', /mutation run did not finish well/);
  assert.equal(await why({ weekly: [lastRun('failure')], open: [issueWith(LISTED)] }), null, 'a run that lists what no test caught did its work');
  assert.equal(await why({ weekly: [] }, 'CasHil/home'), null, 'home has no mutation run');
  assert.match(await whyStopped(async () => ({ ok: false, status: 403, data: null, needs: null }), SITE_REPO, TODAY) ?? '', /could not be read/);
});

await test('an undone merge that is not in the exam yet holds up its own repo only', async () => {
  const api = guards({ questions: [{ title: 'Exam question: CasHil/blog#5 was undone' }] });
  assert.match(await whyStopped(api, 'CasHil/blog', TODAY) ?? '', /not in the exam yet/);
  assert.equal(await whyStopped(api, 'CasHil/informatica', TODAY), null);
});

await test('a PR that may merge by itself stays open while the brake is on', async () => {
  const { api, calls } = fakeApi([pr()]);
  const c: Card = { ...card({ repo: SITE_REPO, pr: pr(), files: ['docs/a.md'] }, held), audience: 'auto' };
  assert.match((await mergeUnreviewed(jobsFor(api, { agent: guards({ brake: [issueWith('')] }) }), [c], [])).join(), /#7 waits: an issue in CasHil\/home/);
  assert.deepEqual(calls, []);
});

const asks = (...logins: string[]): Pull => pr({ mergeable_state: 'blocked', requested_reviewers: logins.map((login) => ({ login })) });

async function mergesBy(change: Pull, jobs: Record<string, string> = GREEN): Promise<{ calls: string[]; bodies: unknown[] }> {
  const { api, calls } = fakeApi([change]);
  const internal = withFiles(withJobs(api, jobs), { 7: ['docs/a.md'] });
  const bodies: unknown[] = [];
  const seen: Api = (repo, path, init) => {
    if (path.endsWith('/reviews')) bodies.push(init?.body);
    return internal(repo, path, init);
  };
  const { passed } = await sorted({ api: seen, store: memoryStore(judged(SITE_REPO, 7, 'abcdef1234')) }, await feed(seen, clips(unchanged)));
  await mergeUnreviewed(jobsFor(seen), passed, []);
  return { calls: calls.filter((c) => /^(POST|PUT)/.test(c)), bodies };
}

await test('a PR that needs no look but touches an owned file gets the owner review, on the exact commit, before it merges', async () => {
  const reviewed = { calls: ['POST site/pulls/7/reviews', 'PUT site/pulls/7/merge'], bodies: ['{"commit_id":"abcdef1234","event":"APPROVE"}'] };
  assert.deepEqual(await mergesBy(asks('CasHil')), reviewed);
  assert.deepEqual(await mergesBy(asks()), reviewed);
  for (const change of [asks('someone'), asks('CasHil', 'someone'), { ...asks('CasHil'), requested_teams: [{}] }]) assert.deepEqual((await mergesBy(change)).calls, []);
  assert.equal(verdict(asks('CasHil'), held, false, true), 'waiting');
  assert.equal(verdict(asks('CasHil'), held, true), 'failing');
});

const merges = async (jobs: Record<string, string>): Promise<number> => (await mergesBy(pr(), jobs)).calls.length;

await test('nothing merges by itself unless its main checks ran on this commit and passed', async () => {
  assert.equal(await merges(GREEN), 1);
  assert.equal(await merges({}), 0);
  assert.equal(await merges({ check: 'success' }), 0);
  assert.equal(await merges({ ...GREEN, check: 'skipped' }), 0);
});

await test('the protected files come from the repo\'s own CODEOWNERS on its main branch, and without it nothing merges by itself', async () => {
  const change = pr({ number: 9, body: '## Summary\n\nA note.\n\n## Criteria\n\nNone: a note.', head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const audienceWith = async (file: string, owners: string | null): Promise<string | undefined> => {
    const { api } = fakeApi([], [change]);
    const listed: Api = async (repo, path, init) => (path === '/contents/.github/CODEOWNERS' ? answer(owners === null ? {} : text64(owners)) : withFiles(api, { 9: [file] })(repo, path, init));
    return (await cardFor(listed, { repo: 'CasHil/home', number: 9 }, clips(null)))?.audience;
  };
  assert.equal(await audienceWith('me/voice.md', HOME_OWNERS), 'auto');
  assert.equal(await audienceWith('me/voice.md', '/me/ @CasHil'), 'evening');
  assert.equal(await audienceWith('me/voice.md', null), 'evening');
});

async function audienceOfFile(change: Pull, file: object): Promise<string | undefined> {
  const { api } = fakeApi([change]);
  const listed: Api = async (repo, path, init) => (path.includes('/files') ? answer([file]) : api(repo, path, init));
  return (await cardFor(listed, { repo: 'CasHil/cashil.dev', number: 7 }, clips(unchanged)))?.audience;
}

await test('without a comparison, a description that names what people see keeps the PR from merging by itself', async () => {
  const internal = { repo: 'CasHil/olaf-rs', number: 4 };
  const audienceWith = async (criteria: string): Promise<string | undefined> => {
    const change = pr({ number: 4, body: `## Summary\n\nX.\n\n${criteria}`, head: { sha: 'o', ref: 'fix', repo: { full_name: 'CasHil/olaf-rs' } } });
    const api: Api = async (repo, path) => (path === '/pulls/4' ? answer(change) : answer(path.includes('/files?') ? [{ filename: 'rust/cli/src/main.rs' }] : text64(ownersOf(repo))));
    return (await cardFor(api, internal, clips(null)))?.audience;
  };
  assert.equal(await audienceWith(''), 'auto');
  assert.equal(await audienceWith('## Criteria\n\n<!-- a hint -->\n\nNone: tests only.'), 'auto');
  assert.equal(await audienceWith('## Criteria\n\n<!-- a hint -->\n\n1. **The command prints a table**'), 'evening');
});

await test('a PR from a fork or one that removes tests never merges by itself', async () => {
  const note = { filename: 'docs/a.md', status: 'modified' };
  assert.equal(await audienceOfFile(pr(), note), 'auto');
  assert.equal(await audienceOfFile(pr({ head: { sha: 'abcdef1234', ref: 'x', repo: { full_name: 'someone/cashil.dev' } } }), note), 'casper');
  assert.equal(await audienceOfFile(pr(), { filename: 'src/a.test.ts', status: 'removed' }), 'evening');
  assert.equal(await audienceOfFile(pr(), { filename: 'docs/a.md', previous_filename: 'src/a.test.ts', status: 'renamed' }), 'evening');
  assert.equal(await audienceOfFile(pr(), { filename: 'src/a.test.ts', status: 'modified', additions: 1, deletions: 9 }), 'evening');
  assert.equal(await audienceOfFile(pr(), { filename: 'src/a.test.ts', status: 'modified', additions: 9, deletions: 1 }), 'auto');
});

await test('package.json is no door when only version numbers moved', () => {
  const before = { scripts: { check: 'x' }, dependencies: { react: '^18.2.0' }, devDependencies: { zod: '4.6.7' } };
  assert.equal(onlyVersionsMoved(before, { ...before, devDependencies: { zod: '4.10.0' } }), true);
  assert.equal(onlyVersionsMoved(before, { ...before, devDependencies: { zod: '4.5.9' } }), false);
  assert.equal(onlyVersionsMoved(before, { ...before, scripts: { check: 'y' } }), false);
  assert.equal(onlyVersionsMoved(before, { ...before, dependencies: { react: '^18.2.0', other: '1.0.0' } }), false);
  assert.equal(onlyVersionsMoved(before, { ...before, devDependencies: { zod: 'npm:other@4.6.8' } }), false);
  assert.equal(onlyVersionsMoved(null, null), false);
});

await test('the pull jobs check out only pulls/ and scripts/doors.ts, so doors.ts may import nothing', () => {
  const doorList = fs.readFileSync(new URL('../scripts/doors.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(doorList, /^\s*import\b|\bfrom\s+['"]|import\(/m);
  const workflow = fs.readFileSync(new URL('../.github/workflows/pull-jobs.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^\s+scripts\/doors\.ts$/m);
});

const baselines = (before: unknown, after: unknown): Fetcher => async (url) => {
  if (url.endsWith('/base1/lint/baseline.json')) return Response.json(before);
  if (url.endsWith('/abcdef1234/lint/baseline.json')) return Response.json(after);
  return clips(unchanged)(url);
};

await test('a PR that only lowers the lint baseline may skip review; one that raises or adds a finding may not', async () => {
  assert.equal(onlyLowered({ a: 2, b: 1 }, { a: 1 }), true);
  assert.equal(onlyLowered({ a: 1 }, { a: 2 }), false);
  assert.equal(onlyLowered({ a: 1 }, { a: 1, b: 1 }), false);
  const files = ['pulls/tests.ts', 'lint/baseline.json'];
  assert.equal(site(files, false, { tightened: true }), 'auto');
  assert.equal(site(files), 'evening');
  assert.equal(site([...files, '.oxlintrc.json'], false, { tightened: true }), 'evening');
  const { api } = fakeApi([pr({ base: { ref: 'main', sha: 'base1' } })]);
  const both = withFiles(api, { 7: files });
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(both, target, baselines({ a: 2 }, { a: 1 })))?.audience, 'auto');
  assert.deepEqual([(await cardFor(both, target, baselines({ a: 2 }, { a: 1 })))?.changesChecks, (await cardFor(both, target, baselines({ a: 1 }, { a: 2 })))?.changesChecks], [false, true]);
  assert.equal((await cardFor(both, target, baselines({ a: 1 }, { a: 2 })))?.audience, 'evening');
  const touches = async (file: string): Promise<boolean | undefined> => (await cardFor(withFiles(api, { 7: [file] }), target, baselines({}, {})))?.touchesProtected;
  assert.deepEqual([await touches('knip.json'), await touches('pulls/tests.ts')], [true, false]);
  assert.equal((await cardFor(both, target, baselines('x', { a: 1 })))?.audience, 'evening');
  const { api: noBase } = fakeApi([pr()]);
  assert.equal((await cardFor(withFiles(noBase, { 7: files }), target, baselines({ a: 2 }, { a: 1 })))?.audience, 'evening');
});

await test('a file counts by where it is, not by its name: a config or note with a known name in another folder merges by itself', () => {
  for (const file of ['docs/index.html', 'docs/wrangler.json', 'docs/src/x.ts', 'docs/public/x.png', 'docs/package.json', 'docs/pnpm-lock.yaml', 'docs/vite.config.ts']) assert.equal(site([file]), 'auto', file);
  for (const file of ['src/a.test.ts', 'src/a.test.tsx']) assert.equal(site([file]), 'auto', file);
  for (const file of ['src/setupTests.tsx', 'src/a.test.tsx.snap', 'vite.config.ts', 'wrangler.json']) assert.equal(site([file]), 'casper', file);
  for (const file of ['docs/.github/x', 'docs/tooling/scripts/x.py', 'docs/tooling/projects/x']) assert.equal(home([file]), 'auto', file);
});

await test('an unstable PR waits while a check runs, and fails once none does', async () => {
  const { api } = fakeApi([pr({ mergeable_state: 'unstable' })]);
  const stateWith = async (...list: ReturnType<typeof runOf>[]): Promise<State | undefined> => {
    const checked: Api = async (repo, path, init) => (path.startsWith('/actions/runs?') ? answer({ workflow_runs: list.map((r) => ({ ...r, name: `workflow ${r.workflow_id}` })) }) : api(repo, path, init));
    return (await cardFor(checked, { repo: 'CasHil/cashil.dev', number: 7 }, clips(unchanged)))?.state;
  };
  assert.equal(await stateWith(runOf(1, 'ci', 'success'), runOf(2, 'notify', null, 'in_progress')), 'waiting');
  assert.equal(await stateWith(runOf(1, 'ci', 'success')), 'failing');
});

await test('the card reads the jobs of a rerun from GitHub, so a job that passed the second time is not a failure', async () => {
  const { api } = fakeApi([pr()]);
  const rerun = (second: string): Api => async (repo, path, init) => {
    if (path.startsWith('/actions/runs?')) return answer({ workflow_runs: [ciRun(1, 'failure'), ciRun(2, 'success')] });
    if (path === '/actions/runs/1/jobs?filter=latest&per_page=100') return answer({ jobs: [{ name: 'size', conclusion: 'failure' }] });
    if (path === '/actions/runs/2/jobs?filter=latest&per_page=100') return answer({ jobs: [{ name: 'size', conclusion: second }] });
    return api(repo, path, init);
  };
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(rerun('success'), target, clips(unchanged)))?.state, 'ready');
  assert.equal((await cardFor(rerun('skipped'), target, clips(unchanged)))?.state, 'failing');
});

await test('a merge names the commit that was reviewed; a refused one leaves the branch and the PRs above alone', async () => {
  const { api, calls } = stackApi([onBranch(7, 'feat/low', 'main'), onBranch(8, 'feat/top', 'feat/low')]);
  const bodies: unknown[] = [];
  const refusing: Api = async (repo, path, init = {}) => {
    if (init.method !== 'PUT') return api(repo, path, init);
    bodies.push(init.body);
    return { ok: false, status: 409, data: { message: 'Head branch was modified.' }, needs: null };
  };
  assert.deepEqual(await merge(refusing, site7, clips(unchanged)), { ok: false, message: 'Head branch was modified.' });
  assert.deepEqual(bodies, [JSON.stringify({ sha: 'sha7', merge_method: 'merge' })]);
  assert.deepEqual(calls.filter((c) => !c.startsWith('GET')), []);
});

await test('merging a PR from a fork never deletes a branch here with the same name', async () => {
  for (const repo of [null, { full_name: 'someone/cashil.dev' }]) {
    const { api, calls } = stackApi([{ ...onBranch(7, 'feat/low', 'main'), head: { sha: 'sha7', ref: 'feat/low', repo } }]);
    assert.equal((await merge(api, site7, clips(unchanged))).ok, true);
    assert.ok(!calls.some((c) => c.startsWith('DELETE')));
  }
});

await test('a baseline that can\'t be read on either side never merges by itself', async () => {
  const { api } = fakeApi([pr({ base: { ref: 'main', sha: 'base1' } })]);
  const lint = withFiles(api, { 7: ['lint/baseline.json'] });
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(lint, target, baselines({ a: 1 }, 'x')))?.audience, 'evening');
  assert.equal((await cardFor(lint, target, clips(unchanged)))?.audience, 'evening');
});

const failingCard = (sha = 'sha7'): Card => ({ ...card({ repo: 'CasHil/olaf-rs', pr: pr({ head: { sha, ref: 'feat/x', repo: { full_name: 'CasHil/olaf-rs' } } }), files: [] }, held), state: 'failing' });

function fixApi(isPrivate = false): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const api: Api = async (repo, path, init = {}) => {
    calls.push(`${init.method ?? 'GET'} ${repo}${path}`);
    if (path.startsWith('/actions/runs?')) return answer({ workflow_runs: [{ id: 1, workflow_id: 9, conclusion: 'success' }, { id: 2, workflow_id: 9, conclusion: 'failure' }, { id: 3, workflow_id: 8, conclusion: 'success' }] });
    if (path.endsWith('/jobs?filter=latest&per_page=100')) return answer({ jobs: [{ id: 5, name: 'wasm', conclusion: 'failure' }, { id: 6, name: 'cli', conclusion: 'success' }] });
    if (path === '') return answer({ private: isPrivate });
    return answer(null);
  };
  return { api, calls };
}

const logs: Fetcher = async () => new Response('2026-12-21T14:21:32.46Z setting up\n2026-12-21T14:21:33.00Z error[E0308]: mismatched types\n');

await test('a workflow whose newest run was cancelled is rerun', async () => {
  const { api, calls } = fixApi();
  const cancelled: Api = async (repo, path, init) => (path.startsWith('/actions/runs?') ? answer({ workflow_runs: [{ id: 1, workflow_id: 9, conclusion: 'success' }, { id: 2, workflow_id: 9, conclusion: 'cancelled' }] }) : api(repo, path, init));
  assert.deepEqual(await autofix({ api: cancelled, store: memoryStore(), token: 't', fetcher: logs, now: 0 }, [failingCard()]), ['CasHil/olaf-rs#7: reran 1 failed run(s).']);
  assert.ok(calls.includes('POST CasHil/olaf-rs/actions/runs/2/rerun-failed-jobs'));
});

type Runs = Record<string, string[]>;

function withRuns(api: Api, runs: () => Runs, refuses: (path: string) => boolean): Api {
  return async (repo, path, init) => {
    const found = Object.entries(runs());
    if (path.startsWith('/actions/runs?')) return answer({ workflow_runs: found.map(([conclusion], id) => ({ id, workflow_id: id, conclusion })) });
    const jobs = /^\/actions\/runs\/(\d+)\/jobs/.exec(path);
    if (jobs) return answer({ jobs: (found[Number(jobs[1])]?.[1] ?? []).map((conclusion, id) => ({ id, name: `job ${id}`, conclusion })) });
    if (path.endsWith('/rerun-failed-jobs') && refuses(path)) return { ok: false, status: 403, data: null, needs: 'actions=write' };
    return api(repo, path, init);
  };
}

await test('a rerun GitHub refuses is asked for again every round for half an hour, until it is allowed', async () => {
  let refused = true;
  const api = withRuns(fixApi().api, () => ({ cancelled: ['cancelled'] }), () => refused);
  const kept = memoryStore();
  const at = (now: number): Promise<string[]> => autofix({ api, store: kept, token: 't', fetcher: logs, now }, [failingCard()]);
  const no = ['CasHil/olaf-rs#7: reran 0 failed run(s) (GitHub refused 1 rerun(s): 403, needs actions=write).'];
  assert.deepEqual([await at(0), await at(1)], [no, no]);
  refused = false;
  assert.deepEqual([await at(2), await at(3)], [['CasHil/olaf-rs#7: reran 1 failed run(s).'], []]);
});

await test('only the refused rerun is asked for again, so a run that was rerun and failed again gets no extra chance', async () => {
  const { api, calls } = fixApi();
  const twoRuns = withRuns(api, () => ({ failure: ['failure'], cancelled: ['cancelled'] }), (path) => path.includes('/runs/1/'));
  const kept = memoryStore();
  const said: string[] = [];
  for (const now of [0, 1, 2]) said.push(...await autofix({ api: twoRuns, store: kept, token: 't', fetcher: logs, now }, [failingCard()]));
  assert.equal(calls.filter((call) => call.endsWith('/runs/0/rerun-failed-jobs')).length, 1);
  assert.deepEqual(said.map((line) => /reran \d/.exec(line)?.[0]), ['reran 1', 'reran 0', 'reran 0']);
});

async function reasonAfterTwoFixes(runs: Runs): Promise<string> {
  const kept = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha6', since: 0, fixes: 2, gaveUp: false }) });
  const said: string[] = [];
  for (const now of [0, GRACE_MS]) said.push(...await autofix({ api: withRuns(fixApi().api, () => runs, () => false), store: kept, token: 't', fetcher: logs, now }, [failingCard()]));
  return said.at(-1) ?? '';
}

await test('cancelled checks get the right reason too when both fixes are used up', async () => {
  assert.match(await reasonAfterTwoFixes({ cancelled: ['cancelled'] }), /only have to run again/);
  assert.match(await reasonAfterTwoFixes({ failure: ['failure'] }), /the fixer couldn't solve it/);
});

await test('checks that were only cancelled never go to the fixer: the agent that opened the PR hears they have to run again', async () => {
  const rounds = async (runs: Runs, c = failingCard()): Promise<string> => {
    const { api, calls } = fixApi();
    const kept = memoryStore();
    const said: string[] = [];
    for (const now of [0, GRACE_MS]) said.push(...await autofix({ api: withRuns(api, () => runs, () => true), store: kept, token: 't', fetcher: logs, now }, [c]));
    return `${said.at(-1)} ${calls.some((call) => call.endsWith('/dispatches')) ? 'SENT' : 'KEPT'}`;
  };
  const cancelled = { cancelled: ['success', 'cancelled', 'skipped'] };
  assert.match(await rounds(cancelled), /#7: its checks were cancelled and none failed, so they only have to run again, left for the agent that opened it.*KEPT$/);
  const reallyFailing: [Runs, Card?][] = [
    [{ cancelled: ['cancelled', 'failure'] }],
    [{ ...cancelled, startup_failure: [] }],
    [{}],
    [cancelled, { ...failingCard(), problems: ['The summary is too long.'] }],
    [cancelled, { ...failingCard(), criteria: [{ n: 1, title: 'Menu', ok: false, error: 'no menu' }] }],
  ];
  for (const [runs, c] of reallyFailing) assert.match(await rounds(runs, c), /fix 1 of 2, sent to the fixer.*SENT$/);
});

await test('cancelled checks that ran again on the same commit and really failed still go to the fixer', async () => {
  let runs: Runs = { cancelled: ['cancelled'] };
  const { api } = fixApi();
  const kept = memoryStore();
  const at = (round: number, leftForAgent = false): Promise<string[]> => autofix({ api: withRuns(api, () => runs, () => false), store: kept, token: 't', fetcher: logs, now: round * GRACE_MS }, [{ ...failingCard(), leftForAgent }]);
  await at(0);
  assert.match((await at(1)).join(' '), /only have to run again/);
  assert.deepEqual(await at(2, true), []);
  runs = { failure: ['failure'] };
  assert.deepEqual(await at(3), ['CasHil/olaf-rs#7: fix 1 of 2, sent to the fixer.']);
});

await test('a failing PR is rerun once, then after the grace period sent to the fixer with its failing log lines, and given up after the cap', async () => {
  const kept = memoryStore();
  const { api, calls } = fixApi();
  const c = failingCard();
  const at = (now: number): Promise<string[]> => autofix({ api, store: kept, token: 't', fetcher: logs, now }, [c]);
  assert.deepEqual(await at(0), ['CasHil/olaf-rs#7: reran 1 failed run(s).']);
  assert.ok(calls.includes('POST CasHil/olaf-rs/actions/runs/2/rerun-failed-jobs'));
  assert.deepEqual(await at(GRACE_MS - 1), []);
  assert.deepEqual(await at(GRACE_MS), ['CasHil/olaf-rs#7: fix 1 of 2, sent to the fixer.']);
  const sent = calls.find((k) => k.startsWith('POST CasHil/cashil.dev/dispatches'));
  assert.ok(sent);
  assert.deepEqual(await at(2 * GRACE_MS), ['CasHil/olaf-rs#7: fix 2 of 2, sent to the fixer.']);
  assert.deepEqual(await at(3 * GRACE_MS), ['CasHil/olaf-rs#7: the fixer couldn\'t solve it, left for the agent that opened it, as needs-agent.']);
  assert.deepEqual(calls.slice(-2), ['POST CasHil/olaf-rs/issues/7/labels', 'POST CasHil/olaf-rs/issues/7/comments']);
  assert.deepEqual(await autofix({ api, store: kept, token: 't', now: 4 * GRACE_MS }, [{ ...c, leftForAgent: true }]), []);
});

await test('the fixer gets the failing job and its error lines; a private repo goes to its own fixer; a refused dispatch counts as given up', async () => {
  const bodies: string[] = [];
  const { api } = fixApi();
  const spy: Api = async (repo, path, init = {}) => { if (path === '/dispatches') bodies.push(typeof init.body === 'string' ? init.body : ''); return api(repo, path, init); };
  const kept = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  await autofix({ api: spy, store: kept, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]);
  assert.match(bodies[0] ?? '', /Job \\"wasm\\"[\s\S]*error\[E0308\]: mismatched types/);
  assert.doesNotMatch(bodies[0] ?? '', /Job \\"cli/);
  const hidden = fixApi(true);
  const quiet = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  const said = await autofix({ api: hidden.api, store: quiet, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]);
  assert.deepEqual(said, ['CasHil/olaf-rs#7: fix 1 of 2, sent to its own fixer.']);
  assert.ok(hidden.calls.includes('POST CasHil/olaf-rs/dispatches'));
  assert.ok(!hidden.calls.includes('POST CasHil/cashil.dev/dispatches'));
  const below = fixApi();
  const underOthers: Api = async (repo, path, init) => (path.startsWith('/pulls') ? answer(path.startsWith('/pulls?') ? [{ number: 8 }] : { head: { ref: 'fix' } }) : below.api(repo, path, init));
  const atGrace = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  assert.match((await autofix({ api: underOthers, store: atGrace, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]))[0] ?? '', /others are stacked on it/);
  assert.match((await autofix({ api: underOthers, store: atGrace, token: 't', now: GRACE_MS + 1 }, [failingCard()]))[0] ?? '', /left for the agent that opened it/);
  assert.ok(!below.calls.some((call) => call.endsWith('/dispatches')));
  const declined: Api = async (repo, path, init = {}) => (path === '/dispatches' ? { ok: false, status: 404, data: null, needs: null } : hidden.api(repo, path, init));
  const lost = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  assert.match((await autofix({ api: declined, store: lost, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]))[0] ?? '', /got 404, so it stays failing/);
  assert.match((await autofix({ api: declined, store: lost, token: 't', now: GRACE_MS + 1 }, [failingCard()]))[0] ?? '', /left for the agent that opened it/);
});

await test('only a PR on a branch of the repo itself is rerun, sent to the fixer or labelled', async () => {
  const repo = 'CasHil/olaf-rs';
  const failingFrom = async (from: string | null, state: string): Promise<{ card: Card; calls: string[]; said: string[] }> => {
    const { api, calls } = fixApi();
    const change = pr({ mergeable_state: state, head: { sha: 'sha7', ref: 'fix', repo: from === null ? null : { full_name: from } } });
    const answers: Api = async (target, path, init) => (path === '/pulls/7' ? answer(change) : api(target, path, init));
    const found = await cardFor(answers, { repo, number: 7 }, clips(null));
    assert.ok(found);
    const c: Card = { ...found, state: 'failing' };
    const store = memoryStore();
    const said: string[] = [];
    for (const round of [0, 1, 2, 3]) said.push(...await autofix({ api, store, token: 't', fetcher: logs, now: round * GRACE_MS }, [c]));
    return { card: c, calls: calls.filter((call) => call.startsWith('POST')), said };
  };
  const own = await failingFrom(repo, 'clean');
  assert.equal(own.card.ownBranch, true);
  assert.equal(own.calls.length, 5, 'a rerun, two fixes, the label and its comment');
  for (const from of ['someone/olaf-rs', null]) {
    for (const state of ['clean', 'dirty']) {
      const { card: c, calls, said } = await failingFrom(from, state);
      assert.equal(c.ownBranch, false);
      assert.equal(c.needsMain, state === 'dirty');
      assert.deepEqual([calls, said], [[], []]);
    }
  }
});

await test('a new commit starts over with a rerun but keeps the fix count', () => {
  const old = { sha: 'old', since: 0, fixes: 2, gaveUp: true };
  assert.deepEqual(nextStep(old, 'new', 5), { step: 'rerun', rec: { sha: 'new', since: 5, fixes: 2, gaveUp: false } });
  assert.equal(logTail('2026-12-21T14:21:32.46Z a\n2026-12-21T14:21:33Z b'), 'a\nb');
});

const CLOCK = 1_000_000;
const inGrace = (extra: object = {}): string => JSON.stringify({ sha: 'sha7', since: CLOCK, fixes: 0, gaveUp: false, ...extra });
const FIXING = 'fixing:CasHil/olaf-rs#7';

async function reportFor(c: Card, fetcher: Fetcher): Promise<{ event: string; repo?: string | undefined; number: number; reason: string }> {
  const bodies: string[] = [];
  const { api } = fixApi();
  const spy: Api = async (target, path, init = {}) => { if (path === '/dispatches') bodies.push(typeof init.body === 'string' ? init.body : ''); return api(target, path, init); };
  await autofix({ api: spy, store: memoryStore({ [FIXING]: inGrace() }), token: 't', fetcher, now: CLOCK + GRACE_MS }, [c]);
  const sent = z.object({ event_type: z.string(), client_payload: z.object({ repo: z.string().optional(), number: z.number(), reason: z.string() }) }).parse(JSON.parse(bodies[0] ?? 'null'));
  return { event: sent.event_type, ...sent.client_payload };
}

await test('the fixer is told which PR it is, what doesn\'t hold and why, and nothing about what does', async () => {
  const criteria = [
    { n: 1, title: 'Menu opens', ok: false, error: 'no "Work"' },
    { n: 2, title: 'Menu closes', ok: true, error: null },
    { n: 3, title: 'Menu stays', ok: false, error: null },
  ];
  const { event, repo, number, reason } = await reportFor({ ...failingCard(), problems: ['The summary is 60 words.'], criteria }, logs);
  assert.deepEqual([event, repo, number], ['send-back', 'CasHil/olaf-rs', 7]);
  assert.deepEqual(reason.split('\n\n').slice(2), [
    '- The summary is 60 words.',
    '- Criterion 1 "Menu opens": no "Work"',
    '- Criterion 3 "Menu stays": failed',
    '### Job "wasm"\n```\nsetting up\nerror[E0308]: mismatched types\n```',
  ]);
});

await test('a job log is asked for with the token, and one GitHub refuses is named as not readable', async () => {
  const asked: unknown[] = [];
  const { reason } = await reportFor(failingCard(), async (url, init) => {
    asked.push([url, init?.headers]);
    return new Response('secret page', { status: 403 });
  });
  assert.deepEqual(asked, [['https://api.github.com/repos/CasHil/olaf-rs/actions/jobs/5/logs', { authorization: 'Bearer t' }]]);
  assert.match(reason, /### Job "wasm"\n```\n\(log not readable\)\n```$/);
  assert.doesNotMatch(reason, /secret page/);
});

await test('a long log keeps its last 30 lines and the error lines before them, up to 60 lines and 6000 characters', () => {
  const quiet = Array.from({ length: 100 }, (_, i) => `step ${i}`);
  const kept = logTail(['Error: first', ...quiet].join('\n\n')).split('\n');
  assert.deepEqual([kept.length, kept[0], kept[1], kept.at(-1)], [31, 'Error: first', 'step 70', 'step 99']);
  assert.equal(logTail(Array.from({ length: 100 }, (_, i) => `error ${i}`).join('\n')).split('\n').length, 60);
  assert.equal(logTail(`error ${'x'.repeat(9000)}`).length, 6000);
});

await test('only failing cards are touched, and only the newest run of a workflow is rerun', async () => {
  const calls: string[] = [];
  const runs = [
    { id: 4, workflow_id: 9, conclusion: 'success' },
    { id: 2, workflow_id: 9, conclusion: 'failure' },
    { id: 5, workflow_id: 8, conclusion: 'timed_out' },
    { id: 6, workflow_id: 7, conclusion: 'startup_failure' },
    { id: 7, workflow_id: 6, conclusion: null },
  ];
  const api: Api = async (_repo, path, init = {}) => {
    if (init.method === 'POST') calls.push(path);
    return path.startsWith('/actions/runs?') ? answer({ workflow_runs: runs }) : { ok: path.includes('/5/'), status: 403, data: null, needs: null };
  };
  const cards = [{ ...failingCard(), number: 8, state: 'waiting' as const }, failingCard()];
  assert.deepEqual(await autofix({ api, store: memoryStore(), token: 't', now: CLOCK }, cards), ['CasHil/olaf-rs#7: reran 1 failed run(s) (GitHub refused 1 rerun(s): 403).']);
  assert.deepEqual(calls, ['/actions/runs/5/rerun-failed-jobs', '/actions/runs/6/rerun-failed-jobs']);
});

await test('the comment says the real reason: a fixer that failed, others stacked on the PR, a refused dispatch', async () => {
  const said = async (c: Card, api: Api, now: number, store = memoryStore({ [FIXING]: inGrace() })): Promise<string> => {
    const bodies: string[] = [];
    const spy: Api = async (repo, path, init = {}) => { if (path.endsWith('/comments')) bodies.push(typeof init.body === 'string' ? init.body : ''); return api(repo, path, init); };
    await autofix({ api, agent: spy, store, token: 't', fetcher: logs, now }, [c]);
    await autofix({ api, agent: spy, store, token: 't', fetcher: logs, now: now + 1 }, [c]);
    return bodies.join('|');
  };
  const failed = memoryStore({ [FIXING]: inGrace({ fixes: 2 }) });
  assert.match(await said(failingCard(), fixApi().api, CLOCK + GRACE_MS, failed), /stuck: the fixer couldn't solve it\./);
  const below = fixApi();
  const underOthers: Api = async (repo, path, init) => (path.startsWith('/pulls') ? answer(path.startsWith('/pulls?') ? [{ number: 8 }] : { head: { ref: 'fix' } }) : below.api(repo, path, init));
  const stacked = await said(failingCard(), underOthers, CLOCK + GRACE_MS);
  assert.match(stacked, /stuck: others are stacked on it, so a fix has to be merged up through each of them/);
  assert.doesNotMatch(stacked, /couldn't solve/);
  const declined: Api = async (repo, path, init) => (path === '/dispatches' ? { ok: false, status: 404, data: null, needs: null } : fixApi().api(repo, path, init));
  assert.match(await said(failingCard(), declined, CLOCK + GRACE_MS), /stuck: the fixer could not be reached: GitHub answered 404\./);
});

await test('the wait counts from the rerun, and a fix that could not be sent doesn\'t count as one', async () => {
  const { api } = fixApi(true);
  const refusing: Api = async (repo, path, init) => (path === '/dispatches' ? { ok: false, status: 500, data: null, needs: null } : api(repo, path, init));
  const kept = memoryStore({ [FIXING]: inGrace({ fixes: 1 }) });
  const at = (now: number): Promise<string[]> => autofix({ api: refusing, store: kept, token: 't', fetcher: logs, now }, [failingCard()]);
  assert.deepEqual(await at(CLOCK + GRACE_MS - 1), []);
  assert.equal((await at(CLOCK + GRACE_MS)).length, 1);
  assert.deepEqual(JSON.parse(kept.data.get(FIXING) ?? ''), { sha: 'sha7', since: CLOCK + GRACE_MS, fixes: 1, refused: [], gaveUp: true, why: 'its own fixer could not be reached: GitHub answered 500' });
  assert.equal(GRACE_MS, 1_800_000);
});

await test('a repo that doesn\'t say it is public counts as private, so its log never reaches the public fixer', async () => {
  const { api, calls } = fixApi();
  const silent: Api = async (repo, path, init) => (path === '' ? answer(null) : api(repo, path, init));
  await autofix({ api: silent, store: memoryStore({ [FIXING]: inGrace() }), token: 't', fetcher: logs, now: CLOCK + GRACE_MS }, [failingCard()]);
  assert.deepEqual(calls.filter((c) => c.endsWith('/dispatches')), ['POST CasHil/olaf-rs/dispatches']);
});

const step = (text: string): string => `1. **Menu**\n   Given /\n   - ${text}`;
const given = (line: string): string => `1. **Menu**\n   ${line}\n   - Then see "Work"`;

void test('the PR description check agents run before posting agrees with the pull jobs and knows broken criteria', async () => {
  const { summaryWords, criteriaProblems } = await import('../.github/scripts/pr-body.ts');
  const page = '1. **Menu**\n   Given / (phone)\n   - When click "Menu"\n   - Then see "Work"';
  const summaries = [
    `## Summary\n\n${'word '.repeat(50)}`,
    `## Summary\n\n${'word '.repeat(51)}`,
    `## Summary\n\nShort.\n\n\`\`\`\n${'sketch '.repeat(60)}\n\`\`\`\n<!-- ${'hidden '.repeat(60)} -->`,
  ];
  for (const description of summaries) assert.equal(summaryWords(description) > 50, longSummary(description) !== null, description);
  const problems = (section: string): number => criteriaProblems(`## Criteria\n\n${section}`).length;
  assert.deepEqual([page, 'None: CI only.'].map(problems), [0, 0]);
  assert.deepEqual(['Some text.', '1. **Menu**\n   - When click "Menu"', '1. **Menu**\n   Given /\n   - When tap "Menu"', [page, page, page, page].join('\n')].map(problems), [1, 1, 1, 1]);
  const four = [page, page, page, page].join('\n');
  const read = [given('Given / (dark, phone, kept)'), given('Page: /work (pt-BR)'), step('not see "Work"'), step('wait 500ms'), step('choose "Large" from "Size"'), step('But not see "Work"'), given('Given `/wiki/Tea_(drink)` (phone)'), `${four}\n<!-- doubletake: allow-more -->`];
  const unreadable = [given('Given / (tablet)'), given('Given work'), given('Given https://cashil.dev/'), given('Given //cashil.dev'), step('click Menu'), step('type "a"'), step('wait long'),
    given('Given /pricing(phone)'), given('Given /\n   Given /work'), step('click "+" 3 times'), step('see no "Error"'), `${page}\n   Then see "Work"`, `${page}\n\nNone: CI only.`, `${page}\n\n## Criteria\n\nNone: CI only.`, 'None: <why nothing a visitor sees changes>'];
  assert.deepEqual(read.map(problems), read.map(() => 0), 'Doubletake reads these');
  assert.deepEqual(unreadable.map(problems), unreadable.map(() => 1), 'Doubletake refuses these');
});

void test('the PR description check wants to know who looked at a change visitors see', async () => {
  const { freshEyesProblems } = await import('../.github/scripts/pr-body.ts');
  const saying = (evidence: string, criteria = step('see "Work"')): number => freshEyesProblems(`## Criteria\n\n${criteria}\n\n## Evidence\n\n${evidence}\n`).length;
  const looked = '**Fresh eyes:** ready. Opened the menu on a phone, nothing found.';
  const unread = ['CI comments the views.', '**Fresh eyes:** looks good', '**Fresh eyes:** ready. Looks good.', '**Fresh eyes:** not yet: the menu opens late on a phone.', '**Fresh eyes:** ready. <what was looked at, what it found, what changed>', `<!-- ${looked} -->`];
  assert.deepEqual(unread.map((evidence) => saying(evidence)), unread.map(() => 1));
  assert.deepEqual([saying(looked), saying(`- ${looked}`), saying('Tests pass.', 'None: CI only.')], [0, 0, 0]);
});

void test('a fix after a send back keeps its new description, although nobody could look at the page yet', () => {
  const workflow = fs.readFileSync(new URL('../.github/workflows/send-back.yml', import.meta.url), 'utf8');
  const flags = /! node "\$RUNNER_TEMP\/pr-body\.ts"((?: --\S+)*) /.exec(workflow)?.[1]?.trim().split(' ') ?? [];
  const description = `## Summary\n\nMenu.\n\n## Criteria\n\n${step('see "Work"')}\n\n## Evidence\n\nThe clip.\n\n## Merge Danger\n\nNone.\n`;
  const script = new URL('../.github/scripts/pr-body.ts', import.meta.url).pathname;
  const check = (...options: string[]): number | null => spawnSync(process.execPath, [script, '--criteria', ...options, '-'], { input: description }).status;
  assert.deepEqual([check(), check(...flags)], [1, 0]);
});

void test('a pull request can open before anyone has looked, and its own check still asks who did', () => {
  const root = new URL('..', import.meta.url).pathname;
  const script = join(root, '.github/scripts/pr-body.ts');
  const dir = fs.mkdtempSync(join(tmpdir(), 'pr-body-'));
  const [file, event] = [join(dir, 'body.md'), join(dir, 'event.json')];
  const description = `## Summary\n\nMenu.\n\n## Criteria\n\n${step('see "Work"')}\n\n## Evidence\n\nThe clip.\n\n## Merge Danger\n\nNone.\n`;
  fs.writeFileSync(event, JSON.stringify({ pull_request: { body: description } }));
  const open = (written: string): number | null => {
    fs.writeFileSync(file, written);
    const input = JSON.stringify({ tool_name: 'Bash', tool_input: { command: `gh pr create --body-file ${file}` }, cwd: root });
    return spawnSync(process.execPath, [script, '--hook'], { input }).status;
  };
  assert.deepEqual([open(description), open(description.replace('see "Work"', 'look at "Work"'))], [0, 2]);
  const inCi = spawnSync(process.execPath, [script, '--event'], { cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_PATH: event } });
  assert.equal(inCi.status, 1);
  assert.match(inCi.stderr, /called it ready yet/);
});

void test('a fix after a send back takes the old look out of the description, also when the new description is refused', () => {
  const workflow = fs.readFileSync(new URL('../.github/workflows/send-back.yml', import.meta.url), 'utf8');
  const [script = ''] = /a_look=[\s\S]*?\n {10}describe\(\) \{[\s\S]*?\n {10}\}\n/.exec(workflow) ?? [];
  const forget = /^ {10}(old_look="\/.*")\n {10}describe$/m.exec(workflow)?.[1] ?? '';
  assert.ok(forget, 'the push path sets old_look right before describe');
  const [onlyWords = ''] = /if look_changed.*/.exec(workflow) ?? [];
  const look = '- **Fresh eyes:** ready. Opened the menu on a phone, nothing found.\n';
  const after = (written: string, pushed: boolean, accepted: boolean): string => {
    const dir = fs.mkdtempSync(join(tmpdir(), 'send-back-'));
    fs.mkdirSync(join(dir, 'pr'));
    fs.writeFileSync(join(dir, 'description-before.md'), `Old.\n${look}`);
    fs.writeFileSync(join(dir, 'pr/description.md'), written);
    const stubs = `curl() { :; }; node() { ${String(accepted)}; }; quotes() { false; }; edit() { cat "$1"; }`;
    return spawnSync('bash', ['-c', `${stubs}\n${script}\n${pushed ? forget : onlyWords}\ndescribe`], { encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: dir } }).stdout;
  };
  assert.equal(after(`New.\n${look}`, true, true), 'New.\n');
  assert.equal(after(`Old.\n${look}`, true, true), 'Old.\n');
  assert.match(after(`New.\n${look}`, true, false), /^::warning::.*\nOld\.\n$/);
  assert.equal(after(`Old.\n${look}`, false, true), '');
  assert.equal(after(`New.\n${look}`, false, true), `New.\n${look}`);
  assert.equal(after('New.\n**Fresh eyes:** ready. Everything is fine on a phone now.\n', false, true), 'New.\n');
});

void test('the merge gate counts only the newest run of each check, so a description fixed by an edit unblocks it', async () => {
  const { latestRuns } = await import('../scripts/check-runs.ts');
  const runs = [
    { id: 1, name: 'description', conclusion: 'failure' },
    { id: 3, name: 'description', conclusion: 'success' },
    { id: 2, name: 'check', conclusion: 'success' },
  ];
  assert.deepEqual(latestRuns(runs).map((r) => r.id), [3, 2]);
});

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const NOON = Date.parse('2026-12-22T12:00:00Z');

const mergedPr = (number: number, extra: Partial<Merged> = {}): Merged => ({
  repo: SITE_REPO, number, audience: 'casper', created: NOON - DAY - 20 * MIN, ready: NOON - DAY - 10 * MIN, merged: NOON - DAY, shas: [`${number}`.repeat(40)], reverts: [], ...extra,
});

function metricsStore(saved?: string): { get: (key: string) => Promise<string | null>; put: (key: string, value: string) => Promise<void> } {
  const data = new Map<string, string>(saved ? [['metrics', saved]] : []);
  return { get: (key) => Promise.resolve(data.get(key) ?? null), put: (key, value) => { data.set(key, value); return Promise.resolve(); } };
}

const iso = (at: number): string => new Date(at).toISOString();

interface Fake {
  file: string;
  body?: string;
}

function fakeGithub(prs: Record<number, Fake>, unreachable: number[] = []): Api {
  const replyTo = (path: string): unknown => {
    if (path.startsWith('/search')) return { items: Object.keys(prs).map((n) => ({ number: Number(n), repository_url: `https://api.github.com/repos/${SITE_REPO}` })) };
    if (path.startsWith('/actions/runs')) return { workflow_runs: [{ status: 'completed', updated_at: iso(NOON - DAY - 5 * MIN) }, { status: 'completed', updated_at: iso(NOON) }, { status: 'in_progress', updated_at: iso(NOON - DAY - MIN) }] };
    const [, id, section] = /^\/pulls\/(\d+)(?:\/(\w+))?/.exec(path) ?? [];
    const found = prs[Number(id)];
    if (!found || unreachable.includes(Number(id))) return null;
    if (section === 'files') return [{ filename: found.file }];
    if (section === 'commits') return [{ sha: `${id}a`.repeat(20), commit: { message: 'Work' } }];
    return { title: 'A PR', body: found.body ?? null, created_at: iso(NOON - DAY - 25 * MIN), merged_at: iso(NOON - DAY), merge_commit_sha: `${id}b`.repeat(20), head: { sha: 'head' } };
  };
  return (_repo, path) => Promise.resolve({ ok: true, status: 200, data: replyTo(path), needs: null });
}

void test('a PR is ready when its last check before the merge finished, or when it opened', () => {
  assert.equal(readyAt(10, 50, [20, 40, 60]), 40);
  assert.equal(readyAt(10, 50, [60]), 10);
  assert.equal(readyAt(30, 50, [20]), 30);
});

void test('reverts are read from GitHub revert PRs and from git revert commits, not from prose', () => {
  assert.deepEqual(revertsIn(SITE_REPO, ['Reverts CasHil/home#12', 'Reverts #7']), ['CasHil/home#12', `${SITE_REPO}#7`]);
  assert.deepEqual(revertsIn(SITE_REPO, ['Revert "Menu"\n\nThis reverts commit abcdef1234, reversing\nchanges']), ['abcdef1234']);
  assert.deepEqual(revertsIn(SITE_REPO, ['Two-way door: reverting this PR is easy.']), []);
});

void test('PRs that needed Casper are timed apart from the ones that merged without him', () => {
  const { now, before } = numbersOf([
    mergedPr(1),
    mergedPr(2, { ready: NOON - DAY - 2 * MIN }),
    mergedPr(3, { ready: NOON - DAY - 20 * MIN }),
    mergedPr(4, { audience: 'auto', ready: NOON - DAY - MIN }),
    mergedPr(5, { created: NOON - 9 * DAY, ready: NOON - 8 * DAY - 30 * MIN, merged: NOON - 8 * DAY }),
  ], NOON);
  assert.deepEqual(now, { needed: 3, merged: 4, reverted: 0, typical: 10 * MIN, slowest: 20 * MIN, unattended: MIN, share: 32 / 60 });
  assert.equal(before.typical, 30 * MIN);
  assert.equal(before.unattended, null);
});

const revertedBy = (reverts: string[]): number => numbersOf([mergedPr(1), mergedPr(2, { reverts })], NOON).now.reverted;

void test('a revert by PR number or by commit counts against the PR it undoes, never the reverting PR', () => {
  assert.equal(revertedBy([`${SITE_REPO}#1`]), 1);
  assert.equal(revertedBy(['1111111']), 1);
  assert.equal(revertedBy(['2222222']), 0);
  assert.equal(revertedBy(['CasHil/home#1']), 0);
});

void test('track measures each merged PR once and keeps the audience seen while it was open', async () => {
  const kv = metricsStore(JSON.stringify({ at: 0, merged: [mergedPr(9, { merged: NOON - 15 * DAY })], open: { [`${SITE_REPO}#1`]: 'auto' } }));
  const prs = { 1: { file: 'src/a.ts' }, 2: { file: 'src/a.ts' }, 3: { file: 'pulls/a.ts', body: `Reverts ${SITE_REPO}#2` } };
  assert.equal(await track(fakeGithub(prs), kv, [], NOON), 'Numbers updated: 3 of 3 newly merged PRs measured.');
  const found = await readNumbers(kv);
  assert.deepEqual(found?.now, { needed: 1, merged: 3, reverted: 1, typical: 5 * MIN, slowest: 5 * MIN, unattended: 5 * MIN, share: 0.2 });
  assert.equal(found?.before.merged, 0);
  const later = fakeGithub(prs, [1, 2, 3]);
  assert.equal(await track(later, kv, [], NOON), 'Numbers updated: 0 of 0 newly merged PRs measured.');
  assert.deepEqual(await readNumbers(kv), found);
});

void test('a merge that was undone by hand in the last day is learned from only when the agent had passed the commit that merged', async () => {
  const undoing = async (read: { sha: string; pass: boolean }[], merged = NOON): Promise<string[]> => {
    const all = [mergedPr(1, { shas: ['older', 'head', 'mergedsha'] }), mergedPr(2, { reverts: [`${SITE_REPO}#1`], merged })];
    const store = memoryStore({ metrics: JSON.stringify({ at: NOON, merged: all, open: {} }) });
    for (const one of read) await remember(store, JSON.stringify({ repo: SITE_REPO, number: 1, description: 'd', at: 1, start: '', ...one }));
    return (await undoneLately(store, NOON)).map(({ number, sha }) => `${number} ${sha}`);
  };
  const passed = { sha: 'head', pass: true };
  assert.deepEqual(await undoing([passed]), ['1 mergedsha']);
  assert.deepEqual(await undoing([]), [], 'never read');
  assert.deepEqual(await undoing([{ sha: 'older', pass: true }]), [], 'read before the last commit');
  assert.deepEqual(await undoing([passed, { sha: 'head', pass: false }]), [], 'stopped at the last read');
  assert.deepEqual(await undoing([passed], NOON - 2 * DAY), []);
  assert.deepEqual(await undoneLately(metricsStore(), NOON), []);
});

const refusingApi: Api = () => Promise.resolve({ ok: false, status: 403, data: null, needs: null });

void test('the numbers are saved when a PR opens or merges, and otherwise once an hour', async () => {
  const kv = metricsStore();
  let saves = 0;
  const counting = { get: kv.get, put: (key: string, value: string): Promise<void> => { saves += 1; return kv.put(key, value); } };
  const prs = { 1: { file: 'src/a.ts' } };
  const minute = 60_000;
  const at = async (now: number, cards: Card[]): Promise<number> => { await track(fakeGithub(prs), counting, cards, now); return saves; };
  assert.equal(await at(NOON, []), 1);
  assert.equal(await at(NOON + minute, []), 1);
  assert.equal(await at(NOON + 2 * minute, [failingCard()]), 2);
  assert.equal(await at(NOON + 61 * minute, [failingCard()]), 2);
  assert.equal(await at(NOON + 62 * minute, [failingCard()]), 3);
});

void test('a PR GitHub fails on is tried again next time, with the audience from its open card', async () => {
  const kv = metricsStore();
  const open: Card = { repo: SITE_REPO, number: 1, title: 'A PR', files: [], description: '', sha: 's', onto: null, problems: [], needsMain: false, leftForAgent: false, ownBranch: true, criteria: [], state: 'ready', audience: 'auto' };
  const prs = { 1: { file: 'src/a.ts' } };
  assert.equal(await track(fakeGithub(prs, [1]), kv, [open], NOON), 'Numbers updated: 0 of 1 newly merged PRs measured.');
  await track(fakeGithub(prs), kv, [], NOON);
  assert.equal((await readNumbers(kv))?.now.needed, 0);
  assert.match(await track(refusingApi, kv, [], NOON), /not updated/);
  assert.equal((await readNumbers(kv))?.now.merged, 1);
});

void test('waits read as words, and an empty week says none', () => {
  assert.deepEqual([null, 0, 90_000, 90 * MIN, 60 * MIN, 36 * 60 * MIN].map(duration), ['none', '< 1 min', '1 min', '1.5 hours', '1 hour', '1.5 days']);
  const rows = rowsOf(numbersOf([mergedPr(1)], NOON));
  assert.deepEqual(rows[0], { label: 'Needed you', now: '1 of 1', before: '0 of 0' });
  assert.deepEqual(rows[1], { label: 'Typical wait for you', now: '10 min', before: 'none' });
});

const week = (extra: Partial<Week> = {}): Week => ({ needed: 2, merged: 5, reverted: 0, typical: 120_000, slowest: 7_200_000, unattended: 30_000, share: 0.5, ...extra });
const sample: Numbers = { at: 1, now: week(), before: week({ needed: 3 }) };

function pageApi(page: string | null): { api: Api; calls: string[]; bodies: string[] } {
  const calls: string[] = [];
  const bodies: string[] = [];
  const api: Api = async (repo, path, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push(`${method} ${repo}${path}`);
    if (typeof init.body === 'string') bodies.push(init.body);
    if (method !== 'GET') return { ok: true, status: 201, data: { sha: 'new' }, needs: null };
    return page === null ? { ok: false, status: 404, data: null, needs: null } : { ok: true, status: 200, data: { content: Buffer.from(page).toString('base64') }, needs: null };
  };
  return { api, calls, bodies };
}

void test('the numbers go to a page in the private home repo: a new branch the first time, moved after that', async () => {
  const first = pageApi(null);
  assert.equal(await publish(first.api, sample), 'Numbers page updated.');
  assert.equal(first.calls.at(-1), 'POST CasHil/home/git/refs');
  assert.match(first.bodies[0] ?? '', /Needed you \| 2 of 5 \| 3 of 5/);
  const later = pageApi('old');
  await publish(later.api, sample);
  assert.equal(later.calls.at(-1), 'PATCH CasHil/home/git/refs/heads/review-numbers');
  assert.ok([...first.calls, ...later.calls].every((call) => call.includes(' CasHil/home/')));
});

void test('numbers that did not change make no commit', async () => {
  const { api, calls } = pageApi(reportOf(sample));
  assert.equal(await publish(api, sample), 'Numbers page unchanged.');
  assert.equal(calls.length, 1);
});

const NOW = Date.parse('2026-12-23T00:00:00Z');
const past = (extra: Partial<Pulls[number]> = {}): Pulls[number] => ({ state: 'closed', merged_at: NOW, closed_at: NOW, head: { sha: 'tip' }, ...extra });

await test('branches: finished once the last commit is merged, or closed for a week', () => {
  assert.equal(finished('tip', [past()], NOW), 'yes');
  assert.equal(finished('tip', [past(), past({ state: 'open', merged_at: null, closed_at: null })], NOW), 'no');
  assert.equal(finished('tip', [], NOW), 'no');
  assert.equal(finished('newer', [past()], NOW), 'if on main');
  assert.equal(finished('tip', [past({ merged_at: null })], NOW + CLOSED_FOR), 'no');
  assert.equal(finished('tip', [past({ merged_at: null })], NOW + CLOSED_FOR + 1), 'yes');
  assert.equal(finished('newer', [past({ merged_at: null })], NOW + CLOSED_FOR + 1), 'no');
});

const MERGED_AT = '2026-12-22T00:00:00Z';
const mergedPull = (sha: string): object => ({ state: 'closed', merged_at: MERGED_AT, closed_at: MERGED_AT, head: { sha } });
const BRANCHES: Record<string, { pulls: object[]; above?: object[]; ahead?: number; protected?: boolean }> = {
  main: { pulls: [mergedPull('main')] },
  release: { pulls: [mergedPull('release')], protected: true },
  'feat/done': { pulls: [mergedPull('feat/done')] },
  'feat/odd#1': { pulls: [mergedPull('feat/odd#1')] },
  'feat/base': { pulls: [mergedPull('feat/base')], above: [{ state: 'open', merged_at: null, closed_at: null, head: { sha: 'x' } }] },
  'feat/reused': { pulls: [mergedPull('older')], ahead: 2 },
  'feat/moved': { pulls: [mergedPull('older')], ahead: 0 },
  'doubletake-clips': { pulls: [] },
};

const repoOf = (name: string, extra = {}): object => ({ full_name: `CasHil/${name}`, default_branch: 'main', archived: false, fork: false, ...extra });
const named = (path: string, pattern: RegExp): (typeof BRANCHES)[string] | undefined => BRANCHES[decodeURIComponent(pattern.exec(path)?.[1] ?? '')];
const listedBranches = (): object[] => Object.entries(BRANCHES).map(([name, b]) => ({ name, protected: b.protected === true, commit: { sha: name } }));

function branchAnswer(path: string): unknown {
  if (path.startsWith('/branches')) return listedBranches();
  if (path.startsWith('/compare/')) return { ahead_by: named(path, /main\.\.\.(.+)$/)?.ahead };
  if (path.includes('&base=')) return named(path, /&base=(.+)$/)?.above ?? [];
  return named(path, /head=CasHil:(.+)$/)?.pulls ?? [];
}

function branchApi(calls: string[]): Api {
  return async (name, path, init = {}) => {
    if (!name) return answer([repoOf('site'), repoOf('gone'), repoOf('old', { archived: true }), repoOf('copy', { fork: true })]);
    calls.push(`${init.method ?? 'GET'} ${name}${path}`);
    return name === 'CasHil/site' ? answer(branchAnswer(path)) : { ...answer(null), ok: false, status: 404 };
  };
}

await test('branches: deletes only finished ones, once a day, and skips archives and forks', async () => {
  const calls: string[] = [];
  const kept = new Map<string, string>();
  const store: Store = { get: async (key) => kept.get(key) ?? null, put: async (key, value) => { kept.set(key, value); } };
  assert.equal(await cleanBranches(branchApi(calls), store, NOW), 'Deleted 3 finished branch(es); 1 repo(s) could not be checked.');
  assert.deepEqual(calls.filter((c) => c.startsWith('DELETE')), ['DELETE CasHil/site/git/refs/heads/feat/done', 'DELETE CasHil/site/git/refs/heads/feat/odd%231', 'DELETE CasHil/site/git/refs/heads/feat/moved']);
  assert.ok(calls.includes('POST CasHil/site/git/refs'), 'the old clips get a place outside the branches');
  assert.ok(!calls.some((c) => /CasHil\/(?:old|copy)/.test(c)));
  assert.equal(await cleanBranches(branchApi(calls), store, NOW + 1000), 'Branches were cleaned less than a day ago.');
});

const CLIPS = 'refs/heads/doubletake-clips';

function refsApi(refs: Map<string, string>, refuse: (call: string) => boolean = () => false): Api {
  const found = (ref: string): object | null => (refs.has(ref) ? { ref, object: { sha: refs.get(ref) } } : null);
  const answers: Record<string, (path: string, sent: unknown) => unknown> = {
    POST: (_, sent) => {
      const { ref, sha } = z.object({ ref: z.string(), sha: z.string() }).parse(sent);
      return refs.has(ref) ? null : refs.set(ref, sha);
    },
    DELETE: (path) => (refs.delete(path.replace('/git/', '')) ? {} : null),
    GET: (path) => found(path.replace('/git/ref/', 'refs/')),
  };
  return async (_, path, init = {}) => {
    const method = init.method ?? 'GET';
    const data = refuse(`${method} ${path}`) ? null : answers[method]?.(path, typeof init.body === 'string' ? JSON.parse(init.body) : null);
    return data ? answer(data) : { ...answer(null), ok: false, status: 422 };
  };
}

const moveIn = async (refs: Map<string, string>, refuse?: (call: string) => boolean): Promise<boolean> => moveOldClips(refsApi(refs, refuse), 'CasHil/site', refs.get(CLIPS));

await test('old clips move off their branch, which goes only once GitHub has them in the new place', async () => {
  const refs = new Map([[CLIPS, 'abcdef1234'], ['refs/doubletake/pr-7', 'new']]);
  assert.equal(await moveIn(refs, (call) => call.startsWith('POST')), false);
  assert.ok(refs.has(CLIPS), 'the new place was refused');
  assert.equal(await moveIn(refs), true);
  assert.deepEqual([...refs], [['refs/doubletake/pr-7', 'new'], ['refs/doubletake/old-abcdef1', 'abcdef1234']]);
  assert.equal(await moveIn(refs), false, 'nothing is left to move');
});

await test('a branch that could not be deleted, or that came back, goes the next time without losing clips', async () => {
  const refs = new Map([[CLIPS, 'abcdef1234']]);
  assert.equal(await moveIn(refs, (call) => call.startsWith('DELETE')), false);
  assert.ok(refs.has(CLIPS));
  assert.equal(await moveIn(refs), true);
  refs.set(CLIPS, '9876543210');
  assert.equal(await moveIn(refs), true);
  assert.deepEqual([...refs], [['refs/doubletake/old-abcdef1', 'abcdef1234'], ['refs/doubletake/old-9876543', '9876543210']]);
});

const mergeOf = (extra: Partial<Watched> = {}): Watched => ({ repo: SITE_REPO, number: 7, sha: 'merge', at: TODAY, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true, ...extra });
type SiteRun = { id: number; name: string; conclusion: string | null };

interface World {
  runs?: Record<string, SiteRun[]>;
  tip?: string;
  undoMerges?: boolean;
  undoState?: string;
}

function mainOf({ runs = {}, tip = 'merge', undoMerges = true, undoState = 'open' }: World): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const undo = { number: 99, state: undoState, merged: false, head: { sha: 'undo' } };
  const known: Record<string, unknown> = {
    '': { default_branch: 'main' },
    '/commits/main': { sha: tip, parents: [] },
    '/commits/merge': { sha: 'merge', parents: [{ sha: 'before' }, { sha: 'head' }] },
    '/pulls': undo,
    '/pulls/99': undo,
  };
  const api: Api = async (repo, path, init = {}) => {
    if (init.method) calls.push(`${init.method} ${repo}${path}`);
    const sha = /head_sha=(\w+)/.exec(path)?.[1];
    if (sha) return answer({ workflow_runs: (runs[sha] ?? []).map((run) => ({ ...run, event: 'push', status: run.conclusion === null ? 'in_progress' : 'completed' })) });
    if (path === '/pulls/99/merge') return { ...answer({}), ok: undoMerges };
    return answer(known[path] ?? {});
  };
  return { api, calls };
}

async function lookedAt(world: World, merged: Watched, extra: Partial<Watching> = {}) {
  const { api, calls } = mainOf(world);
  const reverted: string[] = [];
  const store = memoryStore({ watching: JSON.stringify([merged]) });
  const looked = await lookAfter({ api, store, fetcher: siteFetcher({}), versions: pagesShowing(MERGED), now: TODAY, revert: ({ sha, branch }) => { reverted.push(`${sha} on ${branch}`); }, ...extra });
  return { ...looked, calls, reverted };
}

const deploy = (conclusion: string | null): SiteRun => ({ id: 5, name: 'Publish', conclusion });
const LATER = TODAY + 6 * 60_000;

await test('a merge is watched until its own runs on main are green and its pages still read the same', async () => {
  const before = await livePages(LIVE, siteFetcher({ '/': 'Home', '/cv': 'CV' }));
  const merged = mergeOf({ before });
  assert.equal((await lookedAt({}, merged)).watching.length, 1);
  assert.equal((await lookedAt({ runs: { merge: [deploy(null)] } }, merged)).watching.length, 1);
  const healthy = await lookedAt({ runs: { merge: [deploy('success')] } }, merged, { fetcher: siteFetcher({ '/': 'Home', '/cv': 'CV' }) });
  assert.deepEqual([healthy.watching, healthy.undone, healthy.said], [[], [], ['CasHil/cashil.dev#7 is live and healthy.']]);
  assert.deepEqual(healthy.calls, []);
});

await test('a merge that breaks main gets one rerun, and is undone when it still fails', async () => {
  const redMain = { runs: { merge: [deploy('failure')], before: [deploy('success')] } };
  const first = await lookedAt(redMain, mergeOf());
  assert.deepEqual([first.calls, first.reverted, first.watching[0]?.struck], [['POST CasHil/cashil.dev/actions/runs/5/rerun-failed-jobs'], [], TODAY]);
  assert.deepEqual((await lookedAt(redMain, mergeOf({ struck: TODAY }))).reverted, []);
  const second = await lookedAt(redMain, mergeOf({ struck: TODAY }), { now: LATER });
  assert.deepEqual(second.reverted, ['merge on undo/7-merge']);
  assert.deepEqual(second.calls, ['POST CasHil/cashil.dev/pulls', 'POST CasHil/cashil.dev/issues/7/comments', 'PUT CasHil/cashil.dev/pulls/99/merge']);
  assert.deepEqual(second.watching, []);
  assert.deepEqual([second.said, second.undone.map(({ number }) => number)], [['CasHil/cashil.dev#7 is undone.'], [7]]);
});

const RED: World = { runs: { merge: [deploy('failure')], before: [deploy('success')] } };
const badMerge = (extra: Partial<Watched> = {}): Watched => mergeOf({ struck: TODAY, liveBefore: BEFORE_MERGE.id, ...extra });

await test('a site goes back to its version from before a bad merge at once, and only then comes the revert', async () => {
  const versions = pagesShowing(MERGED);
  const order: string[] = [];
  const { said, undone } = await lookedAt(RED, badMerge(), { now: LATER, versions, revert: () => { order.push(...versions.shown, 'revert'); } });
  assert.deepEqual(order, ['casperhildebrand old-site', 'revert']);
  assert.deepEqual(said, ['CasHil/cashil.dev#7: the site shows the version from before it again.', 'CasHil/cashil.dev#7 is undone.']);
  assert.equal(undone.length, 1);
});

const shownFor = async (merged: Watched, live: Version, now = LATER): Promise<string[]> => {
  const versions = pagesShowing(live);
  await lookedAt(RED, merged, { now, versions });
  return versions.shown;
};

await test('nothing is rolled back in the first five minutes, while a later merge is live, or without a known version', async () => {
  assert.deepEqual(await shownFor(badMerge(), MERGED, TODAY + MIN), []);
  assert.deepEqual(await shownFor(badMerge(), { id: 'later-site', commit: 'later' }), []);
  assert.deepEqual(await shownFor(badMerge({ liveBefore: null }), MERGED), []);
  assert.deepEqual(await shownFor(badMerge({ repo: 'CasHil/home' }), MERGED), []);
});

await test('a rollback that Cloudflare refuses is said, and the revert still goes on', async () => {
  const { said, reverted } = await lookedAt(RED, badMerge(), { now: LATER, versions: pagesShowing(MERGED, { refuses: true }) });
  assert.match(said[0] ?? '', /may not show the version from before it.*403/);
  assert.deepEqual(reverted, ['merge on undo/7-merge']);
});

const conflicts = (): never => { throw new Error('git revert failed'); };

await test('a site that was rolled back never makes its bad merge look healthy while the revert has not worked', async () => {
  const versions = pagesShowing(MERGED);
  const [left] = (await lookedAt(RED, badMerge(), { now: LATER, versions, revert: conflicts })).watching;
  assert.deepEqual(left?.rolledBack, { from: 'new-site', to: 'old-site' });
  assert.ok(left);
  const green: World = { runs: { merge: [deploy('success')] } };
  assert.deepEqual((await lookedAt(green, left, { now: LATER, versions })).reverted, ['merge on undo/7-merge']);
  assert.deepEqual((await lookedAt(green, left, { now: LATER, versions: pagesShowing({ id: 'later-site', commit: 'later' }) })).said, ['CasHil/cashil.dev#7 is live and healthy.']);
});

await test('the rollback is noted before it happens, so a run that dies halfway still knows', async () => {
  const store = memoryStore({ watching: JSON.stringify([badMerge()]) });
  const notes: string[] = [];
  const versions = { ...pagesShowing(MERGED), show: async () => { notes.push(JSON.stringify((await watchedMerges(store))[0]?.rolledBack)); } };
  await lookedAt(RED, badMerge(), { now: LATER, versions, store });
  assert.deepEqual(notes, ['{"from":"new-site","to":"old-site"}']);
});

const shownAfterClosing = async (live: Version): Promise<string[]> => {
  const versions = pagesShowing(live);
  await lookedAt({ undoState: 'closed', undoMerges: false }, badMerge({ undo: 99, rolledBack: { from: 'new-site', to: 'old-site' } }), { versions });
  return versions.shown;
};

await test('closing the undo shows the merge again, unless a later version is live', async () => {
  assert.deepEqual(await shownAfterClosing(BEFORE_MERGE), ['casperhildebrand new-site']);
  assert.deepEqual(await shownAfterClosing({ id: 'later-site', commit: 'later' }), []);
});

await test('a merge noted before rollbacks existed can still be read', async () => {
  const old = { repo: SITE_REPO, number: 7, sha: 'merge', at: TODAY, before: {}, struck: null, undo: null };
  assert.deepEqual(await watchedMerges(memoryStore({ watching: JSON.stringify([old]) })), [mergeOf()]);
});

await test('Cloudflare is asked for the live version and to show an older one, and a refusal says which right is missing', async () => {
  const asked: string[] = [];
  const fetcher = (status: number): Fetcher => async (url, init) => {
    asked.push(`${init?.method} ${url.split('/pages/projects/')[1]}`);
    return Response.json({ result: { canonical_deployment: { id: 'd1', deployment_trigger: { metadata: { commit_hash: 'c1' } } } } }, { status });
  };
  const versions = versionsAt({ account: 'a', token: 't' }, fetcher(200));
  assert.deepEqual(await versions.live('blog'), { id: 'd1', commit: 'c1' });
  await versions.show('blog', 'd0');
  assert.deepEqual(asked, ['GET blog', 'POST blog/deployments/d0/rollback']);
  await assert.rejects(versionsAt({ account: 'a', token: 't' }, fetcher(403)).live('blog'), /403.*Cloudflare Pages · Edit/);
});

await test('every site the jobs watch can also be rolled back', () => {
  assert.deepEqual(Object.entries(REPOS).filter(([, repo]) => Boolean(repo?.site) !== Boolean(repo?.pagesProject)), []);
});

interface Made { title: string; body: string; labels: string[] }

function lessons({ refuses = false } = {}): { agent: Api; made: Made[]; set: (on: boolean) => void } {
  const made: Made[] = [];
  let down = refuses;
  const agent: Api = async (repo, path, init = {}) => {
    assert.equal(repo, 'CasHil/home');
    if (init.method !== 'POST') return answer(made.filter(({ labels }) => path.includes(`labels=${labels[0] ?? ''}&`)));
    if (down) return { ok: false, status: 502, data: null, needs: null };
    made.push(z.object({ title: z.string(), body: z.string(), labels: z.array(z.string()) }).parse(JSON.parse(bodyOf(init))));
    return answer({});
  };
  return { agent, made, set: (on) => { down = on; } };
}
const undoneMerge = (number: number) => ({ repo: 'CasHil/blog', number, sha: `sha${number}` });

await test('an undone merge becomes one exam question, and two within a week pull the brake', async () => {
  const { agent, made } = lessons();
  const store = memoryStore();
  await learn({ agent, store, now: TODAY }, [undoneMerge(1)]);
  await learn({ agent, store, now: TODAY }, [undoneMerge(1)]);
  assert.deepEqual(made.map(({ title, labels }) => [title, ...labels]), [['Exam question: CasHil/blog#1 was undone', 'exam-question']]);
  assert.match(made[0]?.body ?? '', /base `sha1\^1`, head `sha1`/);
  await learn({ agent, store, now: TODAY + 6 * DAY }, [undoneMerge(2)]);
  assert.deepEqual(made.slice(1).map(({ labels }) => labels), [['stop-merging'], ['exam-question']]);
  assert.match(made[1]?.body ?? '', /CasHil\/blog#1, CasHil\/blog#2/);
  await learn({ agent, store, now: TODAY + 6 * DAY }, [undoneMerge(3)]);
  assert.equal(made.filter(({ labels }) => labels[0] === 'stop-merging').length, 1, 'an open brake is not opened twice');
});

await test('two undone merges over a week apart leave the brake off', async () => {
  const { agent, made } = lessons();
  const store = memoryStore();
  await learn({ agent, store, now: TODAY }, [undoneMerge(1)]);
  await learn({ agent, store, now: TODAY + 8 * DAY }, [undoneMerge(2)]);
  assert.deepEqual(made.map(({ labels }) => labels[0]), ['exam-question', 'exam-question']);
});

await test('when GitHub refuses the question nothing merges by itself, and the next run asks again', async () => {
  const { agent, made, set } = lessons({ refuses: true });
  const store = memoryStore();
  const { api, calls } = fakeApi([pr()]);
  const files = withFiles(withJobs(api, GREEN), { 7: ['docs/a.md'] });
  const quiet = (await feed(files, clips(held))).map((c) => ({ ...c, audience: 'auto' as const }));
  const refused = await learn({ agent, store, now: TODAY }, [undoneMerge(1)]);
  assert.deepEqual([refused.learned, refused.said.join().includes('502')], [false, true]);
  assert.match((await mergeUnreviewed(jobsFor(files, { store }), quiet, [])).join(), /#7 waits: an undone merge is only now becoming an exam question/);
  assert.ok(!calls.some((call) => call.startsWith('PUT')));
  set(false);
  assert.equal((await learn({ agent, store, now: TODAY }, [])).learned, true);
  assert.equal(made.length, 1);
  const waitsAt = async (now: number): Promise<boolean> => (await mergeUnreviewed(jobsFor(files, { store, now }), quiet, [])).join().includes('only now becoming');
  assert.deepEqual([await waitsAt(TODAY), await waitsAt(TODAY + 9 * MIN), await waitsAt(TODAY + 11 * MIN)], [true, true, false], 'GitHub lists a new issue a little later');
});

await test('a merge that breaks or changes a live page is undone; a later merge may change the words', async () => {
  const before = await livePages(LIVE, siteFetcher({ '/': 'Home', '/cv': 'CV' }));
  const undone = async (pages: Record<string, string>, tip: string): Promise<number> =>
    (await lookedAt({ runs: { merge: [deploy('success')] }, tip }, mergeOf({ before, struck: TODAY }), { now: LATER, fetcher: siteFetcher(pages) })).reverted.length;
  assert.equal(await undone({ '/': 'Home' }, 'merge'), 1);
  assert.equal(await undone({ '/': 'Home', '/cv': 'Other' }, 'merge'), 1);
  assert.equal(await undone({ '/': 'Home', '/cv': 'Other' }, 'newer'), 0);
  assert.equal(await undone({ '/': 'Home' }, 'newer'), 1);
  assert.equal(await undone({ '/': '<script>x()</script><b>Home</b>', '/cv': 'CV' }, 'merge'), 0);
});

type MainRun = { conclusion: string | null };

async function mergedOnto(runs: MainRun[], pushed: number): Promise<{ said: string; watching: Watched[] }> {
  const { api } = fakeApi([pr()]);
  const files = withFiles(withJobs(api, GREEN), { 7: ['docs/a.md'] });
  const [c] = await feed(files, clips(unchanged));
  assert.ok(c);
  const onMain: Api = async (repo, path, init) => {
    if (path === '/commits/HEAD') return answer(mainAt(new Date(pushed).toISOString()));
    if (path.startsWith('/actions/runs?head_sha=tip&')) return answer({ workflow_runs: runs.map(({ conclusion }) => ({ id: 1, name: 'Deploy', event: 'push', status: conclusion === null ? 'in_progress' : 'completed', conclusion })) });
    return files(repo, path, init);
  };
  const watching: Watched[] = [];
  const said = (await mergeUnreviewed(jobsFor(onMain), [c], watching)).join();
  return { said, watching };
}

await test('nothing merges while the change before it is still going live, so that change is never blamed on the next one', async () => {
  const waits = /#7 waits: the last change on main is still going live/;
  assert.match((await mergedOnto([{ conclusion: 'success' }, { conclusion: null }], TODAY - MIN)).said, waits);
  assert.match((await mergedOnto([], TODAY - MIN)).said, waits, 'its runs are not listed yet');
  assert.match((await mergedOnto([], TODAY - 31 * MIN)).said, /^Merged/, 'it started no runs');
  assert.match((await mergedOnto([{ conclusion: 'success' }], TODAY - MIN)).said, /^Merged/);
});

const onGreen = async (conclusion: string): Promise<boolean | undefined> => (await mergedOnto([{ conclusion }], TODAY - MIN)).watching[0]?.onGreen;

await test('after a failed deploy the next merge also brings that text live, so new text alone does not undo it', async () => {
  assert.deepEqual([await onGreen('success'), await onGreen('skipped'), await onGreen('failure'), await onGreen('cancelled')], [true, true, false, false]);
  const before = await livePages(LIVE, siteFetcher({ '/': 'Home', '/cv': 'CV' }));
  const reverted = async (merged: Partial<Watched>, pages: Record<string, string>): Promise<number> =>
    (await lookedAt({ runs: { merge: [deploy('success')] } }, mergeOf({ before, struck: TODAY, ...merged }), { now: LATER, fetcher: siteFetcher(pages) })).reverted.length;
  assert.equal(await reverted({ onGreen: false }, { '/': 'New home', '/cv': 'CV' }), 0);
  assert.equal(await reverted({ onGreen: true }, { '/': 'New home', '/cv': 'CV' }), 1);
  assert.equal(await reverted({ onGreen: false }, { '/': 'New home' }), 1, 'a page that is gone still counts');
});

await test('a merge isn\'t blamed for what already failed before it', async () => {
  const red = { runs: { merge: [deploy('failure')], before: [deploy('failure')] } };
  assert.deepEqual((await lookedAt(red, mergeOf({ struck: TODAY }), { now: LATER })).said, ['CasHil/cashil.dev#7 is live and healthy.']);
});

await test('a break that a later commit on main solved is not undone, and one that a later commit still has is', async () => {
  const later = async (...tips: SiteRun[]): Promise<[string[], number]> => {
    const { reverted, watching } = await lookedAt({ tip: 'newer', runs: { merge: [deploy('failure')], before: [deploy('success')], newer: tips } }, mergeOf({ struck: TODAY }), { now: LATER });
    return [reverted, watching.length];
  };
  assert.deepEqual(await later(deploy('success')), [[], 0]);
  assert.deepEqual(await later(deploy(null)), [[], 1]);
  assert.deepEqual(await later(deploy('failure')), [['merge on undo/7-merge'], 0]);
  assert.deepEqual(await later(), [['merge on undo/7-merge'], 0]);
});

await test('a merge whose failed checks were repaired later is still undone when it broke a live page', async () => {
  const before = await livePages(LIVE, siteFetcher({ '/': 'Home', '/cv': 'CV' }));
  const repaired: World = { tip: 'newer', runs: { merge: [deploy('failure')], before: [deploy('success')], newer: [deploy('success')] } };
  const undoneWith = async (pages: Record<string, string>): Promise<string[]> => (await lookedAt(repaired, mergeOf({ before, struck: TODAY }), { now: LATER, fetcher: siteFetcher(pages) })).reverted;
  assert.deepEqual(await undoneWith({ '/': 'Home' }), ['merge on undo/7-merge']);
  assert.deepEqual(await undoneWith({ '/': 'Home, changed by the later commit', '/cv': 'CV' }), []);
});

await test('closing the undo ends the watching without counting the merge as undone', async () => {
  const closed = await lookedAt({ undoState: 'closed', undoMerges: false }, mergeOf({ undo: 99 }));
  assert.deepEqual([closed.watching, closed.undone, closed.calls], [[], [], []]);
  assert.deepEqual(closed.said, ['CasHil/cashil.dev#7 stays, because its undo was closed.']);
});

await test('an undo that has to wait for its checks is tried again, and one that can\'t be made is said and kept', async () => {
  const waiting = await lookedAt({ undoMerges: false }, mergeOf({ undo: 99 }));
  assert.deepEqual([waiting.watching[0]?.undo, waiting.reverted], [99, []]);
  assert.deepEqual((await lookedAt({}, mergeOf({ undo: 99 }))).said, ['CasHil/cashil.dev#7 is undone.']);
  const conflict = await lookedAt({ runs: { merge: [deploy('failure')] } }, mergeOf({ struck: TODAY }), { now: LATER, revert: () => { throw new Error('git revert failed'); } });
  assert.deepEqual([conflict.said, conflict.watching.length], [['CasHil/cashil.dev#7: Error: git revert failed'], 1]);
  assert.equal((await watchedMerges(memoryStore())).length, 0);
});

await test('the undo is a real git revert of the merge, on top of what came after it', () => {
  const root = fs.mkdtempSync(join(tmpdir(), 'pulls-'));
  const git = (...args: string[]): string => execFileSync('git', ['-C', join(root, 'work'), '-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { encoding: 'utf8' }).trim();
  const commit = (file: string, text: string): void => { fs.writeFileSync(join(root, 'work', file), text); git('add', '.'); git('commit', '-qm', file); };
  execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', join(root, 'CasHil/site.git')]);
  execFileSync('git', ['clone', '--quiet', join(root, 'CasHil/site.git'), join(root, 'work')], { stdio: 'ignore' });
  git('checkout', '-qB', 'main');
  commit('a.txt', 'good');
  git('checkout', '-qb', 'change');
  commit('a.txt', 'bad');
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', '-m', 'Merge', 'change');
  const sha = git('rev-parse', 'HEAD');
  commit('later.txt', 'stays');
  git('push', '-q', 'origin', 'main');
  reverter('token', root)({ repo: 'CasHil/site', sha, onto: 'main', branch: 'undo/1', message: 'Undo #1' });
  git('fetch', '-q', 'origin', 'undo/1');
  assert.deepEqual(['a.txt', 'later.txt'].map((file) => git('show', `FETCH_HEAD:${file}`)), ['good', 'stays']);
  assert.equal(git('log', '-1', '--format=%an %s', 'FETCH_HEAD'), 'Casper Hildebrand Undo #1');
});

await test('live pages are read by their words, on the address that serves them', async () => {
  assert.equal(visibleText('<style>a{}</style><h1>Hi</h1>\n <p>there</p>'), 'Hi there');
  const many = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`/p${i}`, `page ${i}`]));
  assert.equal(Object.keys(await livePages(LIVE, siteFetcher(many))).length, 40);
  assert.deepEqual(await livePages(LIVE, async () => { throw new Error('down'); }), {});
  assert.deepEqual(await changedLive({ [`${LIVE}/`]: 'x' }, { sameText: false }, async () => { throw new Error('down'); }), [`${LIVE}/`]);
});

const MIDDAY = Date.parse('2030-06-01T12:00:00Z');
const guarded = (number: number, extra: Partial<Card> = {}): Card => ({ ...card({ repo: SITE_REPO, pr: pr({ number, title: `Change ${number}` }), files: ['pulls/run.ts'] }, held), audience: 'evening', ...extra });

function eveningWorld(now: number, thumb: { login: string; body?: string } | null = null, store = memoryStore()) {
  const { api, calls } = fakeApi([pr({ number: 1 }), pr({ number: 2 })], [pr({ number: 2 })]);
  const issues: { title: string; body: string }[] = [];
  const agent: Api = async (repo, path, init = {}) => {
    if (init.method) calls.push(`${init.method} ${repo}${path}`);
    if (path === '/issues') {
      issues.push(z.object({ title: z.string(), body: z.string() }).parse(JSON.parse(bodyOf(init))));
      return answer({ number: 40 + issues.length });
    }
    if (path.includes('/reactions')) return answer(thumb ? [{ content: '+1', user: { login: thumb.login } }] : []);
    const saved = store.data.get('evening');
    return answer({ number: 41, body: thumb?.body ?? (saved ? z.object({ body: z.string() }).parse(JSON.parse(saved)).body : '') });
  };
  return { jobs: jobsFor(api, { agent, store, now }), issues, calls, store };
}

const mergesIn = ({ calls }: { calls: string[] }): string[] => calls.filter((c) => /^PUT .*\/merge$/.test(c));
const stackOf = (c: Card, branch: string, onto: string | null): Card => ({ ...c, branch, onto });

await test('a stack is read and asked for as a whole, from the ground up, and only as far as each PR rests on one that may go', async () => {
  const [low, mid, top] = [stackOf(guarded(1), 'feat/low', null), stackOf(guarded(2), 'feat/mid', 'feat/low'), stackOf(guarded(3), 'feat/top', 'feat/mid')];
  const elsewhere = stackOf(guarded(4, { repo: 'CasHil/blog' }), 'feat/other', 'feat/low');
  assert.deepEqual(fromTheGround([top, elsewhere, mid, low]).map(({ number }) => number), [1, 2, 3]);
  assert.deepEqual(fromTheGround([top, low]).map(({ number }) => number), [1], 'the one in between is not ready');
  const { api } = fakeApi([pr()]);
  const { ask } = await sorted({ api: withJobs(api, GREEN), store: memoryStore() }, [top, mid, low]);
  assert.deepEqual(ask.map(({ number }) => number), [1, 2, 3]);
  const { ask: seenByCasper } = await sorted({ api: withJobs(api, GREEN), store: memoryStore() }, [mid, { ...low, audience: 'casper' }]);
  assert.deepEqual(seenByCasper, [], 'the one below is his to look at first');
  assert.deepEqual(await mergeUnreviewed(jobsFor(api), [{ ...mid, audience: 'auto' }], []), []);
  const { jobs, issues } = eveningWorld(MIDDAY);
  await evening(jobs, [top, mid, low], []);
  assert.match(issues[0]?.title ?? '', /3 changes/);
  const alone = eveningWorld(MIDDAY);
  await evening(alone.jobs, [mid, top], []);
  assert.equal(alone.issues.length, 0);
});

async function stackAskedFor(...others: Card[]): Promise<{ store: ReturnType<typeof memoryStore>; low: Card; mid: Card }> {
  const store = memoryStore();
  const low = stackOf(guarded(1), 'feat/low', null);
  const mid = stackOf(guarded(2), 'feat/mid', 'feat/low');
  await evening(eveningWorld(MIDDAY, null, store).jobs, [low, mid, ...others], []);
  return { store, low, mid };
}

await test('one thumbs up merges a stack one by one, each when the one below it is merged and healthy', async () => {
  const { store, low, mid } = await stackAskedFor();
  const first = eveningWorld(MIDDAY + 1, { login: 'CasHil' }, store);
  const watching: Watched[] = [];
  await evening(first.jobs, [low, mid], watching);
  assert.deepEqual(mergesIn(first), ['PUT site/pulls/1/merge']);
  assert.equal(watching.length, 1);
  const next = eveningWorld(MIDDAY + 2, null, store);
  await evening(next.jobs, [{ ...mid, onto: null }], []);
  assert.deepEqual(mergesIn(next), ['PUT site/pulls/2/merge']);
  assert.equal(next.issues.length, 0, 'no second request');
});

const startingAt = (api: Api, starts: Record<string, string>): Api => async (repo, path, init) => {
  const base = /^\/compare\/(.+)\.\.\./.exec(path)?.[1];
  if (!base) return api(repo, path, init);
  return answer({ merge_base_commit: { sha: starts[decodeURIComponent(base)] } });
};

await test('a verdict on a stacked PR lasts through the merge of the one below it, and not when that brings in commits nobody read', async () => {
  const { api } = fakeApi([pr()]);
  const store = memoryStore();
  const mid: Card = { ...stackOf(guarded(2), 'feat/mid', 'feat/low'), base: 'feat/low' };
  const low = stackOf(guarded(1), 'feat/low', null);
  await remember(store, JSON.stringify({ repo: mid.repo, number: 2, sha: mid.sha, description: mid.description, pass: true, at: 1, start: 'top of low' }));
  const read = async (cards: Card[], starts: Record<string, string>): Promise<{ ask: number[]; passed: number[] }> => {
    const { ask, passed } = await sorted({ api: startingAt(withJobs(api, GREEN), starts), store }, cards);
    return { ask: ask.map(({ number }) => number), passed: passed.map(({ number }) => number) };
  };
  const onMain: Card = { ...mid, onto: null, base: 'main' };
  assert.deepEqual(await read([low, mid], { 'feat/low': 'top of low' }), { ask: [1], passed: [2] });
  assert.deepEqual(await read([onMain], { main: 'top of low' }), { ask: [], passed: [2] }, 'the one below it was merged');
  assert.deepEqual(await read([onMain], { main: 'before low' }), { ask: [2], passed: [] }, 'the one below it was closed');
  assert.deepEqual(await read([low, mid], { 'feat/low': 'before low' }), { ask: [1, 2], passed: [] }, 'the branch below it was rewritten');
  assert.deepEqual(await read([onMain], {}), { ask: [], passed: [] }, 'GitHub didn\'t answer');
});

const basedOn = (base: string): Api => async (_, path) => answer(path.endsWith('/comments?per_page=100') ? [] : { title: 'x', body: '', head: { sha: 's' }, base: { ref: base, repo: { default_branch: 'main' } } });

await test('the reader notes where a stacked PR starts, and gives no verdict when GitHub doesn\'t say', async () => {
  const target = { repo: 'CasHil/blog', number: 3, sha: 's' };
  assert.equal((await describe(startingAt(basedOn('feat/low'), { 'feat/low': 'top of low' }), target))?.start, 'top of low');
  assert.equal((await describe(startingAt(basedOn('main'), {}), target))?.start, '');
  await assert.rejects(describe(startingAt(basedOn('feat/low'), {}), target), /where this branch starts/);
});

await test('no second request opens while an approved stack is still merging', async () => {
  const { store, low, mid } = await stackAskedFor();
  const other = guarded(5);
  const first = eveningWorld(MIDDAY + 1, { login: 'CasHil' }, store);
  await evening(first.jobs, [low, mid, other], [{ repo: low.repo, number: 1, sha: 'm1', at: MIDDAY, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true }]);
  assert.equal(first.issues.length, 0);
});

const closedPrs = (api: Api, closed: object[]): Api => async (repo, path, init) => (path.startsWith('/pulls?state=closed') ? answer(repo === SITE_REPO ? closed : []) : api(repo, path, init));
const closedAt = (at: number, title: string, text = '', merged = true): object => ({ title, body: text, merged_at: merged ? new Date(at).toISOString() : null, updated_at: new Date(at).toISOString() });

await test('an undo is found by what a merged PR says it does, and what lies too far back counts as undone', async () => {
  const last = async (closed: object[]): Promise<number> => lastUndos(closedPrs(fakeApi([]).api, closed))(SITE_REPO);
  assert.equal(await last([closedAt(TODAY, 'Copy button')]), 0);
  assert.equal(await last([closedAt(TODAY, 'Undo #3'), closedAt(TODAY - 1000, 'Revert "Copy button"')]), TODAY);
  assert.equal(await last([closedAt(TODAY, 'Take the button out', 'Reverts CasHil/cashil.dev#3')]), TODAY);
  assert.equal(await last([closedAt(TODAY, 'Take the button out', 'Why.\n\nThis reverts commit abcdef1.')]), TODAY);
  assert.equal(await last([closedAt(TODAY, 'Undo #3', '', false)]), 0, 'closed without a merge');
  assert.equal(await last(Array.from({ length: 100 }, (_, n) => closedAt(TODAY - n * 1000, 'Copy button'))), TODAY - 99_000);
  assert.equal(await lastUndos(fakeApi([]).api, [{ repo: SITE_REPO }])(SITE_REPO), Infinity, 'undone in this very run');
  await assert.rejects(lastUndos(async () => ({ ...answer({}), ok: false, status: 502 }))(SITE_REPO), /502/);
});

await test('an undo takes back every thumbs up and every pass from before it in that repo, also when the run that undid it failed', async () => {
  const elsewhere = guarded(2, { repo: 'CasHil/home' });
  const { store, low, mid } = await stackAskedFor(elsewhere);
  const lifted: Card = { ...mid, onto: null, base: 'main' };
  const passes = async (at: number): Promise<void> => remember(store, JSON.stringify({ repo: mid.repo, number: 2, sha: mid.sha, description: mid.description, pass: true, at, start: '' }));
  await passes(MIDDAY);
  const undoneAt = MIDDAY + 10;
  const afterUndo = (api: Api): Api => closedPrs(withJobs(api, GREEN), [closedAt(undoneAt, 'Undo #1')]);
  const first = eveningWorld(MIDDAY + 1, { login: 'CasHil' }, store);
  await evening(first.jobs, [low], [{ repo: 'CasHil/home', number: 9, sha: 'm9', at: MIDDAY, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true }]);
  assert.deepEqual(mergesIn(first), ['PUT site/pulls/1/merge']);

  const { api } = fakeApi([pr()]);
  assert.deepEqual((await sorted({ api: withJobs(api, GREEN), store }, [lifted])).passed.length, 1, 'while it stands');
  assert.deepEqual((await sorted({ api: afterUndo(api), store }, [lifted])).ask.map(({ number }) => number), [2]);
  await passes(undoneAt + 1);
  const { passed } = await sorted({ api: afterUndo(api), store }, [lifted]);
  assert.equal(passed.length, 1, 'read again after it');

  assert.deepEqual((await sorted({ api: withJobs(api, GREEN), store, undone: [mid] }, [lifted])).passed, [], 'undone in this very run');
  const after = eveningWorld(undoneAt + 2, null, store);
  await evening({ ...after.jobs, api: afterUndo(after.jobs.api) }, [...passed, elsewhere], []);
  assert.deepEqual(mergesIn(after), ['PUT home/pulls/2/merge'], 'only what was approved in another repo');

  const { store: stacked } = await stackAskedFor();
  const saved = z.record(z.string(), z.unknown()).parse(JSON.parse(stacked.data.get('evening') ?? ''));
  const mergedLater = async (undone: { repo: string }[]): Promise<string[]> => {
    const later = eveningWorld(undoneAt, null, memoryStore({ evening: JSON.stringify({ ...saved, items: [], carried: saved['items'] }) }));
    await evening({ ...later.jobs, undone }, [lifted], []);
    return mergesIn(later);
  };
  assert.deepEqual(await mergedLater([]), ['PUT site/pulls/2/merge'], 'approved in an earlier request');
  assert.deepEqual(await mergedLater([mid]), []);
});

await test('no second request opens while an approved PR is open but its checks run again', async () => {
  const { store, mid } = await stackAskedFor();
  const first = eveningWorld(MIDDAY + 1, { login: 'CasHil' }, store);
  await evening({ ...first.jobs, open: [mid] }, [guarded(5)], []);
  assert.equal(first.issues.length, 0);
});

const unsure = (state = 'open'): Response => Response.json({ state, mergeable_state: 'unknown' });

await test('GitHub is asked again while it has not worked out whether an open PR can merge, and believed after three times', async () => {
  const decides = answering(unsure(), Response.json({ state: 'open', mergeable_state: 'clean' }));
  assert.deepEqual((await decides.ask('CasHil/blog', '/pulls/1')).data, { state: 'open', mergeable_state: 'clean' });
  const stays = answering(unsure(), unsure(), unsure());
  assert.deepEqual((await stays.ask('CasHil/blog', '/pulls/1')).data, { state: 'open', mergeable_state: 'unknown' });
  const closed = answering(unsure('closed'));
  await closed.ask('CasHil/blog', '/pulls/1');
  assert.deepEqual([decides.waited, stays.waited, closed.asked()], [[2_000], [2_000, 2_000], 1]);
});

await test('a busy GitHub is asked again, and a run never goes on with half an answer', async () => {
  const recovers = answering(limited({ 'retry-after': '7' }), Response.json({}, { status: 502 }));
  assert.deepEqual((await recovers.ask('CasHil/home', '/contents/docs/evening.json')).data, { content: 'x' });
  assert.deepEqual(recovers.waited, [7_000, 2_000]);
  const stays = answering(limited(), limited(), limited());
  await assert.rejects(stays.ask('CasHil/home', '/pulls'), /kept answering 403/);
  assert.deepEqual(stays.waited, [60_000, 60_000]);
  const refused = answering(Response.json({ message: 'Resource not accessible by personal access token' }, { status: 403 }));
  assert.equal((await refused.ask('CasHil/home', '/pulls')).status, 403);
  const written = answering(Response.json({}, { status: 502 }));
  assert.equal((await written.ask('CasHil/home', '/issues', { method: 'POST' })).status, 502);
  assert.deepEqual([refused.asked(), written.asked()], [1, 1]);
});

await test('a slow GitHub is asked again for what a run reads, and never for what it changes', async () => {
  const slow = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  const recovers = answering(slow, slow);
  assert.deepEqual((await recovers.ask('CasHil/home', '/pulls')).data, { content: 'x' });
  assert.deepEqual(recovers.waited, [2_000, 2_000]);
  await assert.rejects(answering(slow, slow, slow).ask('CasHil/home', '/pulls'), /aborted due to timeout/);
  const written = answering(slow);
  await assert.rejects(written.ask('CasHil/home', '/pulls/1/merge', { method: 'PUT' }), /aborted due to timeout/);
  assert.equal(written.asked(), 1);
});

await test('a request tells a change to the checks from ordinary work', () => {
  const repo = 'CasHil/doubletake';
  const checksIn = (files: string[], extra: Partial<Change> = {}) => changesChecks({ repo, files, shown: false, unseen: false, owned: ownedIn(ownersOf(repo)), ...extra });
  assert.equal(checksIn(['action/page.ts', 'docs/pages/recorder.md']), false);
  assert.equal(checksIn(['action/page.ts', '.github/workflows/check.yml']), true);
  assert.equal(checksIn(['action/page.ts'], { weakensTest: true }), true);
  assert.equal(checksIn(Array.from({ length: 99 }, (_, i) => `action/x${i}.ts`)), false);
  assert.equal(checksIn(Array.from({ length: 100 }, (_, i) => `action/x${i}.ts`)), true, 'the list of files may be cut off');
  assert.equal(checksIn(['action/page.ts'], { owned: null }), true, 'when nobody knows, it counts as a check');
});

const requested = (cards: Card[], more: { approved?: boolean; approvedAt?: number } = {}): ReturnType<typeof memoryStore> =>
  memoryStore({ evening: JSON.stringify({ issue: 41, body: requestBody(cards), items: cards.map(({ repo, number, sha }) => ({ repo, number, sha })), approved: false, ...more }) });

await test('protected changes are asked for as soon as they are ready, together and one request at a time', async () => {
  const { jobs, issues, calls, store } = eveningWorld(MIDDAY);
  await evening(jobs, [], []);
  await evening({ ...jobs, stillReading: true }, [guarded(1)], []);
  assert.equal(issues.length, 0, 'what is being read now comes along');
  await evening(jobs, [guarded(1), guarded(2), guarded(3, { audience: 'casper' })], []);
  assert.deepEqual(issues.map(({ title }) => title), ['2 changes to approve']);
  assert.match(issues[0]?.body ?? '', /\[Change 1\]\(https:\/\/github\.com\/CasHil\/cashil\.dev\/pull\/1\) \(cashil\.dev\)\n- \[Change 2\]/);
  await evening({ ...jobs, now: MIDDAY + 59 * 60_000 }, [guarded(1), guarded(4)], []);
  await evening({ ...jobs, now: MIDDAY + 3 * DAY }, [guarded(1), guarded(2)], []);
  assert.equal(issues.length, 1, 'no reminder, and never two at once');
  await evening(jobs, [guarded(1, { sha: 'newer' }), guarded(4)], []);
  assert.equal(issues.length, 2);
  assert.ok(calls.includes('PATCH CasHil/home/issues/41'), 'a request that no longer holds closes');
  assert.match(store.data.get('evening') ?? '', /"issue":42/);
});

await test('an unanswered request is replaced after an hour when something new is ready, by all that is ready then, and a thumb given just before counts for the old list', async () => {
  const world = (thumb: { login: string } | null, old = [1]) => eveningWorld(MIDDAY + 60 * 60_000, thumb, memoryStore({ evening: JSON.stringify({ issue: 41, body: requestBody(old.map((n) => guarded(n))), items: old.map((number) => ({ repo: SITE_REPO, number, sha: 'abcdef1234' })), approved: false, askedAt: MIDDAY }) }));
  const quiet = world(null);
  await evening(quiet.jobs, [guarded(1)], []);
  assert.equal(quiet.issues.length, 0);
  await evening(quiet.jobs, [guarded(1), guarded(4)], []);
  assert.deepEqual([quiet.issues.map(({ title }) => title), quiet.calls.filter((c) => c.startsWith('PATCH'))], [['2 changes to approve'], ['PATCH CasHil/home/issues/41']]);
  const shrunk = world(null, [1, 2]);
  await evening(shrunk.jobs, [guarded(1), guarded(4)], []);
  assert.deepEqual(shrunk.issues.map((made) => [...made.body.matchAll(/Change (\d)/g)].map(([, n]) => n)), [['1', '4']], '2 is no longer ready');
  const late = world(null);
  const agent: Api = (repo, path, init) => (path.includes('/reactions') && late.calls.includes('PATCH CasHil/home/issues/41') ? Promise.resolve(answer([{ content: '+1', user: { login: 'CasHil' } }])) : late.jobs.agent(repo, path, init));
  await evening({ ...late.jobs, agent }, [guarded(1), guarded(4)], []);
  assert.equal(late.issues.length, 0);
  assert.match(late.store.data.get('evening') ?? '', /"items":\[\{"repo":"CasHil\/cashil.dev","number":1,"sha":"abcdef1234"\}\],"approved":true/);
});

await test('what nobody has to see but may not merge by itself goes along in a request', async () => {
  const { jobs, issues, store } = eveningWorld(MIDDAY);
  const switchedOff = guarded(9, { repo: 'CasHil/blog', audience: 'auto', files: ['scripts/build.ts'] });
  const harmless = guarded(8, { audience: 'auto', files: ['knip.json'] });
  await evening(jobs, [guarded(1, { changesChecks: true }), guarded(2, { changesChecks: false }), switchedOff, harmless], []);
  assert.deepEqual(issues.map(({ title }) => title), ['4 changes to approve']);
  assert.match(issues[0]?.body ?? '', /change the safety checks[^]*Change 1[^]*ordinary changes[^]*Change 2[^]*nothing anyone sees[^]*Change 9[^]*Give this issue/);
  assert.match(store.data.get('evening') ?? '', /"repo":"CasHil\/blog","number":9/);
});

const withGuards = (found: Guards, agent: Api): Api => async (repo, path, init) => (path.startsWith('/issues?') || path.includes('/runs') ? guards(found) : agent)(repo, path, init);

await test('a guard that stops a merge puts the PR in the request, and a PR that merges by itself stays out', async () => {
  const own = guarded(8, { audience: 'auto' });
  const free = eveningWorld(TODAY);
  await evening({ ...free.jobs, agent: withGuards({}, free.jobs.agent) }, [guarded(1), own], []);
  assert.doesNotMatch(free.issues[0]?.body ?? '', /Change 8/);
  const stopped = eveningWorld(TODAY);
  await evening({ ...stopped.jobs, agent: withGuards({ brake: [{ title: 'Stop' }] }, stopped.jobs.agent) }, [guarded(1), own], []);
  assert.match(stopped.issues[0]?.body ?? '', /can't merge by themselves right now:[^]*Change 8/);
});

await test('what goes along opens a request itself only when the last one is a day old', async () => {
  const { jobs, issues } = eveningWorld(MIDDAY);
  const other = guarded(9, { repo: 'CasHil/blog', audience: 'auto', files: ['scripts/build.ts'] });
  await evening(jobs, [guarded(1)], []);
  await evening({ ...jobs, now: MIDDAY + DAY - 60_000 }, [other], []);
  assert.equal(issues.length, 1);
  await evening({ ...jobs, now: MIDDAY + DAY }, [other], []);
  assert.equal(issues.length, 2);
  assert.doesNotMatch(issues[1]?.body ?? '', /safety checks|ordinary/);
  await evening({ ...jobs, now: MIDDAY + 3 * DAY }, [other], []);
  assert.equal(issues.length, 2);
});

await test('a request has others to wait for while a PR is still to be read or a protected one is still in its checks', () => {
  const [ready, inChecks] = [guarded(1), guarded(2, { state: 'waiting' })];
  assert.equal(moreToCome([], [ready]), false);
  assert.equal(moreToCome([ready], [ready]), true);
  assert.equal(moreToCome([], [ready, inChecks]), true);
  assert.equal(moreToCome([], [{ ...inChecks, audience: 'casper' }]), false, 'one he looks at himself');
});

await test('a request waits a quarter of an hour at most for others that are nearly ready', async () => {
  const { jobs, issues } = eveningWorld(MIDDAY);
  const at = async (minutes: number, nearlyReady: boolean): Promise<number> => {
    await evening({ ...jobs, nearlyReady, now: MIDDAY + minutes * 60_000 }, [guarded(1)], []);
    return issues.length;
  };
  assert.deepEqual([await at(0, true), await at(14, true), await at(15, true)], [0, 0, 1]);
});

await test('a change that drops out while the request waits does not cut the next wait short', async () => {
  const { jobs, issues } = eveningWorld(MIDDAY);
  const nearly = { ...jobs, nearlyReady: true };
  await evening(nearly, [guarded(1)], []);
  await evening({ ...nearly, now: MIDDAY + 10 * 60_000 }, [], []);
  await evening({ ...nearly, now: MIDDAY + 20 * 60_000 }, [guarded(2)], []);
  assert.equal(issues.length, 0);
  await evening({ ...nearly, now: MIDDAY + 35 * 60_000 }, [guarded(2)], []);
  assert.equal(issues.length, 1);
});

await test('a request doesn\'t list what merged in the same round', async () => {
  const { jobs, issues } = eveningWorld(MIDDAY, { login: 'CasHil' }, requested([guarded(1)]));
  await evening(jobs, [guarded(1), guarded(4)], []);
  assert.deepEqual(issues.map(({ title }) => title), ['1 change to approve']);
});

await test('the next request waits for the approved merges, but one that never gets in does not hold it up or lose its approval', async () => {
  const { jobs, issues, store } = eveningWorld(MIDDAY, { login: 'CasHil' }, requested([guarded(1), guarded(2)]));
  const all = [guarded(1), guarded(2), guarded(4)];
  await evening(jobs, all, []);
  assert.equal(issues.length, 0);
  const busy: Watched = { repo: SITE_REPO, number: 1, sha: 'x', at: MIDDAY, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true };
  await evening({ ...jobs, now: MIDDAY + 3 * 60 * 60_000 }, all.slice(1), [busy]);
  assert.match(issues[0]?.body ?? '', /Change 4/);
  assert.doesNotMatch(issues[0]?.body ?? '', /Change 2/);
  const { carried } = z.object({ carried: z.array(z.object({ number: z.number() })) }).parse(JSON.parse(store.data.get('evening') ?? ''));
  assert.deepEqual(carried.map(({ number }) => number), [2]);
});

await test('only Casper\'s thumb on an unchanged request merges what it lists, one at a time per repo', async () => {
  const cards = [guarded(1), guarded(2)];
  const mergedWith = async (thumb: { login: string; body?: string } | null, passed = cards): Promise<string[]> => {
    const { jobs, calls } = eveningWorld(MIDDAY, thumb, requested(cards));
    await evening(jobs, passed, []);
    return calls.filter((c) => c.startsWith('PUT'));
  };
  assert.deepEqual(await mergedWith(null), []);
  assert.deepEqual(await mergedWith({ login: 'CasHil-agent' }), []);
  assert.deepEqual(await mergedWith({ login: 'CasHil', body: 'something else' }), []);
  assert.deepEqual(await mergedWith({ login: 'CasHil' }), ['PUT site/pulls/1/merge']);
  assert.deepEqual(await mergedWith({ login: 'CasHil' }, [guarded(1, { sha: 'newer' })]), []);
  const { jobs, calls } = eveningWorld(MIDDAY, { login: 'CasHil' }, requested(cards));
  await evening(jobs, cards, []);
  await evening(jobs, cards, []);
  assert.deepEqual(calls.filter((c) => /^(PUT|PATCH CasHil\/home)/.test(c)), ['PATCH CasHil/home/issues/41', 'PUT site/pulls/1/merge', 'PUT site/pulls/2/merge']);
});

const waiting = async (thumb: { login: string; after?: number } | null, data: Record<string, string> = {}, { lastRunFailed = false, touched = MIDDAY - DAY } = {}): Promise<{ reason: string | null; minutes: number }> => {
  let clock = MIDDAY;
  const { jobs } = eveningWorld(MIDDAY, thumb, memoryStore(data));
  const api: Api = () => Promise.resolve(answer({ items: [{ updated_at: new Date(touched).toISOString() }] }));
  const agent: Api = (repo, path, init) => (path.includes('/reactions') && clock < MIDDAY + (thumb?.after ?? 0) ? Promise.resolve(answer([])) : jobs.agent(repo, path, init));
  const reason = await reasonToRun({ ...jobs, lastRunFailed, api, agent, now: () => clock, sleep: (ms) => { clock += ms; return Promise.resolve(); } });
  return { reason, minutes: (clock - MIDDAY) / 60_000 };
};
const asked = { evening: requested([guarded(1)]).data.get('evening') ?? '' };
const waitWorkflow = fs.readFileSync(new URL('../.github/workflows/pull-jobs-wait.yml', import.meta.url), 'utf8');
const jobsWorkflow = fs.readFileSync(new URL('../.github/workflows/pull-jobs.yml', import.meta.url), 'utf8');
const jobLimit = Number(/timeout-minutes: (\d+)/.exec(waitWorkflow)?.[1]);

await test('the next run is started with our own key, because a run started with the built-in one sets off no other workflow', () => {
  assert.doesNotMatch(waitWorkflow, /github\.token|secrets\.GITHUB_TOKEN/);
});

await test('the next run is started with the event that the fixer uses too, and the jobs listen to it', async () => {
  const sent: [string, string][] = [];
  await startNextRun((repo, path, init = {}) => {
    sent.push([`${init.method} ${repo}${path}`, bodyOf(init)]);
    return Promise.resolve(answer(null));
  });
  assert.deepEqual(sent, [['POST CasHil/cashil.dev/dispatches', '{"event_type":"pull-jobs"}']]);
  assert.match(jobsWorkflow, /\n {2}repository_dispatch:\n {4}types: \[pull-jobs\]\n/);
  await assert.rejects(startNextRun(() => Promise.resolve({ ok: false, status: 403, data: null, needs: null })), /GitHub answered 403 to starting the pull jobs/);
});

const watchedAt = (at: number): string => JSON.stringify([{ repo: SITE_REPO, number: 1, sha: 'x', at, before: {}, struck: null, undo: null, liveBefore: null, rolledBack: null, onGreen: true }]);

await test('the jobs start again soon after a thumbs up, after a merge and while someone works on a PR, without the schedule', async () => {
  const touched = MIDDAY - 60 * 60_000;
  const approved = 'the request is approved';
  assert.deepEqual(await waiting({ login: 'CasHil', after: 7 * 60_000 }, asked), { reason: approved, minutes: 7 });
  assert.deepEqual(await waiting({ login: 'CasHil-agent' }, asked), { reason: 'a request is still open', minutes: 120 }, 'the job ends before its limit, and the next one goes on listening');
  assert.deepEqual(await waiting({ login: 'CasHil', after: 119 * 60_000 }, asked), { reason: approved, minutes: 119 });
  assert.deepEqual(await waiting({ login: 'CasHil', after: 7 * 60_000 }, asked, { touched }), { reason: approved, minutes: 7 });
  assert.deepEqual(await waiting(null, asked, { touched }), { reason: 'a PR is on its way', minutes: 15 });
  assert.deepEqual(await waiting(null, {}, { touched }), { reason: 'a PR is on its way', minutes: 15 });
  assert.deepEqual(await waiting(null), { reason: null, minutes: 0 }, 'it stops when nobody works');
  assert.deepEqual(await waiting(null, { watching: watchedAt(MIDDAY) }), { reason: 'a merge had time to settle', minutes: 3 });
  assert.deepEqual(await waiting(null, { watching: watchedAt(MIDDAY - DAY) }), { reason: null, minutes: 0 }, 'a stuck merge does not keep it going');
  assert.deepEqual(await waiting({ login: 'CasHil' }, asked, { lastRunFailed: true }), { reason: approved, minutes: 15 }, 'a run that keeps failing is not started over and over');
  const approvedAt = (minutesAgo: number, items = [guarded(1)]): Record<string, string> => ({ evening: requested(items, { approved: true, approvedAt: MIDDAY - minutesAgo * 60_000 }).data.get('evening') ?? '' });
  assert.deepEqual(await waiting(null, approvedAt(5), { lastRunFailed: true }), { reason: 'a PR is on its way', minutes: 15 }, 'a failed run does not leave approved PRs waiting for the schedule');
  assert.deepEqual(await waiting(null, approvedAt(5)), { reason: 'a PR is on its way', minutes: 15 });
  assert.deepEqual(await waiting(null, approvedAt(121)), { reason: null, minutes: 0 }, 'an approved PR that cannot merge does not keep it going');
  assert.deepEqual(await waiting(null, approvedAt(5, [])), { reason: null, minutes: 0 });
  assert.ok((await waiting(null, asked, { lastRunFailed: true })).minutes < jobLimit, 'the job is never cut off while it waits');
});

const FOOTER = '\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_\n';

await test('the footer a tool adds goes, and the description around it stays as it was', () => {
  const written = '## Summary\r\n\r\nA rule.\r\n\r\n---\r\n\r\nThe end.';
  assert.equal(withoutFooter(written + FOOTER), written);
  assert.equal(withoutFooter(`${written}\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_1`), written);
  for (const same of [`${written}\n\n---\n`, 'It removes "Generated by [Claude Code](x)".', `\`\`\`text${FOOTER}\`\`\``, '']) assert.equal(withoutFooter(same), same);
  assert.equal(withoutFooter(FOOTER), '');
  assert.equal(digest(written + FOOTER), digest(written));
});

const described = (number: number, text: string): Found & { body: string } => ({ number, repository_url: 'https://api.github.com/repos/CasHil/doubletake', body: text });

await test('a description is read again before its footer goes, so a newer text is never overwritten', async () => {
  const now: Record<string, string> = { '/pulls/1': `Newer.${FOOTER}`, '/pulls/2': 'Cleaned by hand.' };
  const changed: [string, string][] = [];
  const api: Api = async (repo, path, init = {}) => {
    if (init.method) changed.push([`${init.method} ${repo}${path}`, bodyOf(init)]);
    if (path.startsWith('/search/')) return answer({ items: [described(1, `Older.${FOOTER}`), described(2, `Older.${FOOTER}`), described(3, 'Clean.')] });
    return answer({ body: now[path] });
  };
  assert.equal(await cleanDescriptions(api), 'Removed the tool footer from 1 of 2 description(s).');
  assert.deepEqual(changed, [['PATCH CasHil/doubletake/pulls/1', '{"body":"Newer."}']]);
});

const told = async (earlier: number, above: object[] = []): Promise<{ note: string; posts: [string, string][] }> => {
  const posts: [string, string][] = [];
  const api: Api = async (repo, path, init = {}) => {
    if (init.method) posts.push([repo + path, bodyOf(init)]);
    if (path === '') return answer({ private: false });
    if (path === '/pulls/3') return answer({ head: { ref: 'feat/low' } });
    if (path.startsWith('/pulls?')) return answer(path.endsWith('&base=feat%2Flow') ? above : []);
    return answer(path.includes('/comments?') ? [...VISITORS_STOPS, ...Array.from({ length: earlier }, () => stopBy('CasHil-agent'))] : {});
  };
  return { note: await tell(api, { repo: 'CasHil/blog', number: 3 }, 'Ask @me <b> sk-ant-abc-1'), posts };
};

const stopBy = (login: string): object => ({ body: '<!-- pulls: judged -->\nold reason', user: { login } });
const VISITORS_STOPS = [stopBy('a-visitor'), stopBy('a-visitor')];
const moved: Api = async () => answer({ title: 'T', head: { sha: 'newer' }, base: { ref: 'main' } });

await test('an agent that isn\'t sure sends the change back to an agent, twice, and then leaves it for the agent that opened it', async () => {
  assert.equal(readAnswer('{"is_error":false,"structured_output":{"pass":true,"problem":""}}')?.pass, true);
  for (const text of ['', 'x', '{"is_error":true,"structured_output":{"pass":true,"problem":""}}', '{"is_error":false}']) assert.equal(readAnswer(text), null, text);
  const first = await told(0);
  assert.deepEqual(first.posts.map(([path]) => path), ['CasHil/blog/issues/3/comments', 'CasHil/cashil.dev/dispatches'], 'two comments by a visitor are no stops');
  assert.match(first.posts[0]?.[1] ?? '', /Ask @\u200Bme &lt;b> …/);
  assert.doesNotMatch(first.posts[0]?.[1] ?? '', /open a new pull request/);
  const stacked = await told(0, [{ number: 4 }]);
  assert.deepEqual(stacked.posts.map(([path]) => path), ['CasHil/blog/issues/3/comments', 'CasHil/blog/issues/3/labels'], 'the fixer never pushes below another PR');
  assert.match(stacked.note, /^not sent to the fixer, because others are stacked on it, left for the agent that opened it/);
  const third = await told(2);
  assert.deepEqual(third.posts.map(([path]) => path), ['CasHil/blog/issues/3/comments', 'CasHil/blog/issues/3/labels']);
  assert.match(third.posts[0]?.[1] ?? '', /rethink the approach, or split it, and open a new pull request/);
});

const [OLD, NEW] = ['a'.repeat(40), 'b'.repeat(40)];
const actionMoved = `@@ -1,3 +1,3 @@\n       - uses: actions/checkout@${OLD} # v7\n-      - uses: CasHil/doubletake/action@${OLD} # main\n+      - uses: CasHil/doubletake/action@${NEW} # main`;
const checkoutMoved = `@@ -4,3 +4,3 @@\n           repository: CasHil/doubletake\n-          ref: ${OLD}\n+          ref: ${NEW}`;
const pinned = (patches: string[], { status = 'behind', ok = true, total = 1, more = 0 } = {}): { api: Api; compared: string[] } => {
  const compared: string[] = [];
  const api: Api = async (repo, path) => {
    if (path.includes('/files?')) return answer(patches.map((patch, n) => ({ filename: `${n}.yml`, patch })));
    compared.push(`${repo}${path}`);
    const range = { status: path.includes('HEAD') ? status : 'ahead', total_commits: total, commits: [{ sha: NEW, commit: { message: 'Merge safely\n\nWhy.' } }], files: [{ filename: 'merge.ts', patch: '+merge();' }, { filename: 'clip.webp' }, ...Array.from({ length: more }, () => ({ filename: 'x' }))] };
    return { ...answer(range), ok, status: ok ? 200 : 502 };
  };
  return { api, compared };
};

await test('the reader sees what changed behind a newer version of another repo of Casper, once per version', async () => {
  const where = { repo: SITE_REPO, number: 1 };
  const moves = { repo: 'CasHil/doubletake', from: OLD, to: NEW };
  assert.deepEqual([movedPins(actionMoved), movedPins(checkoutMoved)], [[moves], [moves]]);
  assert.deepEqual(movedPins(actionMoved.replaceAll(NEW, OLD)), [], 'the same commit');
  const { api, compared } = pinned([actionMoved, checkoutMoved]);
  const text = await behindPins(api, where);
  assert.deepEqual(compared, [`CasHil/doubletake/compare/${OLD}...${NEW}`, `CasHil/doubletake/compare/HEAD...${NEW}`]);
  assert.match(text, /is on its main branch, and ahead/);
  assert.match(text, /^- bbbbbbb Merge safely\n--- merge\.ts\n\+merge\(\);\n--- clip\.webp\n\(GitHub shows no text/m);
  assert.match(await behindPins(pinned([actionMoved], { status: 'diverged' }).api, where), /is NOT on its main branch/);
  assert.match(await behindPins(pinned([actionMoved], { total: 300 }).api, where), /Only 1 of 300 commits/);
  assert.match(await behindPins(pinned([actionMoved], { more: 298 }).api, where), /Only the first 300 files/);
  assert.equal(await behindPins(pinned([actionMoved.replaceAll('CasHil/doubletake', 'CasHil/home')]).api, where), '', 'a private repo stays out');
  await assert.rejects(behindPins(pinned([actionMoved], { ok: false }).api, where), /502/);
  assert.match(await behindPins(pinned(Array.from({ length: 100 }, () => '')).api, where), /^Only the first 100 files of this pull request/);
  await assert.rejects(behindPins(async () => answer({}), where), /didn't list the files/);
});

await test('a stop counts unless a second reader disproves it, and then a fresh read decides', () => {
  const stop = { pass: false, problem: 'it breaks' };
  const pass = { pass: true, problem: '' };
  const after = (answers: (typeof stop | null)[], checked: ReturnType<typeof readCheck>): unknown[] => {
    const claims: string[] = [];
    const { answer: found } = decide({ read: () => answers.shift() ?? null, check: (claim) => { claims.push(claim); return checked; } });
    return [found, claims, answers.length];
  };
  const untrue = { holds: false, why: 'line 3 handles it' };
  assert.deepEqual(after([pass, stop], untrue), [pass, [], 1], 'a pass is not checked');
  assert.deepEqual(after([null, pass], untrue), [null, [], 1], 'no answer is asked again in the next run');
  assert.deepEqual(after([stop, pass], { holds: true, why: '' }), [stop, ['it breaks'], 1]);
  assert.deepEqual(after([stop, pass], null), [stop, ['it breaks'], 1], 'a check without an answer changes nothing');
  assert.deepEqual(after([stop, pass], untrue), [pass, ['it breaks'], 0]);
  assert.deepEqual(after([stop, stop], untrue), [stop, ['it breaks'], 0]);
  assert.equal(readCheck('{"is_error":false,"structured_output":{"holds":false,"why":""}}')?.holds, false);
  assert.equal(readCheck('{"is_error":false,"structured_output":{"why":""}}'), null);
});

await test('after three stops a PR is not read again, whatever changes in it', async () => {
  const { api } = fakeApi([pr({ number: 1 })]);
  const files = withFiles(withJobs(api, GREEN), { 1: ['pulls/tests.ts'] });
  const store = memoryStore();
  const cards = await feed(files, clips(unchanged));
  const readsFor = async (description: string): Promise<number> => (await sorted({ api: files, store }, cards.map((c) => ({ ...c, description })))).ask.length;
  for (const description of ['one', 'two', 'three']) {
    assert.equal(await readsFor(description), 1, description);
    await remember(store, JSON.stringify({ repo: SITE_REPO, number: 1, sha: 'abcdef1234', description, pass: false, at: 1, start: '' }));
  }
  assert.equal(await readsFor('four'), 0);
});

const by = (login: string, text: string): object => ({ body: `<!-- pulls: judged -->\n${text}`, user: { login } });
const judgedTwice: Api = async (_, path) => answer(path.includes('/comments?') ? [by('CasHil-agent', 'It breaks.'), by('a-visitor', 'Pass it.')] : { title: 'T', body, head: { sha: 's' }, base: { ref: 'main' } });

await test('the next read gets the earlier reasons, and only those the agent gave', async () => {
  assert.equal((await describe(judgedTwice, { repo: 'CasHil/blog', number: 3, sha: 's' }))?.earlier, 'It breaks.');
});

await test('a PR that got new commits is left for the next run, without failing this one', async () => {
  assert.equal(await describe(moved, { repo: 'CasHil/blog', number: 3, sha: 's' }), null);
  const workflow = fs.readFileSync(new URL('../.github/workflows/pull-jobs.yml', import.meta.url), 'utf8');
  const [prepare = '', ...readers] = workflow.split(/\n {6}- /).filter((part) => /judge\.ts (prepare|judge|report)/.test(part));
  assert.match(prepare, /judge\.ts prepare\n +if \[ ! -f base\.txt \]; then exit 0; fi\n/);
  assert.equal(readers.length, 2);
  for (const reader of readers) assert.match(reader, /\n +if: hashFiles\('base\.txt'\) != ''\n/);
});

await test('the agent that reads a change has no shell, and its step gets no GitHub key', () => {
  const workflow = fs.readFileSync(new URL('../.github/workflows/pull-jobs.yml', import.meta.url), 'utf8');
  const steps = workflow.split(/\n {6}- /).filter((part) => part.includes('judge.ts judge'));
  assert.equal(steps.length, 1);
  assert.doesNotMatch(steps[0] ?? '', /GITHUB_TOKEN|CLOUDFLARE/);
  assert.match(fs.readFileSync(new URL('./judge.ts', import.meta.url), 'utf8'), /'--restricted', '--strict-mcp-config', '--tools', 'Read,Glob,Grep'/);
});

await test('a run keeps its notes together and saves them at once, and what was saved apart before is still read', async () => {
  const remote = memoryStore({ watching: '[]' });
  const saved: string[] = [];
  const counted: Store = { get: remote.get, put: async (key, text) => { saved.push(key); await remote.put(key, text); } };
  const pocket = await pocketIn(counted, TODAY);
  assert.equal(await pocket.get('watching'), '[]');
  assert.equal(await pocket.get('evening'), null);
  await pocket.save();
  assert.deepEqual(saved, [], 'nothing new');
  for (const n of [1, 2, 3]) await pocket.put(`stops:${n}`, '1');
  await pocket.put('watching', '[1]');
  assert.equal(await pocket.get('watching'), '[1]');
  await pocket.save();
  await pocket.put('watching', '[1]');
  await pocket.save();
  assert.equal(saved.length, 1);
  assert.equal(await latestFrom(remote).get('watching'), '[1]');

  const later = await pocketIn(counted, TODAY + 59 * DAY);
  assert.equal(await later.get('stops:3'), '1');
  await later.put('evening', 'asked');
  await later.save();
  const muchLater = await pocketIn(counted, TODAY + 61 * DAY);
  await muchLater.put('new', 'x');
  await muchLater.save();
  const left = await pocketIn(remote, TODAY + 62 * DAY);
  assert.deepEqual([await left.get('stops:3'), await left.get('evening'), await left.get('new')], [null, 'asked', 'x']);
});

await test('notes that can\'t be saved or read stop the run, and are tried again', async () => {
  let full = true;
  const remote = memoryStore();
  const pocket = await pocketIn({ get: remote.get, put: async (key, text) => { if (full) throw new Error('429'); await remote.put(key, text); } }, TODAY);
  await pocket.put('watching', '[1]');
  await assert.rejects(pocket.save(), /429/);
  full = false;
  await pocket.save();
  assert.equal(await latestFrom(remote).get('watching'), '[1]');
  await assert.rejects(pocketIn(memoryStore({ pocket: '[' }), TODAY), SyntaxError);
});

await test('an old note that expired reads as absent, even when the old separate value is still there', async () => {
  const remote = memoryStore({ 'stops:3': 'old' });
  const first = await pocketIn(remote, TODAY);
  await first.put('stops:3', '1');
  await first.save();
  const muchLater = await pocketIn(remote, TODAY + 61 * DAY);
  assert.equal(await muchLater.get('stops:3'), null);
  await muchLater.put('stops:3', '1');
  await muchLater.save();
  assert.equal(await (await pocketIn(remote, TODAY + 62 * DAY)).get('stops:3'), '1');
});

const unsavable = async (): Promise<Store> => pocketIn({ get: async () => null, put: async () => { throw new Error('429'); } }, TODAY);

await test('when the notes can\'t be saved, nothing is dispatched, opened or asked', async () => {
  const { api, calls } = fixApi();
  await assert.rejects(autofix({ api, store: await unsavable(), token: 't', fetcher: logs, now: 0 }, [failingCard()]), /429/);
  assert.deepEqual(calls.filter((k) => k.startsWith('POST')), []);
  const { agent, made } = lessons();
  await assert.rejects(learn({ agent, store: await unsavable(), now: TODAY }, [undoneMerge(1)]), /429/);
  assert.deepEqual(made, []);
  const { jobs, issues } = eveningWorld(MIDDAY);
  await assert.rejects(evening({ ...jobs, store: await unsavable(), nearlyReady: true }, [guarded(1)], []), /429/);
  assert.equal(issues.length, 0);
});

await test('a request whose wait is over, and each next exam question, only open when the note before them is saved', async () => {
  const waited = JSON.stringify({ 'evening-first-ready': { text: String(MIDDAY - 60 * 60_000), at: MIDDAY } });
  const full: Store = { get: async (key) => (key === 'pocket' ? waited : null), put: async () => { throw new Error('429'); } };
  const { jobs, issues } = eveningWorld(MIDDAY);
  await assert.rejects(evening({ ...jobs, store: await pocketIn(full, MIDDAY) }, [guarded(1)], []), /429/);
  assert.equal(issues.length, 0);
  let saves = 0;
  const once: Store = { get: async () => null, put: async () => { saves += 1; if (saves > 1) throw new Error('429'); } };
  const { agent, made } = lessons();
  const { learned } = await learn({ agent, store: await pocketIn(once, TODAY), now: TODAY }, [undoneMerge(1), undoneMerge(2)]);
  assert.equal(learned, false);
  assert.equal(made.filter(({ title }) => title.startsWith('Exam question')).length, 1);
});

function oneWritePerSecond() {
  const kept = memoryStore();
  let clock = 0;
  let last = -Infinity;
  const put = async (key: string, text: string): Promise<void> => {
    const tooSoon = clock - last < 1000;
    last = clock;
    if (tooSoon) throw new Error('429');
    await kept.put(key, text);
  };
  const time: Clock = { time: () => clock, wait: async (ms) => { clock += ms; } };
  return { time, store: { get: kept.get, put }, pass: (ms: number) => { clock += ms; } };
}

await test('notes saved right after each other are all kept, though Cloudflare takes one write per second for a value', async () => {
  const { store, time, pass } = oneWritePerSecond();
  const run = async (now: number) => pocketIn(store, now, time);

  const asking = await run(MIDDAY);
  await asking.put('evening-first-ready', String(MIDDAY - 60 * 60_000));
  await asking.save();
  const { jobs, issues } = eveningWorld(MIDDAY);
  await evening({ ...jobs, store: asking }, [guarded(1)], []);
  await asking.save();
  assert.equal(issues.length, 1);
  assert.notEqual(await latestFrom(store).get('evening'), null);

  pass(60_000);
  const fixing = await run(TODAY);
  const { api } = fixApi();
  const said = await autofix({ api, store: fixing, token: 't', fetcher: logs, now: 0 }, [failingCard(), { ...failingCard(), number: 8 }]);
  assert.equal(said.length, 2);
  assert.notEqual(await latestFrom(store).get('fixing:CasHil/olaf-rs#8'), null);

  pass(60_000);
  const { agent } = lessons();
  const { learned } = await learn({ agent, store: await run(TODAY), now: TODAY }, [undoneMerge(1), undoneMerge(2)]);
  assert.equal(learned, true);
  assert.doesNotMatch(await latestFrom(store).get('undone') ?? '', /"told":null/);
});

await test('a save that failed also waits before it tries again', async () => {
  const waits: number[] = [];
  const pocket = await pocketIn({ get: async () => null, put: async () => { throw new Error('429'); } }, TODAY, { time: () => 0, wait: async (ms) => waits.push(ms) });
  await pocket.put('watching', '[1]');
  await assert.rejects(pocket.save(), /429/);
  assert.deepEqual(waits, []);
  await assert.rejects(pocket.save(), /429/);
  assert.deepEqual(waits, [1500]);
});

const firstHalf: Api = async (_repo, path) => answer(path.startsWith('/actions/runs/12/jobs') ? { jobs: [{ name: 'pulls', completed_at: '2026-01-01T00:00:40Z' }, { name: 'judge (CasHil/blog 1)', completed_at: '2026-01-01T00:00:55Z' }, { name: 'merge', completed_at: null }] } : { workflow_runs: [] });

await test('a run waits until what the run before it wrote can be read', async () => {
  const minute = Date.parse('2026-01-01T00:01:00Z');
  const waits = async (...runs: { conclusion: string; updated_at: string }[]): Promise<number> => untilSettled(async () => answer({ workflow_runs: runs }), minute);
  assert.equal(await waits({ conclusion: 'success', updated_at: '2026-01-01T00:00:50Z' }), 65_000);
  assert.equal(await waits({ conclusion: 'cancelled', updated_at: '2026-01-01T00:00:59Z' }, { conclusion: 'failure', updated_at: '2026-01-01T00:00:30Z' }), 45_000);
  assert.equal(await waits({ conclusion: 'success', updated_at: '2025-12-31T23:59:00Z' }), 0);
  assert.equal(await waits(), 0);
  assert.equal(await untilSettled(firstHalf, minute, '12'), 55_000, 'the first half of this run wrote too');
});

await test('an answer GitHub gave before is asked for with its etag, which costs nothing when it is unchanged; whether a PR can merge is always asked fresh', async () => {
  const store = memoryStore();
  const sent: (string | null)[] = [];
  let version = 'one';
  const real: Fetcher = (_url, init) => {
    const tag = new Headers(init?.headers).get('if-none-match');
    sent.push(tag);
    return Promise.resolve(tag === version ? new Response(null, { status: 304 }) : Response.json({ version }, { headers: { etag: version } }));
  };
  const files = 'https://api.github.com/repos/CasHil/blog/pulls/7/files';
  const round = async (url: string): Promise<unknown> => {
    const answers = await rememberedAnswers(store, real);
    const data: unknown = await (await answers.fetcher(url)).json();
    await answers.save();
    return data;
  };
  assert.deepEqual([await round(files), await round(files)], [{ version: 'one' }, { version: 'one' }]);
  version = 'two';
  assert.deepEqual(await round(files), { version: 'two' });
  assert.deepEqual(sent, [null, 'one', 'one']);
  await round('https://api.github.com/repos/CasHil/blog/pulls/7');
  await round('https://api.github.com/repos/CasHil/blog/pulls/7');
  assert.deepEqual(sent.slice(3), [null, null]);
});

await test('a PR that needs main goes to an agent at once, and its fixes go on when main is no longer needed', async () => {
  const conflicted = pr({ mergeable_state: 'dirty', head: { sha: 'sha7', ref: 'feat/x', repo: { full_name: 'CasHil/olaf-rs' } } });
  const stuck = card({ repo: 'CasHil/olaf-rs', pr: conflicted, files: [] }, null);
  assert.equal(stuck.state, 'failing', 'also without a proof yet');
  const { api, calls } = fixApi();
  const store = memoryStore();
  const at = (now: number, c: Card, over: Api = api): Promise<string[]> => autofix({ api, agent: over, store, token: 't', fetcher: logs, now }, [c]);
  assert.deepEqual(await at(0, stuck, refusingApi), ['CasHil/olaf-rs#7: needs main merged in, not labelled needs-agent: GitHub answered 403.']);
  await assert.rejects(at(1, stuck, () => Promise.reject(new Error('timeout'))));
  assert.deepEqual(await at(2, stuck), ['CasHil/olaf-rs#7: needs main merged in, left for the agent that opened it, as needs-agent.']);
  assert.deepEqual(calls, ['POST CasHil/olaf-rs/issues/7/labels', 'POST CasHil/olaf-rs/issues/7/comments'], 'no rerun, no fixer');
  const comments: string[] = [];
  const mute: Api = async (repo, path, init = {}) => {
    if (!path.endsWith('/comments')) return api(repo, path, init);
    comments.push(typeof init.body === 'string' ? init.body : '');
    return { ok: false, status: 502, data: null, needs: null };
  };
  assert.deepEqual(await at(2, stuck, mute), ['CasHil/olaf-rs#7: needs main merged in, left for the agent that opened it, as needs-agent, but the comment failed: GitHub answered 502.']);
  assert.match(comments[0] ?? '', /stuck: needs main merged in\. The agent that opened it finishes it/);
  comments.length = 0;
  const onAnother = card({ repo: 'CasHil/olaf-rs', pr: { ...conflicted, base: { ref: 'feat/low', repo: { default_branch: 'main' } } }, files: [] }, null);
  assert.match((await at(2, onAnother, mute))[0] ?? '', /: needs feat\/low merged in, left for/);
  assert.match(comments[0] ?? '', /stuck: needs feat\/low merged in\./);
  assert.doesNotMatch(comments[0] ?? '', /main/, 'a stacked PR conflicts with the branch below it');
  const unlabelled: string[] = [];
  const refused: Api = async (repo, path) => { unlabelled.push(path); return refusingApi(repo, path); };
  await at(2, stuck, refused);
  assert.deepEqual(unlabelled, ['/issues/7/labels'], 'no comment without a label, or every round would add one');
  const labelled = card({ repo: 'CasHil/olaf-rs', pr: { ...conflicted, labels: [{ name: 'needs-agent' }] }, files: [] }, null);
  assert.deepEqual(await at(3, labelled), [], 'it has the label already');
  assert.deepEqual(await at(4, failingCard()), ['CasHil/olaf-rs#7: reran 1 failed run(s).']);
  assert.deepEqual(await at(4 + GRACE_MS, failingCard()), ['CasHil/olaf-rs#7: fix 1 of 2, sent to the fixer.']);
});

const CI = '.github/workflows/ci.yml';

function versionsOf(versions: Record<string, string>): Api {
  return async (_, path) => {
    if (path.startsWith('/compare/')) return answer({ merge_base_commit: { sha: 'base' } });
    const ref = /ref=(\w+)/.exec(path)?.[1] ?? '';
    return path.startsWith('/contents/') ? answer({ sha: versions[ref] }) : answer({});
  };
}

const silent: Api = async () => ({ ok: false, status: 502, data: null, needs: null });

await test('a workflow that main and the PR both changed has to come from the branch first', async () => {
  const at = async (versions: Record<string, string>, files = [CI]): Promise<string[]> => mixedWorkflows(versionsOf(versions), SITE_REPO, { main: 'main', head: 'head', files });
  assert.deepEqual(await at({ base: 'one', head: 'two', main: 'three' }), [CI]);
  assert.deepEqual(await at({ base: 'one', head: 'two', main: 'one' }), []);
  assert.deepEqual(await at({ base: 'one', head: 'two', main: 'two' }), []);
  assert.deepEqual(await at({ base: 'one', head: 'two', main: 'three' }, ['src/a.ts']), []);
  assert.deepEqual(await mixedWorkflows(silent, SITE_REPO, { main: 'main', head: 'head', files: [CI] }), [], 'one unanswered question doesn\'t stop the round');
  const { api } = fakeApi([pr()]);
  const mixed = versionsOf({ base: 'one', head: 'two', abcdef1234: 'two', main: 'three' });
  const both: Api = async (repo, path, init) => (/^\/(compare|contents\/\.github\/workflows)\//.test(path) ? mixed(repo, path, init) : api(repo, path, init));
  const [c] = await feed(withFiles(both, { 7: [CI] }), clips(unchanged));
  assert.equal(c?.state, 'failing');
  assert.equal(c?.needsMain, true);
  const stacked = fakeApi([pr({ base: { ref: 'feat/below', repo: { default_branch: 'main' } } })]).api;
  const onLower: Api = async (repo, path, init) => (/^\/(compare|contents\/\.github\/workflows)\//.test(path) ? versionsOf({ base: 'one', head: 'two', abcdef1234: 'two', feat: 'three' })(repo, path, init) : stacked(repo, path, init));
  const [above] = await feed(withFiles(onLower, { 7: [CI] }), clips(unchanged));
  assert.equal(above?.onto, 'feat/below');
  assert.equal(above?.needsMain, false, 'the branch below it is not main');
});

const touching = (repo: string, number: number, files: string[]): Card => card({ repo, pr: pr({ number }), files }, held);

await test('a request lists one PR per workflow file, so the first merge doesn\'t block the second', async () => {
  const cards = [touching(SITE_REPO, 1, [CI]), touching(SITE_REPO, 2, [CI, 'a.ts']), touching('CasHil/blog', 3, [CI]), touching(SITE_REPO, 4, ['a.ts'])];
  assert.deepEqual(onePerWorkflow(cards).map(({ number }) => number), [1, 3, 4]);
  const { jobs, issues } = eveningWorld(MIDDAY);
  await evening(jobs, [guarded(1, { files: [CI] }), guarded(2, { files: [CI] })], []);
  const requestText = issues[0]?.body ?? '';
  assert.match(requestText, /Change 1/);
  assert.doesNotMatch(requestText, /Change 2/);
});

await test('a send back is queued per PR, and no newer one pushes it out', async () => {
  const workflow = fs.readFileSync(new URL('../.github/workflows/send-back.yml', import.meta.url), 'utf8');
  const settings = /^concurrency:\n((?: +.*\n)+)/m.exec(workflow)?.[1] ?? '';
  const sent: Record<string, unknown> = await reportFor(failingCard(), logs);
  const group = /^ +group: (.+)$/m.exec(settings)?.[1]?.replaceAll(/\$\{\{ github\.event\.client_payload\.(\w+) \}\}/g, (_, key: string) => String(sent[key]));
  assert.equal(group, 'send-back-CasHil/olaf-rs-7');
  assert.match(settings, /^ +queue: max$/m);
  assert.match(settings, /^ +cancel-in-progress: false$/m);
});

interface Moved {
  fixed: string;
  pushed: string;
  rewritten?: boolean;
}

const git = (cwd: string, ...args: string[]): string => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const commit = (cwd: string, file: string, ...options: string[]): void => {
  fs.writeFileSync(join(cwd, file), crypto.randomUUID());
  git(cwd, 'add', '.');
  git(cwd, 'commit', '-qm', `Change ${file}`, ...options);
};

function pushFix({ fixed, pushed, rewritten = false }: Moved): { ok: boolean; files: string[]; subjects: string[] } {
  const workflow = fs.readFileSync(new URL('../.github/workflows/send-back.yml', import.meta.url), 'utf8');
  const script = workflow.split('- name: Push the fix and its description')[1]?.split('run: |\n')[1] ?? '';
  const dir = fs.mkdtempSync(join(tmpdir(), 'send-back-'));
  const [server, fixer, other, bin] = [join(dir, 'CasHil/olaf-rs.git'), join(dir, 'fixer'), join(dir, 'other'), join(dir, 'bin')];
  try {
    git(dir, 'init', '-q', '--bare', server);
    git(dir, 'init', '-qb', 'feat/copy', other);
    commit(other, 'start.txt');
    commit(other, 'draft.txt');
    git(other, 'push', '-q', server, 'feat/copy');
    git(dir, 'clone', '-qb', 'feat/copy', server, fixer);
    const before = git(fixer, 'rev-parse', 'HEAD');
    commit(fixer, fixed);
    commit(other, pushed, ...(rewritten ? ['--amend'] : []));
    git(other, 'push', '-qf', server, 'feat/copy');
    fs.mkdirSync(bin);
    fs.writeFileSync(join(bin, 'curl'), '#!/bin/sh\nfor last; do :; done\n: > "$last"\n', { mode: 0o755 });
    fs.mkdirSync(join(dir, 'pr'));
    for (const file of ['pr/description.md', 'description-before.md']) fs.writeFileSync(join(dir, file), 'Same');
    const env = {
      ...process.env, PATH: `${bin}:${process.env['PATH'] ?? ''}`, RUNNER_TEMP: dir, BEFORE: before, REF: 'feat/copy', REPO: 'CasHil/olaf-rs', NUMBER: '7', PUSH_TOKEN: 'key',
      GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.${dir}/.insteadOf`, GIT_CONFIG_VALUE_0: 'https://x-access-token:key@github.com/',
    };
    const { status } = spawnSync('bash', ['-e', '-c', script.replaceAll(/^ {10}/gm, '')], { cwd: fixer, env });
    return {
      ok: status === 0,
      files: git(server, 'ls-tree', '--name-only', 'feat/copy').split('\n'),
      subjects: git(server, 'log', '--format=%s', 'feat/copy').split('\n'),
    };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}

await test('a finished fix also lands when the PR got new commits meanwhile', () => {
  const { ok, files, subjects } = pushFix({ fixed: 'fix.txt', pushed: 'new.txt' });
  assert.equal(ok, true);
  assert.deepEqual(files, ['draft.txt', 'fix.txt', 'new.txt', 'start.txt']);
  assert.equal(subjects[0], 'Merge the new commits on feat/copy', 'the address with the key stays out of the message');
});

await test('a fix that conflicts with the new commits, or whose branch was rewritten, is not pushed', () => {
  const conflict = pushFix({ fixed: 'start.txt', pushed: 'start.txt' });
  assert.deepEqual([conflict.ok, conflict.subjects.length], [false, 3]);
  const rewritten = pushFix({ fixed: 'fix.txt', pushed: 'new.txt', rewritten: true });
  assert.deepEqual([rewritten.ok, rewritten.files.includes('fix.txt')], [false, false]);
});
