import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { emailList, reviewer } from './lib/access.js';
import { gate } from './lib/gate.js';
import { changesManifest } from '../scripts/proof-changes.ts';
import { changedAgain, pixelDiff } from '../scripts/proof-diff.ts';
import { buildId, isNewBuild } from './public/update.js';
import { inBackground, inStackOrder, keyOf, loadCards, sendAway, within } from './public/actions.js';
import { onRequestGet as cardRoute } from './functions/api/prs/[number].js';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { kvStore, withPushBinding } from './lib/kv.js';
import { announce, newVapidKeys, subscription, subscriptionKey, vapidHeaders } from './lib/push.js';
import { card, cardFor, checksFailed, feed, github, longSummary, openPrs, merge, refusal, sendBack, summary, verdict } from './lib/feed.js';

const TEAM = 'cashil';
const AUD = 'aud-123';
const EMAIL = 'hello@cashil.dev';

const keys = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true,
  ['sign', 'verify'],
);
const certs = { keys: [{ ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'k1' }] };

function part(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

async function jwt(claims, kid = 'k1') {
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
const pr = (extra = {}) => ({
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
const held = { problems: [], none: null, criteria: [{ n: 1, title: 'Copied', ok: true, clip: '1.gif', options: { phone: true } }] };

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
  assert.equal(verdict(pr(), { ...held, problems: ['no criteria'] }), 'failing');
  assert.equal(verdict(pr(), { ...held, criteria: [{ ok: false }] }), 'failing');
  assert.equal(verdict(pr({ mergeable_state: 'blocked' }), null, true), 'failing');
});

await test('card links clips by commit folder on proof-clips', () => {
  const c = card('CasHil/cashil.dev', pr(), held);
  assert.equal(c.criteria[0].clip, 'https://raw.githubusercontent.com/CasHil/cashil.dev/proof-clips/pr-7/abcdef1/1.gif');
  assert.equal(c.criteria[0].phone, true);
  assert.equal(c.preview, 'https://pr-7.casperhildebrand.pages.dev');
  assert.equal(card('CasHil/cashil.dev', pr(), { ...held, criteria: [{ n: 1, title: 't', ok: false, error: 'x' }] }).criteria[0].clip, null);
  assert.deepEqual(card('CasHil/cashil.dev', pr(), null).criteria, []);
  assert.equal(card('CasHil/home', pr(), null).preview, null);
});

function fakeApi(prs, homePrs = [], others = []) {
  const calls = [];
  const api = async (repo, path, init = {}) => {
    if (repo === '') {
      calls.push(`GET search`);
      const items = [
        ...prs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/cashil.dev' })),
        ...homePrs.map(({ number }) => ({ number, repository_url: 'https://api.github.com/repos/CasHil/home' })),
        ...others,
      ];
      return { ok: true, status: 200, data: { items } };
    }
    if (repo === 'CasHil/olaf-rs') return { ok: true, status: 200, data: pr({ number: 4, head: { sha: 'o', ref: 'fix', repo: { full_name: repo } } }) };
    calls.push(`${init.method ?? 'GET'} ${repo === 'CasHil/home' ? 'home' : 'site'}${path}`);
    if (repo === 'CasHil/home') return { ok: true, status: 200, data: path.startsWith('/pulls?') ? homePrs : homePrs[0] };
    if (path.startsWith('/pulls?')) return { ok: true, status: 200, data: prs.map(({ number }) => ({ number })) };
    const n = /^\/pulls\/(\d+)$/.exec(path);
    if (n) return { ok: true, status: 200, data: prs.find((p) => p.number === Number(n[1])) };
    return { ok: true, status: 200, data: {} };
  };
  return { api, calls };
}
const clips = (results) => async (url) => (results && url.endsWith('/results.json') ? { ok: true, json: async () => results } : { ok: false });
const preview = (files) => async (url) => {
  const name = url.split('/').pop();
  return name in files ? { ok: true, text: async () => files[name], json: async () => files[name] } : clips(held)(url);
};
const pairs = changesManifest(
  [['Home', [{ file: '02_mobile.png', isNew: false }, { file: '03_mobile_dark.png' }]], ['CV', [{ file: '09_cv.png', isNew: true }]]],
  (file) => (file.includes('mobile') ? 'phone light' : 'desktop light'),
);
const proofUrl = 'https://pr-7.casperhildebrand.pages.dev/_proof';

await test('feed covers both main repos, drops drafts and puts ready PRs first', async () => {
  const home = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const { api } = fakeApi([pr({ number: 1, mergeable_state: 'blocked' }), pr({ number: 2 }), pr({ number: 3, draft: true })], [home]);
  const cards = await feed(api, clips(held));
  assert.deepEqual(cards.map((c) => `${c.repo} ${c.number}`), ['CasHil/cashil.dev 2', 'CasHil/home 9', 'CasHil/cashil.dev 1']);
});

const runOf = (id, workflow, conclusion, status = 'completed') => ({ id, workflow_id: workflow, status, conclusion });
const ciRun = (id, conclusion) => runOf(id, 'ci', conclusion);
const noJobs = async () => [];

await test('a failed workflow run marks the card failing, not waiting', async () => {
  assert.equal(await checksFailed([runOf(1, 'ci', 'failure'), runOf(2, 'notify', 'skipped')], noJobs), true);
  assert.equal(await checksFailed([runOf(1, 'ci', 'timed_out')], noJobs), true);
  assert.equal(await checksFailed([runOf(1, 'ci', null, 'in_progress'), runOf(2, 'notify', 'success')], noJobs), false);
  assert.equal(await checksFailed([runOf(1, 'ci', 'skipped'), runOf(2, 'notify', 'neutral')], noJobs), false);
  assert.equal(await checksFailed(undefined, noJobs), false);
  const { api, calls } = fakeApi([pr({ mergeable_state: 'blocked' })]);
  const failing = async (repo, path, init) => (path.startsWith('/actions/runs?') ? { ok: true, status: 200, data: { workflow_runs: [{ status: 'completed', conclusion: 'failure' }] } } : api(repo, path, init));
  assert.equal((await feed(failing, clips(null)))[0].state, 'failing');
  assert.equal((await feed(api, clips(null)))[0].state, 'waiting');
  assert.ok(calls.includes('GET site/actions/runs?head_sha=abcdef1234&per_page=100'));
});

await test('a failed job that a later run of the same workflow passed no longer counts', async () => {
  const jobs = {
    1: [{ name: 'size', conclusion: 'failure' }, { name: 'check', conclusion: 'success' }],
    2: [{ name: 'size', conclusion: 'success' }, { name: 'check', conclusion: 'skipped' }],
    3: [{ name: 'check', conclusion: 'failure' }],
    4: [{ name: 'check', conclusion: 'skipped' }, { name: 'clips', conclusion: 'cancelled' }],
    5: [{ name: 'clips', conclusion: 'success' }],
  };
  const jobsOf = async (id) => jobs[id];
  assert.equal(await checksFailed([ciRun(1, 'failure'), ciRun(2, 'success')], jobsOf), false);
  assert.equal(await checksFailed([ciRun(3, 'failure'), ciRun(4, 'success')], jobsOf), true);
  assert.equal(await checksFailed([ciRun(1, 'failure'), ciRun(5, 'success')], jobsOf), true);
  assert.equal(await checksFailed([ciRun(4, 'cancelled'), ciRun(5, 'success')], jobsOf), false);
  assert.equal(await checksFailed([ciRun(2, 'success'), ciRun(4, 'cancelled')], jobsOf), true);
});

await test('cards show the before/after pairs only when the preview is this commit', async () => {
  const { api } = fakeApi([pr()]);
  const [fresh] = await feed(api, preview({ 'sha.txt': 'abcdef1234\n', 'changes.json': pairs }));
  assert.deepEqual(fresh.shots, [
    { page: 'Home', variant: 'phone light', before: `${proofUrl}/crops/before-02_mobile.png`, after: `${proofUrl}/crops/after-02_mobile.png` },
    { page: 'CV', variant: 'desktop light', before: null, after: `${proofUrl}/full/09_cv.png` },
  ]);
  assert.deepEqual((await feed(api, preview({ 'sha.txt': 'older', 'changes.json': pairs })))[0].shots, []);
  assert.deepEqual((await feed(api, preview({ 'sha.txt': 'abcdef1234' })))[0].shots, []);
  assert.deepEqual((await feed(api, preview({})))[0].shots, []);
});

await test('home PRs have no clips and are ready when GitHub says clean', async () => {
  const home = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const { api, calls } = fakeApi([], [home]);
  assert.equal((await merge(api, { repo: 'CasHil/home', number: 9, sha: 'h' }, clips(null))).ok, true);
  assert.deepEqual(calls.slice(1), ['PUT home/pulls/9/merge', 'DELETE home/git/refs/heads/kb/x']);
});

await test('the feed lists every open PR in any of Casper\'s repos, and only his', async () => {
  const others = [
    { number: 4, repository_url: 'https://api.github.com/repos/CasHil/olaf-rs' },
    { number: 5, repository_url: 'https://api.github.com/repos/someone/else' },
  ];
  const cards = await feed(fakeApi([pr()], [], others).api, clips(held));
  assert.deepEqual(cards.map((c) => `${c.repo} ${c.number} ${c.state}`), ['CasHil/cashil.dev 7 ready', 'CasHil/olaf-rs 4 ready']);
  const olaf = cards[1];
  assert.equal(olaf.preview, null);
  assert.deepEqual(olaf.criteria, []);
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
  assert.deepEqual(calls.slice(1), ['PUT site/pulls/7/merge', 'DELETE site/git/refs/heads/feat/copy']);
});

await test('send back needs a reason and quotes it', async () => {
  const { api, calls } = fakeApi([]);
  const target = { repo: 'CasHil/cashil.dev', number: 7 };
  assert.equal((await sendBack(api, { ...target, reason: '  ' })).ok, false);
  assert.deepEqual(await sendBack(api, { ...target, reason: 'Make it bigger' }), { ok: true, message: 'Sent #7 back. Claude is on it.' });
  assert.deepEqual(await sendBack(api, { repo: 'CasHil/home', number: 7, reason: 'x' }), { ok: true, message: 'Sent #7 back.' });
  assert.deepEqual(calls, ['POST site/issues/7/comments', 'POST home/issues/7/comments']);
});

const env = { ACCESS_TEAM: TEAM, ACCESS_AUD: AUD, REVIEWER_EMAILS: EMAIL };
const certsFetch = async () => ({ json: async () => certs });
const req = (path, init = {}) => new Request(`https://review.cashil.dev${path}`, init);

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

const doors = (...files) => execFileSync('node', ['scripts/doors.ts', ...files], { encoding: 'utf8' }).trim();

await test('send back: a fix that touches checks, workflows or the baseline is not pushed', () => {
  assert.equal(doors('src/App.tsx', 'review/public/app.js'), '');
  assert.equal(doors('src/App.tsx', '.github/workflows/ci.yml', 'lint/baseline.json', 'proof/record.mjs'), '.github/workflows/ci.yml\nlint/baseline.json\nproof/record.mjs');
});

await test('push: the VAPID header is an ES256 token the public key verifies', async () => {
  const vapid = await newVapidKeys();
  const headers = await vapidHeaders('https://fcm.googleapis.com/fcm/send/abc', vapid, 1_000_000);
  const [, jwtPart, k] = /^vapid t=(\S+), k=(\S+)$/.exec(headers.authorization);
  assert.equal(k, vapid.publicKey);
  const [head, payload, sig] = jwtPart.split('.');
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.deepEqual(claims, { aud: 'https://fcm.googleapis.com', exp: 1000 + 43_200, sub: 'mailto:hello@cashil.dev' });
  const key = await crypto.subtle.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${head}.${payload}`));
  assert.equal(ok, true);
  assert.equal(headers.ttl, '86400');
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

function fakeKv(entries) {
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
  const sent = [];
  const send = async (endpoint) => { sent.push(endpoint); return endpoint === 'https://b' ? 410 : 201; };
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

const kvCalls = [];
async function kvFetch(url, init = {}) {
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

function shot(dir, file, red) {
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

function served(files) {
  return async (file) => ({ ok: true, redirected: false, text: async () => files[file] ?? '' });
}

void test('the open app reloads only when the live page, script or stylesheet changed', async () => {
  const files = { '/': '<html>', '/app.js': 'a', '/style.css': 'b' };
  const running = await buildId(served(files));
  assert.equal(isNewBuild(running, await buildId(served(files))), false);
  assert.equal(isNewBuild(running, await buildId(served({ ...files, '/style.css': 'c' }))), true);
  assert.equal(isNewBuild(running, await buildId(served({ ...files, '/app.js': 'z' }))), true);
});

const down = async () => ({ ok: false, redirected: false, status: 503, text: async () => 'Service unavailable' });
const login = async () => ({ ok: true, redirected: true, status: 200, text: async () => '<form>Sign in</form>' });

void test('an error or login page is not a new build', async () => {
  await assert.rejects(buildId(down));
  await assert.rejects(buildId(login));
});

void test('a failed check never reloads the app', () => {
  assert.equal(isNewBuild(null, 'abc'), false);
  assert.equal(isNewBuild('abc', null), false);
});

void test('a write the token may not do says which repo and which permission', () => {
  const blocked = refusal('CasHil/blog', { status: 403, needs: 'contents=write,pull_requests=write', data: { message: 'Resource not accessible by personal access token' } });
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /may not write to CasHil\/blog\. It needs contents=write, pull_requests=write\./);
  assert.match(refusal('CasHil/blog', { status: 403, needs: null, data: null }).message, /^The review token may not write to CasHil\/blog\. Add/);
  assert.equal(refusal('CasHil/blog', { status: 405, data: { message: 'Pull Request is not mergeable' } }).message, 'Pull Request is not mergeable');
  assert.equal(refusal('CasHil/blog', { status: 500, data: null }).message, 'GitHub answered 500');
});

const blogPr = { repo: 'CasHil/blog', number: 2 };
const offline = async () => { throw new TypeError('Failed to fetch'); };
const merged = async () => ({ ok: true, message: 'Merged #2.' });
const refused = async () => ({ ok: false, message: 'The review token may not write to CasHil/blog.' });
const never = () => new Promise(() => {});

function cardInFeed() {
  const feedCards = ['blog #2', 'home #9'];
  const setAside = () => {
    feedCards.splice(feedCards.indexOf('blog #2'), 1);
    return () => feedCards.unshift('blog #2');
  };
  return { feedCards, setAside };
}

void test('a swipe takes the card away at once while GitHub is still answering', () => {
  const { feedCards, setAside } = cardInFeed();
  const pending = new Set();
  const said = [];
  sendAway(setAside, (bringBack) => inBackground({ pr: blogPr, body: {}, bringBack }, { post: never, say: (r) => said.push(r), pending }));
  assert.deepEqual(feedCards, ['home #9']);
  assert.ok(pending.has(keyOf(blogPr)));
  assert.deepEqual(said, []);
});

void test('a refused swipe puts the card back and shows the reason', async () => {
  const { feedCards, setAside } = cardInFeed();
  const pending = new Set();
  const said = [];
  const runs = [];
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
  const said = [];
  await inBackground({ pr: blogPr, body: {}, bringBack: setAside() }, { post: merged, say: (r) => said.push(r.message), pending: new Set() });
  assert.deepEqual(feedCards, ['home #9']);
  const result = await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: offline, say: (r) => said.push(r.message), pending: new Set() });
  assert.equal(result.ok, false);
  assert.deepEqual(said, ['Merged #2.', 'No connection. Try again.', 'back']);
});

await test('the deploy config binds the push store, because wrangler.json overrides bindings set on the project', () => {
  const config = JSON.parse(fs.readFileSync(new URL('./wrangler.json', import.meta.url), 'utf8'));
  const bound = withPushBinding(config, 'abc123');
  assert.deepEqual(bound.kv_namespaces, [{ binding: 'PUSH', id: 'abc123' }]);
  assert.equal(bound.pages_build_output_dir, config.pages_build_output_dir);
  assert.deepEqual(withPushBinding(bound, 'def456').kv_namespaces, [{ binding: 'PUSH', id: 'def456' }]);
});

const offlineServer = async () => {
  throw new TypeError('Failed to fetch');
};
const listed = [{ repo: 'CasHil/cashil.dev', number: 1 }, { repo: 'CasHil/home', number: 2 }, { repo: 'CasHil/blog', number: 3 }, { repo: 'CasHil/x', number: 4 }];
const cardsById = { 1: { number: 1, state: 'waiting' }, 2: { number: 2, state: 'ready' }, 3: { number: 3, state: 'draft' } };
const cardServer = (listStatus = 200) => async (url) => {
  if (url === '/api/prs') return Response.json(listed, { status: listStatus });
  const n = Number(/\/api\/prs\/(\d+)\?repo=/.exec(url)?.[1]);
  return cardsById[n] ? Response.json(cardsById[n]) : new Response('', { status: 500 });
};

await test('the app loads each card on its own, drops drafts and broken cards, ready first', async () => {
  const progress = [];
  const loaded = await loadCards(cardServer(), (done, total) => progress.push(`${done}/${total}`));
  assert.deepEqual(loaded.cards.map((c) => c.number), [2, 1]);
  assert.equal(loaded.missing, 1);
  assert.deepEqual(progress, ['0/4', '1/4', '2/4', '3/4', '4/4']);
  assert.deepEqual(await loadCards(cardServer(503)), { status: 503, cards: null, missing: 0 });
  assert.deepEqual(await loadCards(offlineServer), { status: 0, cards: null, missing: 0 });
});

await test('every request the app makes has a time limit, so a stuck one cannot hang the feed', async () => {
  const signals = [];
  await loadCards(async (url, init) => {
    signals.push(init?.signal instanceof AbortSignal);
    return cardServer()(url);
  });
  assert.deepEqual(signals, [true, true, true, true, true]);
});

await test('one card is one request set, and only for Casper\'s repos', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.deepEqual(await openPrs(api), [{ repo: 'CasHil/cashil.dev', number: 7 }]);
  assert.equal((await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held))).state, 'ready');
  assert.equal(await cardFor(api, { repo: 'someone/else', number: 7 }, clips(held)), null);
  assert.equal(await cardFor(fakeApi([]).api, { repo: 'CasHil/cashil.dev', number: 7 }, clips(held)), null);
  assert.ok(calls.length <= 4);
  const missing = await cardRoute({ request: req('/api/prs/7?repo=someone%2Felse'), env: {}, params: { number: '7' } });
  assert.equal(missing.status, 404);
});

const unavailable = async () => new Response('Service Unavailable\n', { status: 503 });
const notJson = async () => new Response('not json', { status: 200 });
const stuckPreview = async (url, init) => {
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
  assert.equal(stuck.number, 7);
  assert.deepEqual(stuck.shots, []);
  const garbled = await cardFor(api, { repo: 'CasHil/cashil.dev', number: 7 }, notJson);
  assert.equal(garbled.number, 7);
  assert.equal(garbled.state, 'waiting');
});

await test('the notification prompt can never hold the feed back', async () => {
  assert.equal(await within(new Promise(() => {}), 10), null);
  assert.equal(await within(Promise.reject(new Error('denied')), 10), null);
  assert.equal(await within(Promise.resolve('ask'), 10), 'ask');
});

const publicFile = (name) => fs.readFileSync(new URL(`./public/${name}`, import.meta.url), 'utf8');
const IMPORT = /import \{([^}]+)\} from '\.\/([\w-]+\.js)(\?v=\w+)?'/g;

await test('the app\'s files are served no-cache, so a phone never pairs a new app.js with an old helper', () => {
  assert.match(publicFile('_headers'), /^\/\*\n\s+Cache-Control: no-cache$/m);
});

await test('every name app.js imports is exported by that file, under one version shared with index.html', async () => {
  const app = publicFile('app.js');
  const versions = new Set([...app.matchAll(IMPORT)].map((m) => m[3]));
  versions.add(/src="\/app\.js(\?v=\w+)?"/.exec(publicFile('index.html'))?.[1]);
  assert.equal(versions.size, 1);
  for (const [, names, file] of app.matchAll(IMPORT)) {
    const module = await import(`./public/${file}`);
    for (const name of names.split(',').map((n) => n.trim())) assert.ok(name in module, `${file} does not export ${name}`);
  }
});

await test('a page that never starts says why instead of loading forever', () => {
  const html = publicFile('index.html');
  assert.match(html, /The app did not start: \$\{window\.bootError/);
  assert.match(html, /onerror="window\.bootError/);
  assert.match(publicFile('app.js'), /^document\.documentElement\.dataset\.started = 'yes';$/m);
});

await test('a summary over 50 words fails the card and says why, so a PR stays small enough to read at a glance', () => {
  const long = `## Summary\n\n<!-- a hint that does not count -->\n${'word '.repeat(51)}\n\n## Criteria\n\n${'x '.repeat(300)}`;
  assert.match(longSummary(long), /^The summary is 51 words\. Keep it to 50/);
  assert.equal(longSummary(`## Summary\n\n${'word '.repeat(50)}\n\n\`\`\`text\n${'sketch '.repeat(40)}\n\`\`\``), null);
  assert.equal(verdict(pr({ body: long }), held), 'failing');
  assert.equal(verdict(pr(), held), 'ready');
  assert.deepEqual(card('CasHil/home', pr({ body: long }), null).problems, [longSummary(long)]);
});

const stackCard = (number, head, base, state = 'waiting') => ({ repo: 'CasHil/cashil.dev', number, head, base, state });

await test('a stack shows bottom first, together, where its first card would be, each marked with its place', () => {
  const cards = [stackCard(9, 'top', 'mid'), stackCard(5, 'solo', 'main'), stackCard(7, 'mid', 'low'), stackCard(6, 'low', 'main', 'ready'), stackCard(3, 'other', 'main', 'failing')];
  const ordered = inStackOrder(cards);
  assert.deepEqual(ordered.map((c) => c.number), [6, 7, 9, 5, 3]);
  assert.deepEqual(ordered.map((c) => c.stack ?? null), [{ at: 1, of: 3 }, { at: 2, of: 3 }, { at: 3, of: 3 }, null, null]);
  assert.deepEqual(inStackOrder([stackCard(1, 'a', 'b'), stackCard(2, 'b', 'a')]).map((c) => c.number).toSorted(), [1, 2]);
});

const rules = (css) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector, block]) => ({ selector: selector.trim(), block }));

