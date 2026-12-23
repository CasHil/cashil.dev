import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { z } from 'zod';
import { autofix, GRACE_MS, logTail, MAX_FIXES, nextStep } from './lib/autofix.ts';
import { onlyAddsTests, TEST_RULES, type FileChange } from './lib/added-tests.ts';
import { audience, onlyLowered } from './lib/audience.ts';
import { onlyVersionsMoved } from '../scripts/doors.ts';
import { cleanBranches, CLOSED_FOR, finished, type Pulls } from './lib/branches.ts';
import type { Card, State } from './lib/card.ts';
import { card, cardFor, checksFailed, feed, longSummary, merge, mergeUnreviewed, refusal, verdict, type Answer, type Api } from './lib/feed.ts';
import { kvStore, type Fetcher, type Store } from './lib/kv.ts';
import { numbersOf, readNumbers, readyAt, revertsIn, track, type Merged } from './lib/metrics.ts';
import { duration, rowsOf, type Numbers, type Week } from './lib/numbers.ts';
import { publish, reportOf } from './lib/report.ts';

type Pull = Parameters<typeof verdict>[0];
type Proof = NonNullable<Parameters<typeof verdict>[1]>;
interface Found {
  number: number;
  repository_url: string;
}

const body = '## Summary\n\n<!-- hint -->\nThe copy button says Copied.\n\nMore detail.\n\n## Criteria\n\n1. x';
const pr = (extra: Partial<Pull> = {}): Pull => ({
  number: 7,
  body,
  draft: false,
  mergeable_state: 'clean',
  head: { sha: 'abcdef1234', ref: 'feat/copy', repo: { full_name: 'CasHil/cashil.dev' } },
  base: { ref: 'main' },
  ...extra,
});
const held: Proof = { problems: [], none: null, criteria: [{ n: 1, title: 'Copied', ok: true, error: null }], allSame: false };

await test('verdict: ready only when clean and every criterion holds', () => {
  assert.equal(verdict(pr(), held), 'ready');
  assert.equal(verdict(pr(), null), 'waiting');
  assert.equal(verdict(pr({ draft: true }), held), 'draft');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), held), 'waiting');
  assert.equal(verdict(pr({ mergeable_state: 'unknown' }), held), 'waiting');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held, false, true), 'waiting');
  assert.equal(verdict(pr(), { ...held, problems: ['no criteria'] }), 'failing');
  assert.equal(verdict(pr(), { ...held, criteria: [{ ok: false, error: null }] }), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), null, true), 'failing');
});

const answer = (data: unknown): Answer => ({ ok: true, status: 200, data, needs: null });

function onBaseOf(path: string, all: Pull[]): Pull[] {
  const base = /[?&]base=([^&]+)/.exec(path)?.[1];
  return all.filter((p) => !base || p.base?.ref === decodeURIComponent(base));
}

