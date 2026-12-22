import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { emailList, parseCerts, reviewer } from './lib/access.ts';
import { gate } from './lib/gate.ts';
import { changesManifest } from '../scripts/proof-changes.ts';
import { changedAgain, pixelDiff } from '../scripts/proof-diff.ts';
import { buildId, isNewBuild } from './site/update.ts';
import { snapTarget, inBackground, inStackOrder, keyOf, tapAt, zoomControl, loadCards, sendAway, atMost } from './site/actions.ts';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { autofix, beingFixed, fixRecord, GRACE_MS, logTail, MAX_FIXES, nextStep } from './lib/autofix.ts';
import { kvStore, withPushBinding } from './lib/kv.ts';
import { audience, onlyLowered } from './lib/audience.ts';
import { areaOf, areasOf, checksOf } from './lib/evidence.ts';
import { stamp } from './lib/stamp.ts';
import { onRequestGet as numbersRoute } from './functions/api/numbers.ts';
import { numbersOf, readNumbers, readyAt, revertsIn, track, type Merged } from './lib/metrics.ts';
import { duration, rowsOf } from './lib/numbers.ts';
import { announce, loadVapidKeys, newVapidKeys, subscription, subscriptionKey, vapidHeaders } from './lib/push.ts';
import { onRequestGet as cardRoute, onRequestPost as decide } from './functions/api/prs/[number].ts';
import { card, cardFor, checksFailed, feed, github, longSummary, merge, mergeUnreviewed, openPrs, refusal, sendBack, summary, verdict, type Answer, type Api, type Approvals } from './lib/feed.ts';
import type { Fetcher } from './lib/gate.ts';
import type { Store } from './lib/push.ts';
import type { Outcome } from './site/actions.ts';
import type { Card, State } from './lib/card.ts';

type Pull = Parameters<typeof verdict>[0];
type Proof = NonNullable<Parameters<typeof verdict>[1]>;
interface Found {
  number: number;
  repository_url: string;
}

const TEAM = 'cashil';
const AUD = 'aud-123';
const EMAIL = 'hello@cashil.dev';

const keys = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const certs = parseCerts({ keys: [{ ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'k1' }] });

function part(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

async function jwt(claims: object, kid = 'k1'): Promise<string> {
  const unsigned = `${part({ alg: 'RS256', kid })}.${part(claims)}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(unsigned));
  return `${unsigned}.${Buffer.from(signature).toString('base64url')}`;
}

const good = { aud: [AUD], email: EMAIL, iss: `https://${TEAM}.cloudflareaccess.com`, exp: Date.now() / 1000 + 60 };
const opts = { team: TEAM, aud: AUD, emails: [EMAIL], certs };

await test('Access: a valid token for Casper passes', async () => {
  assert.equal(await reviewer(await jwt(good), opts), EMAIL);
});

await test('Access: any listed address passes, in any case', async () => {
  const emails = emailList(' Hello@cashil.dev , second@example.com,');
  assert.deepEqual(emails, ['hello@cashil.dev', 'second@example.com']);
  assert.equal(await reviewer(await jwt({ ...good, email: 'Second@example.com' }), { ...opts, emails }), 'Second@example.com');
  assert.deepEqual(emailList(undefined), []);
});

await test('Access: anything else is refused', async () => {
  const refused = [
    await jwt({ ...good, aud: ['other'] }),
    await jwt({ ...good, email: 'someone@example.com' }),
    await jwt({ ...good, exp: Date.now() / 1000 - 1 }),
    await jwt({ ...good, iss: 'https://evil.cloudflareaccess.com' }),
    await jwt(good, 'unknown-kid'),
    (await jwt(good)).replace(/\.[^.]+$/, '.AAAA'),
    'not-a-token',
    null,
  ];
  for (const token of refused) assert.equal(await reviewer(token, opts), null);
  assert.equal(await reviewer(await jwt(good), { ...opts, aud: '' }), null);
  assert.equal(await reviewer(await jwt(good), { ...opts, emails: [] }), null);
});

const body = '## Summary\n\n<!-- hint -->\nThe copy button says Copied.\n\nMore detail.\n\n## Criteria\n\n1. x';
const pr = (extra: Partial<Pull> = {}): Pull => ({
  number: 7,
  title: 'Copy button',
  body,
  draft: false,
  mergeable_state: 'clean',
  html_url: 'https://github.com/CasHil/cashil.dev/pull/7',
  head: { sha: 'abcdef1234', ref: 'feat/copy', repo: { full_name: 'CasHil/cashil.dev' } },
  base: { ref: 'main' },
  ...extra,
});
const held: Proof = { problems: [], none: null, criteria: [{ n: 1, title: 'Copied', ok: true, clip: '1.gif', options: { phone: true } }] };

await test('summary takes the first paragraph without comments', () => {
  assert.equal(summary(body), 'The copy button says Copied.');
  assert.equal(summary('## Summary\nLast section only'), 'Last section only');
  assert.equal(summary(null), '');
});

await test('verdict: ready only when clean and every criterion holds', () => {
  assert.equal(verdict(pr(), held), 'ready');
  assert.equal(verdict(pr(), null), 'waiting');
  assert.equal(verdict(pr({ draft: true }), held), 'draft');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), held), 'waiting');
  assert.equal(verdict(pr({ mergeable_state: 'unknown' }), held), 'waiting');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'unstable' }), held, false, true), 'waiting');
  assert.equal(verdict(pr(), { ...held, problems: ['no criteria'] }), 'failing');
  assert.equal(verdict(pr(), { ...held, criteria: [{ ok: false }] }), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), null, true), 'failing');
});

await test('card links clips by commit folder on doubletake-clips', () => {
  const c = card('CasHil/cashil.dev', pr(), held);
  assert.equal(c.criteria[0]?.clip, 'https://raw.githubusercontent.com/CasHil/cashil.dev/doubletake-clips/pr-7/abcdef1/1.gif');
  assert.equal(c.criteria[0]?.phone, true);
  assert.equal(c.preview, 'https://pr-7.casperhildebrand.pages.dev');
  assert.equal(card('CasHil/cashil.dev', pr(), { ...held, criteria: [{ n: 1, title: 't', ok: false, error: 'x' }] }).criteria[0]?.clip, null);
  assert.deepEqual(card('CasHil/cashil.dev', pr(), null).criteria, []);
  assert.equal(card('CasHil/home', pr(), null).preview, null);
});

