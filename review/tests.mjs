import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailList, reviewer } from './lib/access.js';
import { gate } from './lib/gate.js';
import { changesManifest } from '../scripts/proof-changes.mjs';
import { card, feed, merge, sendBack, summary, verdict } from './lib/feed.js';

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

function fakeApi(prs, homePrs = []) {
  const calls = [];
  const api = async (repo, path, init = {}) => {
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

await test('feed covers both repos, drops drafts and puts ready PRs first', async () => {
  const home = pr({ number: 9, head: { sha: 'h', ref: 'kb/x', repo: { full_name: 'CasHil/home' } } });
  const { api } = fakeApi([pr({ number: 1, mergeable_state: 'blocked' }), pr({ number: 2 }), pr({ number: 3, draft: true })], [home]);
  const cards = await feed(api, clips(held));
  assert.deepEqual(cards.map((c) => `${c.repo} ${c.number}`), ['CasHil/cashil.dev 2', 'CasHil/home 9', 'CasHil/cashil.dev 1']);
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

await test('only the two repos can be merged or sent back', async () => {
  const { api, calls } = fakeApi([pr()]);
  assert.equal((await merge(api, { repo: 'CasHil/other', number: 7, sha: 'abcdef1234' }, clips(held))).ok, false);
  assert.equal((await sendBack(api, { repo: 'CasHil/other', number: 7, reason: 'x' })).ok, false);
  assert.deepEqual(calls, []);
});

await test('merge refuses a PR that changed or is not ready', async () => {
  const site = { repo: 'CasHil/cashil.dev', number: 7, sha: 'abcdef1234' };
  assert.equal((await merge(fakeApi([pr()]).api, { ...site, sha: 'other' }, clips(held))).ok, false);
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
  assert.equal((await sendBack(api, { ...target, reason: 'Make it bigger' })).ok, true);
  assert.deepEqual(calls, ['POST site/issues/7/comments']);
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
