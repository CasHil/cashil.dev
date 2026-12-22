import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Api } from './lib/feed.ts';
import type { Numbers, Week } from './lib/numbers.ts';
import { publish, reportOf } from './lib/report.ts';
import { seed } from './lib/seed.ts';

const week = (extra: Partial<Week> = {}): Week => ({ needed: 2, merged: 5, reverted: 0, typical: 120_000, slowest: 7_200_000, unattended: 30_000, share: 0.5, ...extra });
const numbers: Numbers = { at: 1, now: week(), before: week({ needed: 3 }) };

function fakeApi(page: string | null): { api: Api; calls: string[]; bodies: string[] } {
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
  const first = fakeApi(null);
  assert.equal(await publish(first.api, numbers), 'Numbers page updated.');
  assert.equal(first.calls.at(-1), 'POST CasHil/home/git/refs');
  assert.match(first.bodies[0] ?? '', /Needed you \| 2 of 5 \| 3 of 5/);
  const later = fakeApi('old');
  await publish(later.api, numbers);
  assert.equal(later.calls.at(-1), 'PATCH CasHil/home/git/refs/heads/review-numbers');
  assert.ok([...first.calls, ...later.calls].every((call) => call.includes(' CasHil/home/')));
});

void test('numbers that did not change make no commit', async () => {
  const { api, calls } = fakeApi(reportOf(numbers));
  assert.equal(await publish(api, numbers), 'Numbers page unchanged.');
  assert.equal(calls.length, 1);
});

const storeOf = (data: Map<string, string>) => ({
  get: async (key: string) => data.get(key) ?? null,
  put: async (key: string, value: string) => { data.set(key, value); },
  list: async (prefix: string) => [...data].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value })),
});

void test('the first run takes over the numbers and the fixes under way, and no phone or approval; later runs leave the old storage alone', async () => {
  const old = new Map([['metrics', 'm'], ['fixing:CasHil/blog#1', 'f'], ['sub:phone', 's'], ['approved:CasHil/blog#1', 'a']]);
  const fresh = new Map<string, string>();
  await seed(storeOf(fresh), async () => storeOf(old));
  assert.deepEqual([...fresh], [['fixing:CasHil/blog#1', 'f'], ['metrics', 'm']]);
  assert.equal(await seed(storeOf(fresh), () => Promise.reject(new Error('gone'))), 'Storage ready.');
});