await test('lessons and blog PRs link their own preview and clips, so their proof shows too', () => {
  const lessons = card('CasHil/informatica', pr(), held);
  assert.equal(lessons.preview, 'https://pr-7.informatica-3jf.pages.dev');
  assert.equal(lessons.criteria[0]?.clip, 'https://raw.githubusercontent.com/CasHil/informatica/proof-clips/pr-7/abcdef1/1.gif');
  assert.equal(card('CasHil/blog', pr(), null).preview, 'https://pr-7.blog-dz9.pages.dev');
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
const DOUBLETAKE = 'https://raw.githubusercontent.com/CasHil/cashil.dev/doubletake-clips';
const looks = (path: string, look: string, options = {}): object => ({ path, options, look, before: look === 'different' ? 'b.png' : null, after: look === 'different' ? 'a.png' : null });
const recordedFrom = ({ problems, none, criteria }: Proof, sha: string, pages: object[] = [looks('/', 'same')]): object => ({
  sha, problems, none, pages,
  criteria: criteria.map(({ n = 1, title = '', ok, error = null, clip = null, options = {} }) => ({ n, title, options, verdict: ok ? 'pass' : 'fail', reason: error, after: { clip } })),
});
const shaAt = (url: string): string => (url.split('/').at(-2) ?? '').replace(/^abcdef1$/, 'abcdef1234');
const clips = (results: Proof | null, sha?: string, pages?: object[]): Fetcher => async (url) => {
  if (!results || !url.endsWith('/results.json')) return new Response(null, { status: 404 });
  return Response.json(url.startsWith(DOUBLETAKE) ? recordedFrom(results, sha ?? shaAt(url), pages) : results);
};
const preview = (files: Record<string, unknown>): Fetcher => async (url) => {
  const name = url.split('/').pop() ?? '';
  const file = files[name];
  if (file === undefined) return clips(held)(url);
  return new Response(typeof file === 'string' ? file : JSON.stringify(file));
};
const pairs = changesManifest(
  [['Home', [{ file: '02_mobile.png', isNew: false }, { file: '03_mobile_dark.png', isNew: false }]], ['CV', [{ file: '09_cv.png', isNew: true }]]],
  (file) => (file.includes('mobile') ? 'phone light' : 'desktop light'),
);
const proofUrl = 'https://pr-7.informatica-3jf.pages.dev/_proof';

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

await test('a lesson PR shows the before/after pairs only when the preview is this commit', async () => {
  const lesson = { repo: 'CasHil/informatica', number: 7 };
  const shotsWith = async (files: Record<string, unknown>) => (await cardFor(sevenApi, lesson, preview(files)))?.shots;
  assert.deepEqual(await shotsWith({ 'sha.txt': 'abcdef1234\n', 'changes.json': pairs }), [
    { page: 'Home', variant: 'phone light', before: `${proofUrl}/crops/before-02_mobile.png`, after: `${proofUrl}/crops/after-02_mobile.png` },
    { page: 'CV', variant: 'desktop light', before: null, after: `${proofUrl}/full/09_cv.png` },
  ]);
  assert.deepEqual(await shotsWith({ 'sha.txt': 'older', 'changes.json': pairs }), []);
  assert.deepEqual(await shotsWith({ 'sha.txt': 'abcdef1234' }), []);
  assert.deepEqual(await shotsWith({}), []);
});

const cardWith = async (pages: object[], sha?: string) => cardFor(sevenApi, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held, sha, pages));

await test('a site PR shows the pages Doubletake found different, and waits for the results of its own commit', async () => {
  assert.deepEqual((await cardWith([looks('/', 'same'), looks('/cv', 'different', { phone: true, locale: 'nl' })]))?.shots, [
    { page: '/cv', variant: 'phone light nl', before: `${DOUBLETAKE}/pr-7/abcdef1/b.png`, after: `${DOUBLETAKE}/pr-7/abcdef1/a.png` },
  ]);
  assert.equal((await cardWith([looks('/', 'same')], 'abcdef1999'))?.state, 'waiting');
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
  const olaf = cards[1];
  assert.equal(olaf?.preview, null);
  assert.deepEqual(olaf?.criteria, []);
});

await test('only Casper\'s repos can be merged or sent back', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.equal((await merge(api, { repo: 'someone/else', number: 7, sha: 'abcdef1234' }, clips(held))).ok, false);
  for (const repo of ['CasHil/../x', 'CasHil/..', 'CasHil/.']) assert.equal((await sendBack(api, { repo, number: 7, reason: 'x' })).ok, false);
  assert.deepEqual(calls, []);
});