function fakeApi(prs: Pull[], homePrs: Pull[] = [], others: Found[] = []): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const api: Api = async (repo, path, init = {}) => {
    if (repo === '') {
      calls.push(`GET search`);
      const items = [
        ...prs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/cashil.dev' })),
        ...homePrs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/home' })),
        ...others,
      ];
      return answer({ items });
    }
    if (repo === 'CasHil/olaf-rs') return answer(pr({ number: 4, head: { sha: 'o', ref: 'fix', repo: { full_name: repo } } }));
    calls.push(`${init.method ?? 'GET'} ${repo === 'CasHil/home' ? 'home' : 'site'}${path}`);
    if (repo === 'CasHil/home') return answer(path.startsWith('/pulls?') ? onBaseOf(path, homePrs) : homePrs[0]);
    if (path.startsWith('/pulls?')) return answer(onBaseOf(path, prs).map(({ number }) => ({ number })));
    const n = /^\/pulls\/(\d+)$/.exec(path);
    if (n) return answer(prs.find((p) => p.number === Number(n[1])));
    return answer({});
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
  const { api } = fakeApi([pr({ number: 1, mergeable_state: 'blocked' }), pr({ number: 2 }), pr({ number: 3, draft: true })], [home]);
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
  const { api, calls } = fakeApi([pr({ mergeable_state: 'blocked' })]);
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

const sevenApi: Api = async (_repo, path) => answer(path === '/pulls/7' ? pr() : {});

await test('a site PR waits for the results of its own commit', async () => {
  const target = { repo: 'CasHil/informatica', number: 7 };
  assert.equal((await cardFor(sevenApi, target, clips(held)))?.state, 'ready');
  assert.equal((await cardFor(sevenApi, target, clips(held, 'abcdef1999')))?.state, 'waiting');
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
  const notReady = fakeApi([pr({ mergeable_state: 'blocked' })]);
  assert.match((await merge(notReady.api, site, clips(held))).message, /waiting/);
  assert.match((await merge(fakeApi([pr()]).api, site, clips(null))).message, /waiting/);
  assert.ok(!notReady.calls.some((c) => c.startsWith('PUT')));
});

await test('merge merges the seen commit and deletes the branch', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.deepEqual(await merge(api, { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' }, clips(held)), { ok: true, message: 'Merged #7.' });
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

void test('a write the token may not do says which repo and which permission', () => {
  const blocked = refusal('CasHil/blog', { ok: false, status: 403, needs: 'contents=write,pull_requests=write', data: { message: 'Resource not accessible by personal access token' } });
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /may not write to CasHil\/blog\. It needs contents=write, pull_requests=write\./);
  assert.match(refusal('CasHil/blog', { ok: false, status: 403, needs: null, data: null }).message, /^The review token may not write to CasHil\/blog\. Add/);
  assert.equal(refusal('CasHil/blog', { ok: false, status: 405, needs: null, data: { message: 'Pull Request is not mergeable' } }).message, 'Pull Request is not mergeable');
  assert.equal(refusal('CasHil/blog', { ok: false, status: 500, needs: null, data: null }).message, 'GitHub answered 500');
});

function memoryStore(entries: Record<string, string> = {}): Store & { data: Map<string, string> } {
  const data = new Map(Object.entries(entries));
  return { data, get: async (k) => data.get(k) ?? null, put: async (k, v) => { data.set(k, v); } };
}

function stackApi(prs: Pull[]): { api: Api; calls: string[] } {
  const calls: string[] = [];
  const api: Api = async (_repo, path, init = {}) => {
    calls.push(`${init.method ?? 'GET'} ${path}`);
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
  const c: Card = { ...card('CasHil/cashil.dev', stacked, held), audience: 'auto' };
  assert.deepEqual([c.state, c.onto], ['ready', 'feat/low']);
  assert.deepEqual(await mergeUnreviewed(api, [c], clips(held)), []);
  assert.deepEqual(await merge(api, site7, clips(held)), { ok: false, message: '#7 sits on feat/low, not main. Merge the PR below it first.' });
  assert.ok(!calls.some((call) => call.startsWith('PUT')));
});

await test('merging the bottom PR moves the PRs above onto main before deleting its branch', async () => {
  const { api, calls } = stackApi([onBranch(6, 'feat/low', 'main'), onBranch(7, 'feat/mid', 'feat/low'), onBranch(9, 'feat/side', 'feat/low')]);
  assert.deepEqual(await merge(api, { ...site7, number: 6, sha: 'sha6' }, clips(held)), { ok: true, message: 'Merged #6.' });
  assert.deepEqual(calls.filter((c) => !c.startsWith('GET')), ['PUT /pulls/6/merge', 'PATCH /pulls/7', 'PATCH /pulls/9', 'DELETE /git/refs/heads/feat/low']);
});

await test('a summary over 50 words fails the card and says why, so a PR stays small enough to read at a glance', () => {
  const long = `## Summary\n\n<!-- a hint that does not count -->\n${'word '.repeat(51)}\n\n## Criteria\n\n${'x '.repeat(300)}`;
  assert.match(longSummary(long) ?? '', /^The summary is 51 words\. Keep it to 50/);
  assert.equal(longSummary(`## Summary\n\n${'word '.repeat(50)}\n\n\`\`\`text\n${'sketch '.repeat(40)}\n\`\`\``), null);
  assert.equal(verdict(pr({ body: long }), held), 'failing');
  assert.equal(verdict(pr(), held), 'ready');
  assert.deepEqual(card('CasHil/home', pr({ body: long }), null).problems, [longSummary(long)]);
});

const site = (files: string[], unseen = false) => audience({ repo: 'CasHil/cashil.dev', files, unseen });
const HOME_LIST = { doors: ['.github/*', '.claude/*', '.pre-commit-config.yaml', '.gitleaks.toml', 'AGENTS.md', 'CLAUDE.md', 'tooling/scripts/*', 'tooling/global-rules/*', 'tooling/skills/sources.json'], except: ['tooling/global-rules/*.test.ts'] };
const home = (files: string[]) => audience({ repo: 'CasHil/home', files, unseen: false, doors: HOME_LIST });

await test('internal PRs need no review: tests, tooling that decides nothing, and notes', () => {
  assert.equal(site(['pulls/README.md', 'pulls/tests.ts']), 'auto');
  assert.equal(site(['scripts/stats.ts', 'src/App.test.tsx', 'README.md']), 'auto');
  assert.equal(home(['money/banks.md', 'INDEX.md']), 'auto');
  assert.equal(home(['tooling/projects/life-map/README.md', 'tooling/projects/xir-lineage/run.py']), 'auto');
});

await test('a change to what visitors get, or to the checks, always waits for Casper', () => {
  assert.equal(site(['src/components/Hero.tsx']), 'casper');
  assert.equal(site(['public/robots.txt'], true), 'casper');
  assert.equal(site(['index.html'], true), 'casper');
  assert.equal(site(['functions/stats.ts'], true), 'casper');
  assert.equal(site(['pulls/run.ts', '.github/workflows/ci.yml']), 'casper');
  assert.equal(site(['pulls/lib/audience.ts']), 'casper');
  assert.equal(site(['lint/baseline.json']), 'casper');
  assert.equal(home(['tooling/projects/slidev-brand']), 'casper');
  assert.equal(home(['tooling/projects/agentic-engineering-talk/slides.md']), 'casper');
  assert.equal(home(['tooling/scripts/check_kb.py']), 'casper');
  assert.equal(home(['tooling/skills/tdd/SKILL.md', 'tooling/skills/sources.json']), 'casper');
  assert.equal(home(['AGENTS.md']), 'casper');
  for (const file of ['pulls/run.ts', 'pulls/lib/feed.ts', 'agents/run.ts', 'agents/credit-run.md', 'scripts/check-runs.ts', 'vitest.config.ts', 'pnpm-workspace.yaml', '.npmrc', 'src/.oxlintrc.json', 'src/setupTests.ts']) assert.equal(site([file], true), 'casper', file);
  for (const file of ['tooling/global-rules/rules.md', 'tooling/Global-Rules/install.py']) assert.equal(home([file]), 'casper', file);
  assert.equal(home(['tooling/global-rules/install.test.ts']), 'auto');
  assert.equal(audience({ repo: 'CasHil/home', files: ['me/voice.md'], unseen: false }), 'casper');
  assert.equal(site(['scripts/prerender.ts']), 'casper');
});

await test('site code whose proof shows no changed view and no criteria merges without review, like a type migration', () => {
  const files = ['src/i18n/career.ts', 'package.json', 'pnpm-lock.yaml'];
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files, unseen: true, bumped: true }), 'auto');
  assert.equal(site(files, true), 'casper');
  assert.equal(site(['src/i18n/career.ts'], false), 'casper');
});

await test('other repos, and any PR whose files are unknown or too many, wait for Casper', () => {
  for (const repo of ['CasHil/blog', 'CasHil/informatica', 'CasHil/CasHil', 'CasHil/olaf-rs']) assert.equal(audience({ repo, files: ['scripts/deploy.mjs'], unseen: true }), 'casper');
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files: null, unseen: true }), 'casper');
  for (const file of ['src/components/layout/Masthead.tsx', 'src/index.css']) assert.equal(site([file], true), 'casper');
  assert.equal(site([]), 'casper');
  assert.equal(site(Array.from({ length: 100 }, (_, i) => `pulls/x${i}.ts`)), 'casper');
});