await test('a swipe can start anywhere on a card: nothing that scrolls inside it takes the sideways drag', () => {
  for (const { selector, block } of rules(publicFile('style.css'))) {
    if (/overflow(-[xy])?:[^;]*\b(auto|scroll)/.test(block) && selector !== '#feed') assert.match(block, /touch-action:\s*pan-y/, `${selector} scrolls but lets the browser take a sideways drag, so a swipe that starts there is cancelled`);
  }
});

await test('the toast lets swipes through to the card under it, except on its Undo button', () => {
  const css = rules(publicFile('style.css'));
  assert.match(css.find((r) => r.selector === '#toast').block, /pointer-events:\s*none/);
  assert.match(css.find((r) => r.selector === '#toast button').block, /pointer-events:\s*auto/);
});

const stalePost = async () => ({ ok: false, stale: true, message: '#7 got new commits since you saw it. It is back with them.' });
const mergedPost = async () => ({ ok: true, message: 'Merged #7.' });

await test('a merge refused for new commits brings the card back and reloads the feed', async () => {
  const said = [];
  await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: stalePost, say: () => {}, pending: new Set(), reload: () => said.push('reload') });
  await inBackground({ pr: blogPr, body: {}, bringBack: () => said.push('back') }, { post: mergedPost, say: () => {}, pending: new Set(), reload: () => said.push('reload') });
  assert.deepEqual(said, ['back', 'reload']);
});

await test('a PR stacked on another branch waits and cannot be merged until its base is main', async () => {
  const stacked = { base: { ref: 'chore/below', repo: { default_branch: 'main' } } };
  assert.equal(verdict(pr(stacked), held), 'waiting');
  assert.equal(verdict(pr({ base: { ref: 'main', repo: { default_branch: 'main' } } }), held), 'ready');
  const { api, calls } = fakeApi([pr(stacked)]);
  const stackedMerge = await merge(api, { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' }, clips(held));
  assert.deepEqual(stackedMerge, { ok: false, message: '#7 sits on chore/below, not main. Merge the PR below it first.' });
  assert.ok(!calls.some((c) => c.startsWith('PUT')));
});