await test('merge refuses a PR that changed or is not ready', async () => {
  const site = { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' };
  assert.deepEqual(await merge(fakeApi([pr()]).api, { ...site, sha: 'other' }, clips(held)), { ok: false, stale: true, message: '#7 got new commits since you saw it. It is back with them.' });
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

await test('send back never posts the reason on a public PR: it goes to the fixer privately; a private repo gets a comment only its owner can read', async () => {
  const sent: string[] = [];
  const api: Api = async (repo, path, init = {}) => {
    if (path === '') return answer({ private: repo === 'CasHil/home' });
    sent.push(`${init.method ?? 'GET'} ${repo}${path} ${typeof init.body === 'string' ? init.body : ''}`);
    return answer({});
  };
  const target = { repo: 'CasHil/informatica', number: 7 };
  assert.equal((await sendBack(api, { ...target, reason: '  ' })).ok, false);
  assert.deepEqual(await sendBack(api, { ...target, reason: ' Make it bigger ' }), { ok: true, message: 'Sent #7 back. Claude is on it.' });
  assert.deepEqual(await sendBack(api, { repo: 'CasHil/home', number: 7, reason: 'x' }), { ok: true, message: 'Sent #7 back.' });
  assert.deepEqual(sent, [
    'POST CasHil/cashil.dev/dispatches {"event_type":"send-back","client_payload":{"repo":"CasHil/informatica","number":7,"reason":"Make it bigger"}}',
    'POST CasHil/home/issues/7/comments {"body":"**Sent back from review**\\n\\n> x"}',
  ]);
  const unknown: Api = async (_repo, path, init = {}) => (path === '' ? { ok: false, status: 404, data: null, needs: null } : (sent.push(`${init.method ?? 'GET'} ${path}`), answer({})));
  await sendBack(unknown, { ...target, reason: 'y' });
  assert.equal(sent.at(-1), 'POST /dispatches');
});

const env = { ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, REVIEWER_EMAILS: EMAIL };
const certsFetch: Fetcher = async () => Response.json(certs);
const req = (path: string, init: RequestInit = {}): Request => new Request(`https://review.cashil.dev${path}`, init);

await test('gate: the app manifest and icons load without a login', async () => {
  assert.equal(await gate(req('/pwa/manifest.webmanifest'), env, certsFetch), null);
  assert.equal(await gate(req('/pwa/icon-192.png'), {}, certsFetch), null);
});

await test('gate: everything else needs the login', async () => {
  const refused = [
    req('/pwa/x', { method: 'POST', headers: { origin: 'https://review.cashil.dev' } }),
    req('/pwa/../api/prs'),
    req('/api/prs'),
    req('/'),
    req('/pwa'),
  ];
  for (const r of refused) assert.equal((await gate(r, env, certsFetch))?.status, 403);
  const token = await jwt(good);
  assert.equal(await gate(req('/api/prs', { headers: { 'cf-access-jwt-assertion': token } }), env, certsFetch), null);
});

await test('gate: a cross-site POST is refused even with a login', async () => {
  const headers = { 'cf-access-jwt-assertion': await jwt(good), origin: 'https://evil.example' };
  assert.equal((await gate(req('/api/prs/1', { method: 'POST', headers }), env, certsFetch))?.status, 403);
  const same = { ...headers, origin: 'https://review.cashil.dev' };
  assert.equal(await gate(req('/api/prs/1', { method: 'POST', headers: same }), env, certsFetch), null);
});

await test('gate: not set up means nobody gets in', async () => {
  assert.equal((await gate(req('/'), { ...env, REVIEWER_EMAILS: '' }, certsFetch))?.status, 503);
  assert.equal((await gate(req('/'), { ...env, ACCESS_AUD: '' }, certsFetch))?.status, 503);
  assert.equal((await gate(req('/'), { ...env, ACCESS_TEAM: '' }, certsFetch))?.status, 503);
});

const doors = (...files: string[]): string => execFileSync('node', ['scripts/doors.ts', ...files], { encoding: 'utf8' }).trim();

await test('send back: a fix that touches checks, workflows or the baseline is not pushed', () => {
  assert.equal(doors('src/App.tsx', 'review/site/app.ts'), '');
  assert.equal(doors('src/App.tsx', '.github/workflows/ci.yml', 'lint/baseline.json', 'proof/record.ts'), '.github/workflows/ci.yml\nlint/baseline.json\nproof/record.ts');
  assert.equal(doors('--any-repo', 'src/a.ts', 'tooling/hooks/pre.py', 'tooling/scripts/merge_gate.py', 'informatica/baseline.json', '.pre-commit-config.yaml'), 'tooling/hooks/pre.py\ntooling/scripts/merge_gate.py\ninformatica/baseline.json\n.pre-commit-config.yaml');
});

await test('push: the VAPID header is an ES256 token the public key verifies', async () => {
  const vapid = await newVapidKeys();
  const headers = await vapidHeaders('https://fcm.googleapis.com/fcm/send/abc', vapid, 1_000_000);
  const match = /^vapid t=(\S+), k=(\S+)$/.exec(headers['authorization'] ?? '');
  assert.ok(match);
  const [, jwtPart = '', k = ''] = match;
  assert.equal(k, vapid.publicKey);
  const [head, payload = '', sig = ''] = jwtPart.split('.');
  const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString());
  assert.deepEqual(claims, { aud: 'https://fcm.googleapis.com', exp: 1000 + 43_200, sub: 'mailto:hello@cashil.dev' });
  const key = await crypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${head}.${payload}`));
  assert.equal(ok, true);
  assert.equal(headers['ttl'], '86400');
});

const store = (entries: Record<string, string>): Pick<Store, 'get'> => ({ get: async (key) => entries[key] ?? null });

await test('notify: VAPID keys load only when both halves are stored', async () => {
  const fresh = await newVapidKeys();
  const both = { 'vapid:public': fresh.publicKey, 'vapid:private': JSON.stringify(fresh.privateJwk) };
  const loaded = await loadVapidKeys(store(both));
  assert.equal(loaded.publicKey, fresh.publicKey);
  await vapidHeaders('https://push.example/1', loaded);
  await assert.rejects(loadVapidKeys(store({ 'vapid:private': both['vapid:private'] })), /No VAPID keys yet/);
  await assert.rejects(loadVapidKeys(store({ 'vapid:public': fresh.publicKey })), /No VAPID keys yet/);
});

const outcomeOf = async (response: Response): Promise<Outcome> => z.object({ ok: z.boolean(), message: z.string() }).parse(await response.json());

const decision = (payload: string): Promise<Response> => decide({ request: req('/api/prs/7', { method: 'POST', body: payload }), env: {}, params: { number: '7' }, next: async () => new Response() });

await test('a merge or send back without a repo is a bad request', async () => {
  for (const payload of ['{}', 'not json', JSON.stringify({ action: 'merge' })]) {
    const refusedReply = await decision(payload);
    assert.equal(refusedReply.status, 400);
    assert.equal((await outcomeOf(refusedReply)).ok, false);
  }
  const outside = await decision(JSON.stringify({ action: 'merge', repo: 'someone/else' }));
  assert.equal(outside.status, 409);
  assert.match((await outcomeOf(outside)).message, /Not one of CasHil's repos/);
});

await test('push: only https subscriptions are stored, under a stable key', async () => {
  assert.deepEqual(subscription({ endpoint: 'https://push.example/1', keys: {} }), { endpoint: 'https://push.example/1' });
  assert.equal(subscription({ endpoint: 'http://push.example/1' }), null);
  assert.equal(subscription({ endpoint: 'nope' }), null);
  assert.equal(subscription(null), null);
  assert.equal(await subscriptionKey('https://push.example/1'), await subscriptionKey('https://push.example/1'));
  assert.notEqual(await subscriptionKey('https://push.example/1'), await subscriptionKey('https://push.example/2'));
  assert.match(await subscriptionKey('x'), /^sub:[\w-]{43}$/);
});

function fakeKv(entries: Record<string, string>): Store & { data: Map<string, string> } {
  const data = new Map(Object.entries(entries));
  return {
    data,
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => { data.set(key, value); },
    delete: async (key) => { data.delete(key); },
    list: async (prefix) => [...data].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value })),
  };
}

await test('push: each ready commit is announced once, and gone phones are dropped', async () => {
  const kv = fakeKv({ 'sub:a': JSON.stringify({ endpoint: 'https://a' }), 'sub:b': JSON.stringify({ endpoint: 'https://b' }) });
  const sent: string[] = [];
  const send = async (endpoint: string): Promise<number> => { sent.push(endpoint); return endpoint === 'https://b' ? 410 : 201; };
  const ready = { repo: 'CasHil/cashil.dev', number: 7, sha: 's1', state: 'ready' };
  const waiting = { ...ready, number: 8, state: 'waiting' };
  assert.deepEqual(await announce({ cards: [ready, waiting], kv, send }), { sent: 1, fresh: 1, retry: false });
  assert.deepEqual(sent, ['https://a', 'https://b']);
  assert.equal(kv.data.has('sub:b'), false);
  assert.deepEqual(await announce({ cards: [ready], kv, send }), { sent: 0, fresh: 0, retry: false });
  assert.deepEqual(await announce({ cards: [{ ...ready, sha: 's2' }], kv, send }), { sent: 1, fresh: 1, retry: false });
  assert.equal(sent.length, 3);
});

await test('push: a failed or impossible send is tried again on the next run', async () => {
  const ready = { repo: 'CasHil/home', number: 9, sha: 'h', state: 'ready' };
  assert.equal((await announce({ cards: [ready], kv: fakeKv({}), send: async () => 201 })).retry, true);
  const kv = fakeKv({ 'sub:a': JSON.stringify({ endpoint: 'https://a' }) });
  for (const failing of [async () => 500, async () => 429, async () => { throw new Error('offline'); }]) {
    assert.deepEqual(await announce({ cards: [ready], kv, send: failing }), { sent: 0, fresh: 1, retry: true });
  }
  assert.deepEqual(await announce({ cards: [ready], kv, send: async () => 201 }), { sent: 1, fresh: 1, retry: false });
  assert.equal((await announce({ cards: [ready], kv, send: async () => 201 })).fresh, 0);
});

const kvCalls: string[] = [];
async function kvFetch(url: string, init: RequestInit = {}): Promise<Response> {
  kvCalls.push(`${init.method ?? 'GET'} ${url.replace('https://api.cloudflare.com/client/v4/accounts/acc/storage/kv/namespaces', '')}`);
  if (url.endsWith('per_page=100')) return Response.json({ result: [{ title: 'cashil-review-push', id: 'ns' }] });
  if (url.includes('missing')) return new Response('', { status: 404 });
  if (url.includes('broken')) return new Response('', { status: 403 });
  return new Response('v');
}

await test('kv: finds the namespace by title, reads, writes and fails loudly', async () => {
  const kv = await kvStore({ account: 'acc', token: 't' }, kvFetch);
  assert.equal(await kv.get('vapid:public'), 'v');
  assert.equal(await kv.get('missing'), null);
  await assert.rejects(kv.put('broken', 'x'), /Workers KV put broken: 403/);
  assert.deepEqual(kvCalls, ['GET ?per_page=100', 'GET /ns/values/vapid%3Apublic', 'GET /ns/values/missing', 'PUT /ns/values/broken']);
  await assert.rejects(kvStore({ account: 'acc', token: 't', title: 'other' }, kvFetch), /No other namespace/);
});

function shot(dir: string, file: string, red: boolean): PNG {
  const png = new PNG({ width: 40, height: 40, fill: true });
  png.data.fill(255);
  if (red) for (let i = 0; i < 400 * 4; i += 4) png.data.set([255, 0, 0, 255], i);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(join(dir, file), PNG.sync.write(png));
  return PNG.sync.read(fs.readFileSync(join(dir, file)));
}

void test('a view that differs in one capture pair but not the other is not a change', () => {
  const root = fs.mkdtempSync(join(os.tmpdir(), 'proof-'));
  const dirs = { before: join(root, 'b2'), after: join(root, 'a2') };
  assert.equal(pixelDiff(shot(join(root, 'b1'), 'v.png', false), shot(join(root, 'a1'), 'v.png', true)).changed, true);
  shot(dirs.before, 'v.png', false);
  shot(dirs.after, 'v.png', false);
  assert.equal(changedAgain('v.png', dirs), false);
  shot(dirs.after, 'v.png', true);
  assert.equal(changedAgain('v.png', dirs), true);
});

void test('without a second capture pair, a changed view stays changed', () => {
  const root = fs.mkdtempSync(join(os.tmpdir(), 'proof-'));
  assert.equal(changedAgain('v.png', null), true);
  assert.equal(changedAgain('missing.png', { before: root, after: root }), true);
});

function served(files: Record<string, string>): (file: string) => Promise<Response> {
  return async (file) => new Response(files[file] ?? '');
}

void test('the open app reloads only when the live page, script or stylesheet changed', async () => {
  const files = { '/': '<html>', '/app.js': 'a', '/style.css': 'b' };
  const running = await buildId(served(files));
  assert.equal(isNewBuild(running, await buildId(served(files))), false);
  assert.equal(isNewBuild(running, await buildId(served({ ...files, '/style.css': 'c' }))), true);
  assert.equal(isNewBuild(running, await buildId(served({ ...files, '/app.js': 'z' }))), true);
});

const down = async (): Promise<Response> => new Response('Service unavailable', { status: 503 });
async function login(): Promise<Response> {
  const page = new Response('<form>Sign in</form>');
  Object.defineProperty(page, 'redirected', { value: true });
  return page;
}

void test('an error or login page is not a new build', async () => {
  await assert.rejects(buildId(down));
  await assert.rejects(buildId(login));
});

void test('a failed check never reloads the app', () => {
  assert.equal(isNewBuild(null, 'abc'), false);
  assert.equal(isNewBuild('abc', null), false);
});

void test('a write the token may not do says which repo and which permission', () => {
  const blocked = refusal('CasHil/blog', { ok: false, status: 403, needs: 'contents=write,pull_requests=write', data: { message: 'Resource not accessible by personal access token' } });
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /may not write to CasHil\/blog\. It needs contents=write, pull_requests=write\./);
  assert.match(refusal('CasHil/blog', { ok: false, status: 403, needs: null, data: null }).message, /^The review token may not write to CasHil\/blog\. Add/);
  assert.equal(refusal('CasHil/blog', { ok: false, status: 405, needs: null, data: { message: 'Pull Request is not mergeable' } }).message, 'Pull Request is not mergeable');
  assert.equal(refusal('CasHil/blog', { ok: false, status: 500, needs: null, data: null }).message, 'GitHub answered 500');
});

const blogPr = { repo: 'CasHil/blog', number: 2 };
const offline = async (): Promise<Outcome> => { throw new TypeError('Failed to fetch'); };
const merged = async (): Promise<Outcome> => ({ ok: true, message: 'Merged #2.' });
const refused = async (): Promise<Outcome> => ({ ok: false, message: 'The review token may not write to CasHil/blog.' });
const never = (): Promise<Outcome> => new Promise(() => {});

function cardInFeed(): { feedCards: string[]; setAside: () => () => void } {
  const feedCards = ['blog #2', 'home #9'];
  const setAside = () => {
    feedCards.splice(feedCards.indexOf('blog #2'), 1);
    return () => { feedCards.unshift('blog #2'); };
  };
  return { feedCards, setAside };
}

void test('a swipe takes the card away at once while GitHub is still answering', () => {
  const { feedCards, setAside } = cardInFeed();
  const pending = new Set<string>();
  const said: unknown[] = [];
  sendAway(setAside, (bringBack) => inBackground({ pr: blogPr, body: {}, bringBack }, { post: never, say: (r) => said.push(r), pending }));
  assert.deepEqual(feedCards, ['home #9']);
  assert.ok(pending.has(keyOf(blogPr)));
  assert.deepEqual(said, []);
});

void test('a refused swipe puts the card back and shows the reason', async () => {
  const { feedCards, setAside } = cardInFeed();
  const pending = new Set<string>();
  const said: unknown[] = [];
  const runs: Promise<Outcome>[] = [];
  sendAway(setAside, (bringBack) => {
    const run = inBackground({ pr: blogPr, body: {}, bringBack }, { post: refused, say: (r) => said.push(r.message), pending });
    runs.push(run);
    return run;
  });
  await Promise.all(runs);
  assert.deepEqual(feedCards, ['blog #2', 'home #9']);
  assert.deepEqual(said, ['The review token may not write to CasHil/blog.']);
  assert.equal(pending.size, 0);
});

void test('a swipe that went through keeps the card away', async () => {
  const { feedCards, setAside } = cardInFeed();
  const said: unknown[] = [];
  await inBackground({ pr: blogPr, body: {}, bringBack: setAside() }, { post: merged, say: (r) => said.push(r.message), pending: new Set<string>() });
  assert.deepEqual(feedCards, ['home #9']);
  const result = await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: offline, say: (r) => said.push(r.message), pending: new Set<string>() });
  assert.equal(result.ok, false);
  assert.deepEqual(said, ['Merged #2.', 'No connection. Try again.', 'back']);
});

await test('the deploy config binds the push store, because wrangler.json overrides bindings set on the project', () => {
  const config = z.looseObject({ pages_build_output_dir: z.string() }).parse(JSON.parse(fs.readFileSync(new URL('./wrangler.json', import.meta.url), 'utf8')));
  const bound = withPushBinding(config, 'abc123');
  assert.deepEqual(bound.kv_namespaces, [{ binding: 'PUSH', id: 'abc123' }]);
  assert.equal(bound.pages_build_output_dir, config.pages_build_output_dir);
  assert.deepEqual(withPushBinding(bound, 'def456').kv_namespaces, [{ binding: 'PUSH', id: 'def456' }]);
});

const offlineServer = async (): Promise<Response> => {
  throw new TypeError('Failed to fetch');
};
const listed = [{ repo: 'CasHil/cashil.dev', number: 1 }, { repo: 'CasHil/home', number: 2 }, { repo: 'CasHil/blog', number: 3 }, { repo: 'CasHil/x', number: 4 }];
const cardsById: Record<number, ReturnType<typeof card>> = {
  1: { ...card('CasHil/cashil.dev', pr({ number: 1 }), held), state: 'waiting' },
  2: { ...card('CasHil/home', pr({ number: 2 }), held), state: 'ready' },
  3: { ...card('CasHil/blog', pr({ number: 3 }), held), state: 'draft' },
};
const cardServer = (listStatus = 200) => async (url: string): Promise<Response> => {
  if (url === '/api/prs') return Response.json(listed, { status: listStatus });
  const n = Number(/\/api\/prs\/(\d+)\?repo=/.exec(url)?.[1]);
  return cardsById[n] ? Response.json(cardsById[n]) : new Response('', { status: 500 });
};

await test('the app loads each card on its own, drops drafts and broken cards, ready first', async () => {
  const progress: string[] = [];
  const loaded = await loadCards(cardServer(), (done, total) => progress.push(`${done}/${total}`));
  assert.deepEqual(loaded.cards?.map((c) => c.number), [2, 1]);
  assert.equal(loaded.missing, 1);
  assert.deepEqual(progress, ['0/4', '1/4', '2/4', '3/4', '4/4']);
  assert.deepEqual(await loadCards(cardServer(503)), { status: 503, cards: null, missing: 0 });
  assert.deepEqual(await loadCards(offlineServer), { status: 0, cards: null, missing: 0 });
});

await test('every request the app makes has a time limit, so a stuck one cannot hang the feed', async () => {
  const signals: boolean[] = [];
  await loadCards(async (url: string, init?: RequestInit) => {
    signals.push(init?.signal instanceof AbortSignal);
    return cardServer()(url);
  });
  assert.deepEqual(signals, [true, true, true, true, true]);
});

await test('one card is one request set, and only for Casper\'s repos', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.deepEqual(await openPrs(api), [{ repo: 'CasHil/cashil.dev', number: 7 }]);
  assert.equal((await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.state, 'ready');
  assert.equal(await cardFor(api, { repo: 'someone/else', number: 7 }, clips(held)), null);
  assert.equal(await cardFor(fakeApi([]).api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)), null);
  assert.ok(calls.length <= 4);
  const missing = await cardRoute({ request: req('/api/prs/7?repo=someone%2Felse'), env: {}, params: { number: '7' }, next: async () => new Response() });
  assert.equal(missing.status, 404);
});

const unavailable = async () => new Response('Service Unavailable\n', { status: 503 });
const notJson = async () => new Response('not json', { status: 200 });
const stuckPreview = async (_url: string, init?: RequestInit): Promise<Response> => {
  assert.ok(init?.signal instanceof AbortSignal);
  throw new DOMException('The operation timed out.', 'TimeoutError');
};

await test('a GitHub page that is not JSON leaves that one PR out instead of breaking the feed', async () => {
  assert.deepEqual(await github('t', unavailable)('CasHil/cashil.dev', '/pulls/7'), { ok: false, status: 503, data: null, needs: null });
  assert.equal(await cardFor(github('t', unavailable), { repo: 'CasHil/cashil.dev', number: 7 }), null);
});

await test('a preview or proof host that times out still gives the card, without clips or pictures', async () => {
  const { api } = fakeApi([pr()]);
  const stuck = await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, stuckPreview);
  assert.equal(stuck?.number, 7);
  assert.deepEqual(stuck?.shots, []);
  const garbled = await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, notJson);
  assert.equal(garbled?.number, 7);
  assert.equal(garbled?.state, 'waiting');
});

await test('the notification prompt can never hold the feed back', async () => {
  assert.equal(await atMost(new Promise(() => {}), 10), null);
  assert.equal(await atMost(Promise.reject(new Error('denied')), 10), null);
  assert.equal(await atMost(Promise.resolve('ask'), 10), 'ask');
});

const siteFile = (name: string): string => fs.readFileSync(new URL(`./site/${name}`, import.meta.url), 'utf8');

await test('the app\'s files are served no-cache, so a phone always checks for a newer copy', () => {
  assert.match(siteFile('_headers'), /^\/\*\n\s+Cache-Control: no-cache$/m);
});

await test('the page asks for app.js and style.css by their content, so a phone never pairs new code with an old stylesheet', () => {
  const html = '<link href="/style.css" /><script src="/app.js"></script>';
  const first = stamp(html, { 'app.js': 'a', 'style.css': 'b' });
  assert.match(first, /href="\/style\.css\?v=[0-9a-f]{10}"/);
  assert.match(first, /src="\/app\.js\?v=[0-9a-f]{10}"/);
  assert.notEqual(stamp(html, { 'app.js': 'a', 'style.css': 'c' }), first);
  assert.doesNotMatch(siteFile('index.html'), /\?v=/);
});

await test('the feed settles on the nearest card whenever it stops between two', () => {
  assert.equal(snapTarget(0, [0, 800, 1600]), null);
  assert.equal(snapTarget(801, [0, 800, 1600]), null);
  assert.equal(snapTarget(1000, [0, 800, 1600]), 800);
  assert.equal(snapTarget(1300, [0, 800, 1600]), 1600);
  assert.equal(snapTarget(40, []), null);
});

await test('a page that never starts says why instead of loading forever', () => {
  const html = siteFile('index.html');
  assert.match(html, /The app did not start: \$\{window\.bootError/);
  assert.match(html, /onerror="window\.bootError/);
  assert.match(siteFile('app.ts'), /^document\.documentElement\.dataset\['started'\] = 'yes';$/m);
});

const cardBase: Card = { repo: '', number: 0, title: '', sha: '', url: '', preview: null, summary: '', none: null, problems: [], criteria: [], shots: [], state: 'waiting' };

const stackCard = (number: number, head: string, base: string, state: State = 'waiting'): Card => ({ ...cardBase, repo: 'CasHil/cashil.dev', number, head, base, state });

await test('a stack shows bottom first, together, where its first card would be, each marked with its place', () => {
  const cards = [stackCard(9, 'top', 'mid'), stackCard(5, 'solo', 'main'), stackCard(7, 'mid', 'low'), stackCard(6, 'low', 'main', 'ready'), stackCard(3, 'other', 'main', 'failing')];
  const ordered = inStackOrder(cards);
  assert.deepEqual(ordered.map((c) => c.number), [6, 7, 9, 5, 3]);
  assert.deepEqual(ordered.map((c) => c.stack ?? null), [{ at: 1, of: 3 }, { at: 2, of: 3 }, { at: 3, of: 3 }, null, null]);
  assert.deepEqual(inStackOrder([stackCard(1, 'a', 'b'), stackCard(2, 'b', 'a')]).map((c) => c.number).toSorted((a, b) => a - b), [1, 2]);
});

interface Rule {
  selector: string;
  block: string;
}

const rules = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector = '', block = '']) => ({ selector: selector.trim(), block }));

const blockOf = (css: Rule[], selector: string): string => css.find((r) => r.selector === selector)?.block ?? '';

await test('a swipe can start anywhere on a card: nothing that scrolls inside it takes the sideways drag', () => {
  for (const { selector, block } of rules(siteFile('style.css'))) {
    if (/overflow(-[xy])?:[^;]*\b(auto|scroll)/.test(block) && selector !== '#feed') assert.match(block, /touch-action:\s*pan-y/, `${selector} scrolls but lets the browser take a sideways drag, so a swipe that starts there is cancelled`);
  }
});

await test('the toast lets swipes through to the card under it, except on its Undo button', () => {
  const css = rules(siteFile('style.css'));
  assert.match(blockOf(css, '#toast'), /pointer-events:\s*none/);
  assert.match(blockOf(css, '#toast button'), /pointer-events:\s*auto/);
});

const stalePost = async (): Promise<Outcome> => ({ ok: false, stale: true, message: '#7 got new commits since you saw it. It is back with them.' });
const mergedPost = async (): Promise<Outcome> => ({ ok: true, message: 'Merged #7.' });

await test('a merge refused for new commits brings the card back and reloads the feed', async () => {
  const said: string[] = [];
  await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: stalePost, say: () => {}, pending: new Set(), reload: () => said.push('reload') });
  await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: mergedPost, say: () => {}, pending: new Set(), reload: () => said.push('reload') });
  assert.deepEqual(said, ['back', 'reload']);
});

function memoryStore(seed: Record<string, string> = {}): Approvals & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return { data, get: async (k) => data.get(k) ?? null, put: async (k, v) => { data.set(k, v); }, delete: async (k) => { data.delete(k); } };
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

await test('a stacked PR can be reviewed now: it shows ready, and Merge approves it instead of merging into the branch below', async () => {
  const stacked = onBranch(7, 'feat/top', 'feat/low');
  assert.equal(verdict(stacked, held), 'ready');
  assert.equal(card('CasHil/cashil.dev', stacked, held).onto, 'feat/low');
  assert.equal(card('CasHil/cashil.dev', pr(), held).onto, null);
  const queue = memoryStore();
  const { api, calls } = stackApi([stacked]);
  assert.deepEqual(await merge(api, site7, clips(held), queue), { ok: true, message: 'Approved #7. It merges right after the PR below it.' });
  assert.equal(queue.data.get('approved:CasHil/cashil.dev#7'), 'sha7');
  assert.deepEqual(await merge(api, site7, clips(held)), { ok: false, message: '#7 sits on feat/low, not main. Merge the PR below it first.' });
  assert.ok(!calls.some((c) => c.startsWith('PUT')));
});

await test('merging the bottom PR moves the PRs above onto main before deleting its branch, then merges the ones approved at the commit seen', async () => {
  const prs = [onBranch(6, 'feat/low', 'main'), onBranch(7, 'feat/mid', 'feat/low'), onBranch(8, 'feat/top', 'feat/mid'), onBranch(9, 'feat/side', 'feat/low')];
  const queue = memoryStore({ 'approved:CasHil/cashil.dev#7': 'sha7', 'approved:CasHil/cashil.dev#8': 'sha8' });
  const { api, calls } = stackApi(prs);
  assert.deepEqual(await merge(api, { repo: 'CasHil/cashil.dev', number: 6, sha: 'sha6' }, clips(held), queue), { ok: true, message: 'Merged #6, then #7, then #8.' });
  const writes = calls.filter((c) => !c.startsWith('GET'));
  assert.deepEqual(writes.slice(0, 4), ['PUT /pulls/6/merge', 'PATCH /pulls/7', 'PATCH /pulls/9', 'DELETE /git/refs/heads/feat/low']);
  assert.ok(writes.includes('PUT /pulls/8/merge') && !writes.includes('PUT /pulls/9/merge'));
  assert.deepEqual([...queue.data.keys()], []);
});

await test('an approval for an older commit never merges the new one, and is dropped so the PR comes back to the feed', async () => {
  const prs = [onBranch(6, 'feat/low', 'main'), onBranch(7, 'feat/top', 'feat/low', 'newer')];
  const queue = memoryStore({ 'approved:CasHil/cashil.dev#7': 'sha7' });
  const { api, calls } = stackApi(prs);
  assert.deepEqual(await merge(api, { repo: 'CasHil/cashil.dev', number: 6, sha: 'sha6' }, clips(held), queue), { ok: true, message: 'Merged #6.' });
  assert.ok(!calls.includes('PUT /pulls/7/merge'));
  assert.equal(queue.data.size, 0);
});

await test('an approved PR that reached main but was not ready in time merges on the next notify run', async () => {
  const queue = memoryStore({ 'approved:CasHil/cashil.dev#7': 'sha7' });
  const { api, calls } = stackApi([onBranch(7, 'feat/top', 'main'), onBranch(5, 'feat/other', 'main')]);
  const cards = [card('CasHil/cashil.dev', onBranch(7, 'feat/top', 'main'), held), card('CasHil/cashil.dev', onBranch(5, 'feat/other', 'main'), held)];
  assert.deepEqual(await mergeUnreviewed(api, cards, clips(held), queue), [{ ok: true, message: 'Merged #7.' }]);
  assert.deepEqual(calls.filter((c) => c.startsWith('PUT')), ['PUT /pulls/7/merge']);
  assert.equal(queue.data.size, 0);
});

await test('the app leaves approved PRs out of the feed unless they started failing', async () => {
  const base = card('CasHil/cashil.dev', pr(), held);
  const server = async (url: string): Promise<Response> => {
    if (url === '/api/prs') return Response.json([1, 2, 3].map((number) => ({ repo: base.repo, number })));
    const n = Number(/\/api\/prs\/(\d+)/.exec(url)?.[1]);
    return Response.json({ ...base, number: n, approved: n !== 3, state: n === 2 ? 'failing' : 'ready' });
  };
  assert.deepEqual((await loadCards(server)).cards?.map((c) => c.number), [3, 2]);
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
const home = (files: string[]) => audience({ repo: 'CasHil/home', files, unseen: false });

await test('internal PRs need no review: the review app, tooling, tests and notes', () => {
  assert.equal(site(['review/site/app.ts', 'review/tests.ts']), 'auto');
  assert.equal(site(['scripts/build-cv.ts', 'src/App.test.tsx', 'README.md']), 'auto');
  assert.equal(home(['money/banks.md', 'INDEX.md']), 'auto');
  assert.equal(home(['tooling/projects/life-map/README.md', 'tooling/projects/xir-lineage/run.py']), 'auto');
});

await test('a change to what visitors get, or to the checks, always waits for Casper', () => {
  assert.equal(site(['src/components/Hero.tsx']), 'casper');
  assert.equal(site(['public/robots.txt'], true), 'casper');
  assert.equal(site(['index.html'], true), 'casper');
  assert.equal(site(['functions/stats.ts'], true), 'casper');
  assert.equal(site(['review/site/app.ts', '.github/workflows/ci.yml']), 'casper');
  assert.equal(site(['review/lib/audience.ts']), 'casper');
  assert.equal(site(['lint/baseline.json']), 'casper');
  assert.equal(home(['tooling/projects/slidev-brand']), 'casper');
  assert.equal(home(['tooling/projects/agentic-engineering-talk/slides.md']), 'casper');
  assert.equal(home(['tooling/scripts/check_kb.py']), 'casper');
  assert.equal(home(['AGENTS.md']), 'casper');
});

await test('site code whose proof shows no changed view and no criteria merges without review, like a type migration', () => {
  assert.equal(site(['src/i18n/career.ts', 'package.json', 'pnpm-lock.yaml'], true), 'auto');
  assert.equal(site(['src/i18n/career.ts'], false), 'casper');
});

await test('other repos, and any PR whose files are unknown or too many, wait for Casper', () => {
  for (const repo of ['CasHil/blog', 'CasHil/informatica', 'CasHil/CasHil', 'CasHil/olaf-rs']) assert.equal(audience({ repo, files: ['scripts/deploy.mjs'], unseen: true }), 'casper');
  assert.equal(audience({ repo: 'CasHil/cashil.dev', files: null, unseen: true }), 'casper');
  for (const file of ['src/components/layout/Masthead.tsx', 'src/index.css']) assert.equal(site([file], true), 'casper');
  assert.equal(site([]), 'casper');
  assert.equal(site(Array.from({ length: 100 }, (_, i) => `review/x${i}.ts`)), 'casper');
});

function withFiles(api: Api, byNumber: Record<number, string[]>): Api {
  return async (repo, path, init) => {
    const n = /^\/pulls\/(\d+)\/files/.exec(path);
    return n ? answer((byNumber[Number(n[1])] ?? []).map((filename) => ({ filename }))) : api(repo, path, init);
  };
}

await test('the card says who it is for, counting both names of a renamed file', async () => {
  const { api } = fakeApi([pr()]);
  const internal = await cardFor(withFiles(api, { 7: ['review/site/app.ts'] }), { repo: 'CasHil/cashil.dev', number: 7 }, clips(held));
  assert.equal(internal?.audience, 'auto');
  const renamed: Api = async (repo, path, init) => (path.includes('/files') ? answer([{ filename: 'review/old.ts', previous_filename: 'src/old.ts' }]) : api(repo, path, init));
  assert.equal((await cardFor(renamed, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.audience, 'casper');
  assert.equal((await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)))?.audience, 'casper');
});

await test('site code counts as unseen only when Doubletake found every page the same and the criteria say None', async () => {
  const { api } = fakeApi([pr()]);
  const code = withFiles(api, { 7: ['src/i18n/career.ts'] });
  const none: Proof = { problems: [], none: 'types only', criteria: [] };
  const audienceOf = async (proof: Proof, pages: object[], sha?: string) => (await cardFor(code, { repo: 'CasHil/cashil.dev', number: 7 }, clips(proof, sha, pages)))?.audience;
  assert.equal(await audienceOf(none, [looks('/', 'same')]), 'auto');
  assert.equal(await audienceOf(none, [looks('/', 'same'), looks('/cv', 'different')]), 'casper');
  assert.equal(await audienceOf(none, [looks('/', 'same'), looks('/cv', 'unchecked')]), 'casper');
  assert.equal(await audienceOf(none, []), 'casper');
  assert.equal(await audienceOf(none, [looks('/', 'same')], 'older'), 'casper');
  assert.equal(await audienceOf(held, [looks('/', 'same')]), 'casper');
});

await test('ready internal PRs merge by themselves; Casper\'s, and internal ones not ready yet, stay', async () => {
  const { api, calls } = fakeApi([pr({ number: 1 }), pr({ number: 2 }), pr({ number: 3, mergeable_state: 'blocked' })]);
  const files = withFiles(api, { 1: ['review/site/app.ts'], 2: ['src/App.tsx'], 3: ['review/lib/feed.ts'] });
  const cards = await feed(files, clips(held));
  assert.deepEqual(cards.map((c) => `${c.number} ${c.state} ${c.audience}`), ['1 ready auto', '2 ready casper', '3 waiting auto']);
  assert.deepEqual(await mergeUnreviewed(files, cards, clips(held)), [{ ok: true, message: 'Merged #1.' }]);
  assert.deepEqual(calls.filter((c) => c.startsWith('PUT')), ['PUT site/pulls/1/merge']);
});

await test('the app leaves internal PRs out of the feed', async () => {
  const base = card('CasHil/cashil.dev', pr(), held);
  const server = async (url: string): Promise<Response> => {
    if (url === '/api/prs') return Response.json([{ repo: base.repo, number: 1 }, { repo: base.repo, number: 2 }]);
    const n = Number(/\/api\/prs\/(\d+)/.exec(url)?.[1]);
    return Response.json({ ...base, number: n, audience: n === 1 ? 'auto' : 'casper' });
  };
  assert.deepEqual((await loadCards(server)).cards?.map((c) => c.number), [2]);
});

await test('the notify job checks out only review/ and scripts/doors.ts, so doors.ts may import nothing', () => {
  const doorList = fs.readFileSync(new URL('../scripts/doors.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(doorList, /^\s*import\b|\bfrom\s+['"]|import\(/m);
  const workflow = fs.readFileSync(new URL('../.github/workflows/review-notify.yml', import.meta.url), 'utf8');
  assert.match(workflow, /^\s+scripts\/doors\.ts$/m);
  assert.match(fs.readFileSync(new URL('../.github/workflows/review-site.yml', import.meta.url), 'utf8'), /paths:.*'scripts\/doors\.ts'/);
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
  const files = ['review/lib/feed.ts', 'lint/baseline.json'];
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
  for (const file of ['review/index.html', 'review/wrangler.json', 'review/src/x.ts', 'review/public/x.png', 'docs/package.json', 'docs/pnpm-lock.yaml', 'docs/vite.config.ts']) assert.equal(site([file]), 'auto', file);
  for (const file of ['src/setupTests.ts', 'src/a.test.ts', 'src/a.test.tsx']) assert.equal(site([file]), 'auto', file);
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

await test('an approved PR moved onto main merges once GitHub has worked out whether it can', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const above = onBranch(7, 'feat/top', 'feat/low');
  const { api, calls } = stackApi([onBranch(6, 'feat/low', 'main'), above]);
  const states = ['unknown', 'unknown'];
  const slow: Api = async (repo, path, init = {}) => {
    if (path !== '/pulls/7' || init.method === 'PATCH') return api(repo, path, init);
    const state = states.shift() ?? 'clean';
    if (state === 'unknown') setImmediate(() => t.mock.timers.tick(2000));
    return answer({ ...above, mergeable_state: state });
  };
  const queue = memoryStore({ 'approved:CasHil/cashil.dev#7': 'sha7' });
  assert.deepEqual(await merge(slow, { ...site7, number: 6, sha: 'sha6' }, clips(held), queue), { ok: true, message: 'Merged #6, then #7.' });
  assert.ok(calls.includes('PUT /pulls/7/merge'));
});

await test('a baseline that can\'t be read on either side waits for Casper', async () => {
  const { api } = fakeApi([pr({ base: { ref: 'main', sha: 'base1' } })]);
  const lint = withFiles(api, { 7: ['lint/baseline.json'] });
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await cardFor(lint, target, baselines({ a: 1 }, 'x')))?.audience, 'casper');
  assert.equal((await cardFor(lint, target, clips(held)))?.audience, 'casper');
});

await test('Access: a login ends at the second it expires, and unreadable keys let nobody in', async () => {
  const now = 1_800_000_000_000;
  const token = await jwt({ ...good, exp: now / 1000 });
  assert.equal(await reviewer(token, { ...opts, now: now - 1 }), EMAIL);
  assert.equal(await reviewer(token, { ...opts, now }), null);
  assert.equal(await reviewer(token, { ...opts, now: now - 1, certs: parseCerts('down') }), null);
});

await test('evidence: lines changed are summed per folder, biggest first, the tail folded into one row', () => {
  const files = ['review/lib/feed.ts', 'review/lib/card.ts', 'review/tests.ts', 'src/a.ts', 'README.md', 'scripts/x.ts'].map((filename, i) => ({ filename, additions: 10 * (6 - i), deletions: 1 }));
  assert.deepEqual(areasOf(files), [
    { area: 'review/lib/', added: 110, removed: 2 },
    { area: 'review/', added: 40, removed: 1 },
    { area: 'src/', added: 30, removed: 1 },
    { area: '2 more', added: 30, removed: 2 },
  ]);
  assert.equal(areaOf('README.md'), 'README.md');
});

await test('evidence: each workflow shows its latest run, as passed, failed or running', () => {
  const list = [
    { id: 1, workflow_id: 1, name: 'Check and deploy', status: 'completed', conclusion: 'failure' },
    { id: 3, workflow_id: 1, name: 'Check and deploy', status: 'completed', conclusion: 'success' },
    { id: 2, workflow_id: 2, name: 'Review', status: 'in_progress', conclusion: null },
    { id: 4, workflow_id: 3, name: 'Attribution', status: 'completed', conclusion: 'cancelled' },
  ];
  assert.deepEqual(checksOf(list), [{ name: 'Attribution', state: 'fail' }, { name: 'Check and deploy', state: 'pass' }, { name: 'Review', state: 'running' }]);
  assert.deepEqual(checksOf(undefined), []);
});

await test('a tap on a before or after tile opens it only after the tap ends, so the click that follows cannot dismiss the full-size view', async () => {
  const seen: string[] = [];
  tapAt({ click: () => seen.push('open') }, 10, () => seen.push('step'));
  assert.equal(seen.length, 0);
  await new Promise((resolve) => setTimeout(resolve));
  assert.deepEqual(seen, ['open']);
  tapAt(null, 10, (x) => seen.push(`step ${x}`));
  assert.deepEqual(seen, ['open', 'step 10']);
});

await test('full-size proof opens on the side tapped; tapping the picture flips it, the switch picks a side, and only a real flip buzzes', () => {
  const seen: string[] = [];
  const pair = { before: 'b.png', after: 'a.png' };
  const zoom = zoomControl({ show: (p, side) => seen.push(`${side} ${p[side]}`), buzz: () => seen.push('buzz') });
  zoom.open(pair, 'after');
  zoom.flip();
  zoom.choose('before');
  zoom.choose('after');
  zoom.flip();
  assert.deepEqual(seen, ['after a.png', 'before b.png', 'buzz', 'after a.png', 'buzz', 'before b.png', 'buzz']);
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
  assert.deepEqual(await at(3 * GRACE_MS), [`CasHil/olaf-rs#7: still failing after ${MAX_FIXES} fixes, back in the feed for Casper.`]);
  assert.deepEqual(await at(4 * GRACE_MS), []);
});

await test('the fixer gets the failing job and its error lines; a private repo goes to its own fixer; a refused dispatch puts the card back', async () => {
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
  assert.equal(beingFixed(failingCard(), await fixRecord(quiet, { repo: 'CasHil/olaf-rs', number: 7 })), true);
  const declined: Api = async (repo, path, init = {}) => (path === '/dispatches' ? { ok: false, status: 404, data: null, needs: null } : hidden.api(repo, path, init));
  const lost = memoryStore({ 'fixing:CasHil/olaf-rs#7': JSON.stringify({ sha: 'sha7', since: 0, fixes: 0, gaveUp: false }) });
  assert.match((await autofix({ api: declined, store: lost, token: 't', fetcher: logs, now: GRACE_MS }, [failingCard()]))[0] ?? '', /got 404, so it is back in the feed/);
  assert.equal(beingFixed(failingCard(), await fixRecord(lost, { repo: 'CasHil/olaf-rs', number: 7 })), false);
});

await test('a new commit starts over with a rerun but keeps the fix count, and a card being fixed stays out of the feed', () => {
  const old = { sha: 'old', since: 0, fixes: 2, gaveUp: true };
  assert.deepEqual(nextStep(old, 'new', 5), { step: 'rerun', rec: { sha: 'new', since: 5, fixes: 2, gaveUp: false } });
  assert.equal(beingFixed(failingCard(), { sha: 'sha7', since: 0, fixes: 1, gaveUp: false }), true);
  assert.equal(beingFixed(failingCard(), { ...old, sha: 'sha7' }), false);
  assert.equal(beingFixed({ ...failingCard(), state: 'ready' }, { sha: 'sha7', since: 0, fixes: 1, gaveUp: false }), false);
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
    { n: 1, title: 'Menu opens', ok: false, error: 'no "Work"', phone: false, clip: null },
    { n: 2, title: 'Menu closes', ok: true, error: null, phone: false, clip: null },
    { n: 3, title: 'Menu stays', ok: false, error: null, phone: false, clip: null },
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

void test('the PR description check agents run before posting agrees with the feed and the clips job', async () => {
  const { summaryWords, criteriaProblems } = await import('../.github/scripts/pr-body.ts');
  const { parseCriteria } = await import('../proof/criteria.ts');
  const page = '1. **Menu**\n   Given / (phone)\n   - When click "Menu"\n   - Then see "Work"';
  const bodies = [
    `## Summary\n\n${'word '.repeat(50)}`,
    `## Summary\n\n${'word '.repeat(51)}`,
    `## Summary\n\nShort.\n\n\`\`\`\n${'sketch '.repeat(60)}\n\`\`\`\n<!-- ${'hidden '.repeat(60)} -->`,
    `## Criteria\n\n${page}`,
    '## Criteria\n\nNone: CI only.',
    '## Criteria\n\nSome text.',
    '## Criteria\n\n1. **Menu**\n   - When click "Menu"',
    '## Criteria\n\n1. **Menu**\n   Given /\n   - When tap "Menu"',
    `## Criteria\n\n${[page, page, page, page].join('\n')}`,
  ];
  for (const description of bodies) {
    assert.equal(summaryWords(description) > 50, longSummary(description) !== null, description);
    const parsed = parseCriteria(description);
    assert.equal(criteriaProblems(description).length, parsed.problems.length + parsed.criteria.filter((c) => c.error).length, description);
  }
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

function metricsStore(seed?: string): { get: (key: string) => Promise<string | null>; put: (key: string, value: string) => Promise<void> } {
  const data = new Map<string, string>(seed ? [['metrics', seed]] : []);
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
  const prs = { 1: { file: 'src/a.ts' }, 2: { file: 'src/a.ts' }, 3: { file: 'review/a.ts', body: `Reverts ${SITE_REPO}#2` } };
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
  const open: Card = { repo: SITE_REPO, number: 1, title: '', sha: 's', url: '', preview: null, summary: '', none: null, problems: [], criteria: [], shots: [], state: 'ready', audience: 'auto' };
  const prs = { 1: { file: 'src/a.ts' } };
  assert.equal(await track(fakeGithub(prs, [1]), kv, [open], NOON), 'Numbers updated: 0 of 1 newly merged PRs measured.');
  await track(fakeGithub(prs), kv, [], NOON);
  assert.equal((await readNumbers(kv))?.now.needed, 0);
  assert.match(await track(refusingApi, kv, [], NOON), /not updated/);
  assert.equal((await readNumbers(kv))?.now.merged, 1);
});

void test('the route answers 503 until there are numbers, then the two weeks', async () => {
  const get = (push?: ReturnType<typeof metricsStore>): Promise<Response> => numbersRoute({ request: new Request('https://review.cashil.dev/api/numbers'), env: push ? { PUSH: { ...push, delete: () => Promise.resolve() } } : {}, params: {}, next: () => Promise.resolve(new Response()) });
  assert.equal((await get()).status, 503);
  const reply = await get(metricsStore(JSON.stringify({ at: NOON, merged: [mergedPr(1)], open: {} })));
  assert.equal(reply.status, 200);
  assert.match(await reply.text(), /"typical":600000/);
});

void test('waits read as words, and an empty week says none', () => {
  assert.deepEqual([null, 0, 90_000, 90 * MIN, 60 * MIN, 36 * 60 * MIN].map(duration), ['none', '< 1 min', '1 min', '1.5 hours', '1 hour', '1.5 days']);
  const rows = rowsOf(numbersOf([mergedPr(1)], NOON));
  assert.deepEqual(rows[0], { label: 'Needed you', now: '1 of 1', before: '0 of 0' });
  assert.deepEqual(rows[1], { label: 'Typical wait for you', now: '10 min', before: 'none' });
});