function withFiles(api: Api, byNumber: Record<number, string[]>): Api {
  return async (repo, path, init) => {
    const n = /^\/pulls\/(\d+)\/files/.exec(path);
    return n ? answer((byNumber[Number(n[1])] ?? []).map((filename) => ({ filename }))) : api(repo, path, init);
  };
}

await test('the card says who it is for, counting both names of a renamed file', async () => {
  const { api } = fakeApi([pr()]);
  const internal = await cardFor(withFiles(api, { 7: ['pulls/tests.ts'] }), { repo: 'CasHil/cashil.dev', number: 7 }, clips(held));
  assert.equal(internal?.audience, 'auto');
  const renamed: Api = async (repo, path, init) => (path.includes('/files') ? answer([{ filename: 'docs/old.ts', previous_filename: 'src/old.ts' }]) : api(repo, path, init));
  assert.equal((await cardFor(renamed, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.audience, 'casper');
  assert.equal((await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.audience, 'casper');
});

await test('site code counts as unseen only when Doubletake found every page the same and the criteria say None', async () => {
  const { api } = fakeApi([pr()]);
  const code = withFiles(api, { 7: ['src/i18n/career.ts'] });
  const none: Proof = { problems: [], none: 'types only', criteria: [], allSame: true };
  const audienceOf = async (proof: Proof, pages: object[], sha?: string) => (await cardFor(code, { repo: 'CasHil/cashil.dev', number: 7 }, clips(proof, sha, pages)))?.audience;
  assert.equal(await audienceOf(none, [looks('same')]), 'auto');
  assert.equal(await audienceOf(none, [looks('same'), looks('different')]), 'casper');
  assert.equal(await audienceOf(none, [looks('same'), looks('unchecked')]), 'casper');
  assert.equal(await audienceOf(none, []), 'casper');
  assert.equal(await audienceOf(none, [looks('same')], 'older'), 'casper');
  assert.equal(await audienceOf(held, [looks('same')]), 'casper');
});

function withJobs(api: Api, jobs: Record<string, string>): Api {
  return async (repo, path, init) => {
    if (path.startsWith('/actions/runs?')) return answer({ workflow_runs: Object.keys(jobs).length ? [ciRun(1, 'success')] : [] });
    if (path.startsWith('/actions/runs/1/jobs')) return answer({ jobs: Object.entries(jobs).map(([name, conclusion]) => ({ name, conclusion })) });
    return api(repo, path, init);
  };
}
const GREEN = { check: 'success', doubletake: 'success' };

await test('ready internal PRs merge by themselves; Casper\'s, and internal ones not ready yet, stay', async () => {
  const { api, calls } = fakeApi([pr({ number: 1 }), pr({ number: 2 }), pr({ number: 3, mergeable_state: 'blocked' })]);
  const files = withFiles(withJobs(api, GREEN), { 1: ['pulls/tests.ts'], 2: ['src/App.tsx'], 3: ['docs/a.md'] });
  const cards = await feed(files, clips(held));
  assert.deepEqual(cards.map((c) => `${c.number} ${c.state} ${c.audience}`), ['1 ready auto', '2 ready casper', '3 waiting auto']);
  assert.deepEqual(await mergeUnreviewed(files, cards, clips(held)), [{ ok: true, message: 'Merged #1.' }]);
  assert.deepEqual(calls.filter((c) => c.startsWith('PUT')), ['PUT site/pulls/1/merge']);
});

const asks = (...logins: string[]): Pull => pr({ mergeable_state: 'blocked', requested_reviewers: logins.map((login) => ({ login })) });

await test('a PR that needs no look but touches an owned file gets the owner review, on the exact commit, before it merges', async () => {
  const writes = async (change: Pull) => {
    const { api, calls } = fakeApi([change]);
    const internal = withFiles(withJobs(api, GREEN), { 7: ['docs/a.md'] });
    const bodies: unknown[] = [];
    const seen: Api = (repo, path, init) => {
      if (path.endsWith('/reviews')) bodies.push(init?.body);
      return internal(repo, path, init);
    };
    await mergeUnreviewed(seen, await feed(seen, clips(held)), clips(held));
    return { calls: calls.filter((c) => /^(POST|PUT)/.test(c)), bodies };
  };
  assert.deepEqual(await writes(asks('CasHil')), { calls: ['POST site/pulls/7/reviews', 'PUT site/pulls/7/merge'], bodies: ['{"commit_id":"abcdef1234","event":"APPROVE"}'] });
  for (const change of [asks('someone'), asks('CasHil', 'someone'), { ...asks('CasHil'), requested_teams: [{}] }]) assert.deepEqual((await writes(change)).calls, []);
  assert.equal(verdict(asks('CasHil'), held, false, true), 'waiting');
  assert.equal(verdict(asks('CasHil'), held, true), 'failing');
});

async function mergedWith(jobs: Record<string, string>): Promise<number> {
  const internal = withFiles(withJobs(fakeApi([pr()]).api, jobs), { 7: ['docs/a.md'] });
  return (await mergeUnreviewed(internal, await feed(internal, clips(held)), clips(held))).length;
}

await test('nothing merges by itself unless its main checks ran on this commit and passed', async () => {
  assert.equal(await mergedWith(GREEN), 1);
  assert.equal(await mergedWith({}), 0);
  assert.equal(await mergedWith({ check: 'success' }), 0);
  assert.equal(await mergedWith({ ...GREEN, check: 'skipped' }), 0);
});

const encoded = (data: unknown) => answer({ content: Buffer.from(JSON.stringify(data)).toString('base64') });

await test('home\'s doors come from home\'s own list, and without that list every home PR waits', async () => {
  const change = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const audienceWith = async (file: string, list: unknown): Promise<string | undefined> => {
    const { api } = fakeApi([], [change]);
    const listed: Api = async (repo, path, init) => (path.startsWith('/contents/tooling/scripts/doors.json') ? encoded(list) : withFiles(api, { 9: [file] })(repo, path, init));
    return (await cardFor(listed, { repo: 'CasHil/home', number: 9 }, clips(null)))?.audience;
  };
  assert.equal(await audienceWith('me/voice.md', HOME_LIST), 'auto');
  assert.equal(await audienceWith('tooling/global-rules/rules.md', HOME_LIST), 'casper');
  assert.equal(await audienceWith('me/voice.md', { doors: [], except: [] }), 'casper');
  assert.equal(await audienceWith('me/voice.md', 'x'), 'casper');
});

async function audienceOfFile(change: Pull, file: object): Promise<string | undefined> {
  const { api } = fakeApi([change]);
  const listed: Api = async (repo, path, init) => (path.includes('/files') ? answer([file]) : api(repo, path, init));
  return (await cardFor(listed, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.audience;
}

await test('a PR from a fork, or one that removes tests, waits for Casper', async () => {
  const note = { filename: 'docs/a.md', status: 'modified' };
  assert.equal(await audienceOfFile(pr(), note), 'auto');
  assert.equal(await audienceOfFile(pr({ head: { sha: 'abcdef1234', ref: 'x', repo: { full_name: 'someone/cashil.dev' } } }), note), 'casper');
  assert.equal(await audienceOfFile(pr(), { filename: 'src/a.test.ts', status: 'removed' }), 'casper');
  assert.equal(await audienceOfFile(pr(), { filename: 'docs/a.md', previous_filename: 'src/a.test.ts', status: 'renamed' }), 'casper');
  assert.equal(await audienceOfFile(pr(), { filename: 'src/a.test.ts', status: 'modified', additions: 1, deletions: 9 }), 'casper');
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
  return clips(held)(url);
};

await test('a PR that only lowers the lint baseline may skip review; one that raises or adds a finding may not', async () => {
  assert.equal(onlyLowered({ a: 2, b: 1 }, { a: 1 }), true);
  assert.equal(onlyLowered({ a: 1 }, { a: 2 }), false);
  assert.equal(onlyLowered({ a: 1 }, { a: 1, b: 1 }), false);
  const files = ['pulls/tests.ts', 'lint/baseline.json'];
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files, unseen: false, tightened: true }), 'auto');
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files, unseen: false }), 'casper');
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files: [...files, '.oxlintrc.json'], unseen: false, tightened: true }), 'casper');
  const { api } = fakeApi([pr({ base: { ref: 'main', sha: 'base1' } })]);
  const both = withFiles(api, { 7: files });
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(both, target, baselines({ a: 2 }, { a: 1 })))?.audience, 'auto');
  assert.equal((await cardFor(both, target, baselines({ a: 1 }, { a: 2 })))?.audience, 'casper');
  assert.equal((await cardFor(both, target, baselines('x', { a: 1 })))?.audience, 'casper');
  const { api: noBase } = fakeApi([pr()]);
  assert.equal((await cardFor(withFiles(noBase, { 7: files }), target, baselines({ a: 2 }, { a: 1 })))?.audience, 'casper');
});

