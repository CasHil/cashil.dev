import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evalCap, evalCost, recordEval } from './eval.ts';
import { geminiOutcome, modelCost } from './gemini.ts';
import { anchoredCycle, budgetForRun, currentCycle, nextCycleStart, pickRepo, record, spent, type Ledger } from './pacer.ts';
import { claudeOutcome } from './result.ts';

const start = '2026-12-01T00:00:00.000Z';
const plan = { monthlyUsd: 100, runsPerDay: 4, maxPerRunUsd: 5, minPerRunUsd: 0.05, reserveUsd: 0 };
const empty: Ledger = { cycleStart: start, exhausted: false, runs: [] };
const run = (repo: string, at: string, costUsd = 1) => ({ repo, at, costUsd, outcome: 'success' });

void test('a cycle lasts one calendar month', () => {
  assert.equal(nextCycleStart(start).toISOString(), '2027-01-01T00:00:00.000Z');
});

void test('a new ledger starts its cycle at the given start', () => {
  assert.deepEqual(currentCycle(undefined, new Date('2026-12-05T00:00:00Z'), start), empty);
});

void test('a ledger from an earlier cycle starts over at the latest cycle start', () => {
  const old: Ledger = { cycleStart: '2026-10-01T00:00:00.000Z', exhausted: true, runs: [run('a', '2026-10-02T00:00:00Z')] };
  assert.deepEqual(currentCycle(old, new Date('2026-12-05T00:00:00Z'), start), empty);
});

void test('the credit left is spread over the runs left in the cycle', () => {
  const ledger = { ...empty, runs: [run('a', '2026-12-02T00:00:00Z', 40)] };
  assert.equal(spent(ledger), 40);
  assert.equal(budgetForRun(ledger, new Date('2026-12-16T00:00:00Z'), plan), 0.94);
});

void test('one run never gets more than the per-run cap', () => {
  assert.equal(budgetForRun(empty, new Date('2026-12-31T20:00:00Z'), plan), 5);
});

void test('no run when the credit is used up', () => {
  assert.equal(budgetForRun({ ...empty, runs: [run('a', '2026-12-02T00:00:00Z', 100)] }, new Date('2026-12-17T00:00:00Z'), plan), 0);
});

void test('picks the repo tried longest ago, skipping busy ones and those tried in the last hour', () => {
  const ledger = { ...empty, runs: [run('a', '2026-12-03T00:00:00Z'), run('b', '2026-12-02T00:00:00Z'), run('c', '2026-12-04T23:30:00Z')] };
  const now = new Date('2026-12-05T00:00:00Z');
  assert.equal(pickRepo(['a', 'b', 'c', 'd'], ledger, new Set(['d']), now), 'b');
  assert.equal(pickRepo(['a', 'b', 'c', 'd'], ledger, new Set(['b', 'd']), now), 'a');
  assert.equal(pickRepo(['c'], ledger, new Set(), now), undefined);
});

void test('a run after the credit ran out starts a new cycle', () => {
  const dry = record(empty, run('a', '2026-12-20T00:00:00.000Z', 0), true);
  assert.equal(dry.exhausted, true);
  assert.deepEqual(record(dry, run('b', '2026-12-28T00:00:00.000Z'), false), {
    cycleStart: '2026-12-28T00:00:00.000Z',
    exhausted: false,
    runs: [run('b', '2026-12-28T00:00:00.000Z')],
  });
});

void test('reads the cost and PR links from the CLI result', () => {
  const link = 'https://github.com/CasHil/blog/pull/31';
  const stdout = JSON.stringify({ subtype: 'success', is_error: false, total_cost_usd: 0.71, result: `${link} fixes a dead link. ${link}` });
  assert.deepEqual(claudeOutcome(stdout, 1), { costUsd: 0.71, label: 'success', creditEmpty: false, links: [link], text: `${link} fixes a dead link. ${link}` });
});

void test('counts the whole budget when the CLI gives no result', () => {
  assert.deepEqual(claudeOutcome('', 0.8), { costUsd: 0.8, label: 'no result', creditEmpty: false, links: [], text: '' });
});

void test('spots an empty credit balance', () => {
  const stdout = JSON.stringify({ subtype: 'success', is_error: true, total_cost_usd: 0, result: 'Credit balance is too low' });
  assert.deepEqual(claudeOutcome(stdout, 1), { costUsd: 0, label: 'credit empty', creditEmpty: true, links: [], text: 'Credit balance is too low' });
  assert.equal(claudeOutcome('Credit balance is too low', 1).costUsd, 0);
});

void test('no run sooner than the plan allows after the last one', () => {
  const ledger = { ...empty, runs: [run('a', '2026-12-10T00:00:00Z', 0)] };
  const daily = { ...plan, monthlyUsd: 10, runsPerDay: 1 };
  assert.equal(budgetForRun(ledger, new Date('2026-12-10T20:00:00Z'), daily), 0);
  assert.equal(budgetForRun(ledger, new Date('2026-12-10T23:30:00Z'), daily), 0.45);
});

void test('prices Gemini tokens per model, cached input at the cache rate', () => {
  const tokens = { prompt: 1_000_000, cached: 600_000, candidates: 100_000, thoughts: 100_000 };
  assert.equal(modelCost('gemini-3.8-flash', tokens), 0.6 + 0.09 + 1.5);
  assert.equal(modelCost('some-new-model', tokens), 1.6 + 0.24 + 4);
});