await test('a file counts by where it is, not by its name: a config or note with a known name in another folder merges by itself', () => {
  for (const file of ['docs/index.html', 'docs/wrangler.json', 'docs/src/x.ts', 'docs/public/x.png', 'docs/package.json', 'docs/pnpm-lock.yaml', 'docs/vite.config.ts']) assert.equal(site([file]), 'auto', file);
  for (const file of ['src/a.test.ts', 'src/a.test.tsx']) assert.equal(site([file]), 'auto', file);
  for (const file of ['src/setupTests.tsx', 'src/a.test.tsx.snap', 'vite.config.ts', 'wrangler.json']) assert.equal(site([file]), 'casper', file);
  for (const file of ['money/AGENTS.md', 'work/CLAUDE.md', 'docs/.github/x', 'docs/tooling/scripts/x.py', 'docs/tooling/projects/x']) assert.equal(home([file]), 'auto', file);
  for (const file of ['.github/x', '.claude/x', '.pre-commit-config.yaml', '.gitleaks.toml', 'CLAUDE.md']) assert.equal(home([file]), 'casper', file);
});

await test('one file visitors get is enough to wait for Casper, however quiet the rest of the PR is', () => {
  assert.equal(site(['src/i18n/career.ts', 'public/robots.txt'], true), 'casper');
  assert.equal(audience({ repo: 'CasHil/home', files: ['tooling/projects/life-map/x.html'], unseen: true }), 'casper');
});

await test('an unstable PR waits while a check runs, and fails once none does', async () => {
  const { api } = fakeApi([pr({ mergeable_state: 'unstable' })]);
  const stateWith = async (...list: ReturnType<typeof runOf>[]): Promise<State | undefined> => {
    const checked: Api = async (repo, path, init) => (path.startsWith('/actions/runs?') ? answer({ workflow_runs: list.map((r) => ({ ...r, name: `workflow ${r.workflow_id}` })) }) : api(repo, path, init));
    return (await cardFor(checked, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.state;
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
  assert.equal((await cardFor(rerun('success'), target, clips(held)))?.state, 'ready');
  assert.equal((await cardFor(rerun('skipped'), target, clips(held)))?.state, 'failing');
});

await test('a merge names the commit that was reviewed; a refused one leaves the branch and the PRs above alone', async () => {
  const { api, calls } = stackApi([onBranch(7, 'feat/low', 'main'), onBranch(8, 'feat/top', 'feat/low')]);
  const bodies: unknown[] = [];
  const refusing: Api = async (repo, path, init = {}) => {
    if (init.method !== 'PUT') return api(repo, path, init);
    bodies.push(init.body);
    return { ok: false, status: 409, data: { message: 'Head branch was modified.' }, needs: null };
  };
  assert.deepEqual(await merge(refusing, site7, clips(held)), { ok: false, message: 'Head branch was modified.' });
  assert.deepEqual(bodies, [JSON.stringify({ sha: 'sha7', merge_method: 'merge' })]);
  assert.deepEqual(calls.filter((c) => !c.startsWith('GET')), []);
});

await test('merging a PR from a fork never deletes a branch here with the same name', async () => {
  for (const repo of [null, { full_name: 'someone/cashil.dev' }]) {
    const { api, calls } = stackApi([{ ...onBranch(7, 'feat/low', 'main'), head: { sha: 'sha7', ref: 'feat/low', repo } }]);
    assert.equal((await merge(api, site7, clips(held))).ok, true);
    assert.ok(!calls.some((c) => c.startsWith('DELETE')));
  }
});

await test('a baseline that can\'t be read on either side waits for Casper', async () => {
  const { api } = fakeApi([pr({ base: { ref: 'main', sha: 'base1' } })]);
  const lint = withFiles(api, { 7: ['lint/baseline.json'] });
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(lint, target, baselines({ a: 1 }, 'x')))?.audience, 'casper');
  assert.equal((await cardFor(lint, target, clips(held)))?.audience, 'casper');
});

const failingCard = (sha = 'sha7'): Card => ({ ...card('CasHil/olaf-rs', pr({ head: { sha, ref: 'feat/x', repo: { full_name: 'CasHil/olaf-rs' } } }), held), state: 'failing' });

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
  assert.deepEqual(await at(3 * GRACE_MS), [`CasHil/olaf-rs#7: still failing after ${MAX_FIXES} fixes, left for Casper.`]);
  assert.deepEqual(await at(4 * GRACE_MS), []);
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
  const declined: Api = async (repo, path, init = {}) => (path === '/dispatches' ? { ok: false, status: 404, data: null, needs: null } : hidden.api(repo, path, init));
  const lost = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  assert.match((await autofix({ api: declined, store: lost, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]))[0] ?? '', /got 404, so it stays failing/);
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
  assert.deepEqual(await autofix({ api, store: memoryStore(), token: 't', now: CLOCK }, cards), ['CasHil/olaf-rs#7: reran 2 failed run(s) (GitHub refused 1 rerun(s): 403).']);
  assert.deepEqual(calls, ['/actions/runs/5/rerun-failed-jobs', '/actions/runs/6/rerun-failed-jobs']);
});