void test('reads the cost and PR links from the Gemini CLI result', () => {
  const link = 'https://github.com/CasHil/home/pull/400';
  const tokens = { prompt: 200_000, cached: 0, candidates: 0, thoughts: 0 };
  const stdout = JSON.stringify({ response: `Opened ${link}`, stats: { models: { 'gemini-3.1-flash-lite': { tokens } } } });
  assert.deepEqual(geminiOutcome(stdout, 1), { costUsd: 0.05, label: 'success', creditEmpty: false, links: [link], text: `Opened ${link}` });
});

void test('spots an empty Gemini balance and counts the budget when there is no result', () => {
  const stdout = JSON.stringify({ error: { message: 'Request failed with status 402: prepay balance is empty' } });
  assert.deepEqual(geminiOutcome(stdout, 1), { costUsd: 0, label: 'credit empty', creditEmpty: true, links: [], text: 'Request failed with status 402: prepay balance is empty' });
  assert.deepEqual(geminiOutcome('', 0.4), { costUsd: 0.4, label: 'no result', creditEmpty: false, links: [], text: '' });
});

void test('a PR numbered 402 or a run that mentions the credit is not an empty balance', () => {
  const link = 'https://github.com/CasHil/home/pull/402';
  const tokens = { prompt: 200_000, cached: 402, candidates: 0, thoughts: 0 };
  const gemini = JSON.stringify({ response: `Opened ${link}`, stats: { models: { 'gemini-3.1-flash-lite': { tokens } } } });
  assert.equal(geminiOutcome(gemini, 1).label, 'success');
  assert.equal(geminiOutcome(gemini, 1).creditEmpty, false);
  const claude = JSON.stringify({ subtype: 'success', is_error: false, total_cost_usd: 0.5, result: 'Fixed the "credit balance is too low" message' });
  assert.deepEqual(claudeOutcome(claude, 1), { costUsd: 0.5, label: 'success', creditEmpty: false, links: [], text: 'Fixed the "credit balance is too low" message' });
});

void test('a Gemini run that fails before any JSON keeps its message', () => {
  const stderr = 'Gemini CLI is not running in a trusted directory.';
  assert.deepEqual(geminiOutcome(stderr, 0.3), { costUsd: 0.3, label: 'no result', creditEmpty: false, links: [], text: stderr });
});

void test('a run that never got going blocks neither its repo nor the next run', () => {
  const ledger = { ...empty, runs: [{ ...run('a', '2026-12-10T00:00:00Z', 0.3), outcome: 'no result' }] };
  const now = new Date('2026-12-10T01:00:00Z');
  assert.equal(pickRepo(['a'], ledger, new Set(), now), 'a');
  assert.ok(budgetForRun(ledger, now, { ...plan, runsPerDay: 1 }) > 0);
});

void test('an eval gets at most a quarter of the credit left', () => {
  assert.equal(evalCap(empty, 15), 15);
  assert.equal(evalCap({ ...empty, runs: [run('a', '2026-12-10T00:00:00Z', 60)] }, 15), 10);
  assert.equal(evalCap(empty, Number('$15')), 0);
  assert.equal(evalCap({ ...empty, runs: [run('a', '2026-12-10T00:00:00Z', 101)] }, 15), 0);
});

void test('an eval counts as spent, but the next quality run still goes ahead', () => {
  const ledger = recordEval(empty, '2026-12-16T00:00:00Z', 12);
  assert.equal(spent(ledger), 12);
  assert.equal(budgetForRun(ledger, new Date('2026-12-16T01:00:00Z'), plan), 1.38);
});

void test('an eval that left no result counts for its whole cap', () => {
  assert.equal(evalCost('{"costUsd":3.2,"runs":[]}', 15), 3.2);
  assert.equal(evalCost(undefined, 15), 15);
  assert.equal(evalCost('{}', 15), 15);
});

void test('a run started by hand skips the spacing but keeps its share', () => {
  const ledger = { ...empty, runs: [run('a', '2026-12-10T00:00:00Z', 0)] };
  const daily = { ...plan, monthlyUsd: 10, runsPerDay: 1 };
  assert.equal(budgetForRun(ledger, new Date('2026-12-10T20:00:00Z'), daily, true), 0.45);
});

void test('a credit with a known refill day paces to that day and keeps runs since the refill', () => {
  const saved = { cycleStart: '2026-12-22T00:00:00.000Z', exhausted: false, runs: [run('a', '2026-11-30T00:00:00.000Z', 3), run('b', '2026-12-22T01:00:00.000Z', 1)] };
  const now = new Date('2026-12-25T00:00:00Z');
  const ledger = anchoredCycle(saved, now, '2026-10-27T00:00:00Z');
  assert.equal(ledger.cycleStart, '2026-11-27T00:00:00.000Z');
  assert.deepEqual(ledger.runs.map((r) => r.repo), ['a', 'b']);
  assert.deepEqual(anchoredCycle(saved, new Date('2026-12-28T00:00:00Z'), '2026-10-27T00:00:00Z').runs, []);
  assert.equal(budgetForRun(ledger, now, { ...plan, maxPerRunUsd: 50, reserveUsd: 16 }), 10);
});