await test('the wait counts from the rerun, and a fix that could not be sent doesn\'t count as one', async () => {
  const { api } = fixApi(true);
  const refusing: Api = async (repo, path, init) => (path === '/dispatches' ? { ok: false, status: 500, data: null, needs: null } : api(repo, path, init));
  const kept = memoryStore({ [FIXING]: inGrace({ fixes: 1 }) });
  const at = (now: number): Promise<string[]> => autofix({ api: refusing, store: kept, token: 't', fetcher: logs, now }, [failingCard()]);
  assert.deepEqual(await at(CLOCK + GRACE_MS - 1), []);
  assert.equal((await at(CLOCK + GRACE_MS)).length, 1);
  assert.deepEqual(JSON.parse(kept.data.get(FIXING) ?? ''), { sha: 'sha7', since: CLOCK + GRACE_MS, fixes: 1, gaveUp: true });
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
  const read = [given('Given / (dark, phone, kept)'), given('Page: /work (pt-BR)'), step('not see "Work"'), step('wait 500ms'), `${four}\n<!-- doubletake: allow-more -->`];
  const unreadable = [given('Given / (tablet)'), given('Given work'), given('Given https://cashil.dev/'), given('Given //cashil.dev'), step('click Menu'), step('type "a"'), step('wait long')];
  assert.deepEqual(read.map(problems), read.map(() => 0), 'Doubletake reads these');
  assert.deepEqual(unreadable.map(problems), unreadable.map(() => 1), 'Doubletake refuses these');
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
const SITE_REPO = 'CasHil/cashil.dev';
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

const refusingApi: Api = () => Promise.resolve({ ok: false, status: 403, data: null, needs: null });

void test('a PR GitHub fails on is tried again next time, with the audience from its open card', async () => {
  const kv = metricsStore();
  const open: Card = { repo: SITE_REPO, number: 1, sha: 's', onto: null, problems: [], criteria: [], state: 'ready', audience: 'auto' };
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
  assert.ok(!calls.some((c) => /old|copy/.test(c)));
  assert.equal(await cleanBranches(branchApi(calls), store, NOW + 1000), 'Branches were cleaned less than a day ago.');
});

const addsOnly = (repo: string, change: Partial<FileChange>, before: string | null, after: string | null): boolean => {
  const rules = TEST_RULES[repo];
  assert.ok(rules);
  return onlyAddsTests(rules, { filename: 'test/a.test.ts', status: 'modified', deletions: 0, ...change }, { before, after });
};
const OLD_TESTS = "import { test } from 'node:test'\n\ntest('one', () => {\n  check(1)\n})\n";
const NEW_TEST = "\ntest('two', () => {\n  check(2)\n})\n";

const blog = (change: Partial<FileChange>, before: string | null, after: string | null): boolean => addsOnly('CasHil/blog', change, before, after);
const added = (repo: string, filename: string): boolean => addsOnly(repo, { filename, status: 'added' }, null, OLD_TESTS);

await test('added tests: a new test file, or new tests at the end of one, with any import they need', () => {
  for (const repo of ['CasHil/blog', 'CasHil/informatica']) {
    assert.equal(addsOnly(repo, {}, OLD_TESTS, OLD_TESTS + NEW_TEST), true);
    assert.equal(addsOnly(repo, {}, OLD_TESTS, `import { join } from 'node:path'\n${OLD_TESTS}${NEW_TEST}`), true);
    assert.equal(addsOnly(repo, { status: 'added' }, null, OLD_TESTS), true);
  }
  assert.equal(addsOnly('CasHil/olaf-rs', { filename: 'rust/cli/tests/cases.rs' }, 'fn a() {}\n', 'fn a() {}\n\nfn b() {}\n'), true);
});

await test('added tests: a PR that touches what was there, or could stop it from running, waits', () => {
  assert.equal(blog({ deletions: 1 }, OLD_TESTS, OLD_TESTS + NEW_TEST), false);
  assert.equal(blog({ deletions: undefined }, OLD_TESTS, OLD_TESTS + NEW_TEST), false);
  assert.equal(blog({}, OLD_TESTS, OLD_TESTS.replace('  check(1)', '  return\n  check(1)')), false);
  assert.equal(blog({}, OLD_TESTS, OLD_TESTS.replace("import { test } from 'node:test'", "import { test } from './fake.test.ts'") + NEW_TEST), false);
  for (const line of ['process.exit(0)', "test.only('x', () => {})", "test('x', { only: true }, () => {})"]) {
    assert.equal(blog({}, OLD_TESTS, `${OLD_TESTS}${line}\n`), false, line);
    assert.equal(blog({ status: 'added' }, null, `${line}\n`), false, line);
  }
  for (const status of ['removed', 'renamed', undefined]) assert.equal(blog({ status }, OLD_TESTS, OLD_TESTS + NEW_TEST), false);
  assert.equal(blog({}, null, OLD_TESTS), false);
  assert.equal(blog({}, OLD_TESTS, null), false);
  assert.equal(blog({}, 'check(1)', 'check(1).skip()\n'), false);
});

await test('added tests: only the folders a site or a release is not made from count', () => {
  for (const file of ['lint/test/a.test.ts', 'posts/x/demo/pay.test.ts', 'scripts/a.test.ts', 'test/helper.ts', 'test/a.test.ts.snap', 'test/../scripts/a.test.ts', '.github/a.test.ts']) assert.equal(added('CasHil/blog', file), false, file);
  for (const file of ['lessen/a.test.ts', 'scripts/vis/a.test.ts', 'lint/test/a.test.ts']) assert.equal(added('CasHil/informatica', file), false, file);
  for (const file of ['rust/ci/tests/a.rs', 'rust/olaf/tests/common/mod.rs', 'rust/olaf/src/new.rs', 'src/a.rs']) assert.equal(added('CasHil/olaf-rs', file), false, file);
});

const RUST = 'pub fn a() {}\n\n#[cfg(test)]\nmod tests {\n    use super::*;\n\n    #[test]\n    fn one() {}\n}\n';
const RUST_MORE = RUST.replace(/\}\n$/, '\n    #[test]\n    fn two() {}\n}\n');

await test('added tests: in Rust source only the end of mod tests may grow, never the code around it', () => {
  const rust = (before: string, after: string, filename = 'rust/olaf/src/reader.rs') => addsOnly('CasHil/olaf-rs', { filename }, before, after);
  assert.equal(rust(RUST, RUST_MORE), true);
  assert.equal(rust(RUST, RUST_MORE, 'rust/ci/src/reader.rs'), false);
  assert.equal(rust(RUST, `pub fn b() {}\n${RUST_MORE}`), false);
  assert.equal(rust(RUST, `${RUST}\npub fn b() {}\n`), false);
  assert.equal(rust(RUST, `${RUST}\npub fn b() {\n}\n`), false);
  assert.equal(rust(RUST, RUST_MORE.replace('    fn two', '    #[rustfmt::skip]\n    fn two')), false);
  assert.equal(rust(RUST, RUST.replace('fn one() {}', 'fn one() {}\n    fn two() {}')), true);
  assert.equal(rust(RUST, RUST.replace('    fn one', '    #[ignore]\n    fn one')), false);
  assert.equal(rust('pub fn a() {\n}\n', 'pub fn a() {\n    b();\n}\n'), false);
  assert.equal(rust(RUST.replace('#[cfg(test)]\n', ''), RUST_MORE.replace('#[cfg(test)]\n', '')), false);
  assert.equal(addsOnly('CasHil/blog', { filename: 'rust/olaf/src/reader.rs' }, RUST, RUST_MORE), false);
});

interface Elsewhere {
  repo: string;
  change?: Partial<Pull>;
  proof?: Proof;
  pages?: object[];
  jobs?: Record<string, string>;
  file?: object;
}

const NOTHING_SEEN: Proof = { problems: [], none: 'tests only', criteria: [], allSame: true };
const SITE_JOBS = { checks: 'success', 'proof / doubletake': 'success' };

async function runsElsewhere({ repo, change = {}, proof = NOTHING_SEEN, pages, jobs = SITE_JOBS, file = {} }: Elsewhere): Promise<string[]> {
  const writes: string[] = [];
  const open = pr({ head: { sha: 'abcdef1234', ref: 'quality/2026-12-23-x', repo: { full_name: repo } }, base: { ref: 'main', sha: 'base1' }, ...change });
  const inner = withJobs(async (_repo, path, init = {}) => {
    if (init.method) writes.push(`${init.method} ${path}`);
    if (path.includes('/files')) return answer([{ filename: 'test/a.test.ts', status: 'modified', additions: 4, deletions: 0, ...file }]);
    return answer(path === '/pulls/7' ? open : {});
  }, jobs);
  const fetcher: Fetcher = async (url) => {
    if (url === `https://raw.githubusercontent.com/${repo}/base1/test/a.test.ts`) return new Response(OLD_TESTS);
    if (url === `https://raw.githubusercontent.com/${repo}/abcdef1234/test/a.test.ts`) return new Response(OLD_TESTS + NEW_TEST);
    return clips(proof, undefined, pages)(url);
  };
  const found = await cardFor(inner, { repo, number: 7 }, fetcher);
  await mergeUnreviewed(inner, found ? [found] : [], fetcher);
  return writes;
}

await test('a quality PR that only adds tests merges by itself in the other repos, once its checks passed', async () => {
  const merged = ['PUT /pulls/7/merge', 'DELETE /git/refs/heads/quality/2026-12-23-x'];
  for (const repo of ['CasHil/blog', 'CasHil/informatica']) assert.deepEqual(await runsElsewhere({ repo }), merged);
  const repo = 'CasHil/blog';
  const fork = { head: { sha: 'abcdef1234', ref: 'quality/x', repo: { full_name: 'someone/blog' } } };
  const otherBranch = { head: { sha: 'abcdef1234', ref: 'feat/x', repo: { full_name: repo } } };
  const waits: Partial<Elsewhere>[] = [
    { repo: 'CasHil/CasHil' },
    { change: fork },
    { change: otherBranch },
    { change: { mergeable_state: 'blocked', requested_reviewers: [{ login: 'CasHil' }] } },
    { proof: held },
    { pages: [looks('same'), looks('different')] },
    { jobs: {} },
    { jobs: { checks: 'success' } },
    { jobs: { ...SITE_JOBS, checks: 'failure' } },
    { file: { filename: 'scripts/site.ts' } },
    { file: { deletions: 1 } },
  ];
  for (const wait of waits) assert.deepEqual(await runsElsewhere({ repo, ...wait }), [], JSON.stringify(wait));
});
