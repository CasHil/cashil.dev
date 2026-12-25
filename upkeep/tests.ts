import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { reasonFor } from './lib/failure.ts';
import { logOf } from './lib/github.ts';
import { caughtBy, isMissing, started, countPerBranch, minutesOf, mutationScore, readRecord, scoreDrop } from './lib/guards.ts';
import { changesIn, hiddenPairs, hotspots, isOwnCode, levelsOf } from './lib/history.ts';
import { issueBody, TITLE } from './lib/issue.ts';
import { isSkipped, REPOS } from './lib/repos.ts';
import { saveIssue } from './lib/save.ts';

const times = (count: number, files: string[]): string[][] => Array.from({ length: count }, () => files);
const nested = (levels: number): string => `${'  '.repeat(levels)}x\n`.repeat(100);
const skipped = (name: string, file: string): boolean => REPOS.some((repo) => repo.name === `CasHil/${name}` && isSkipped(repo, file));
const ran = (path: string, end: string) => ({ id: 1, path, event: 'push', run_started_at: '2026-12-28T10:00:00Z', updated_at: `2026-12-28T10:${end}Z` });
const entry = (repo: string, score: number | null): string => JSON.stringify({ week: '2026-12-28', repo, hotspots: 0, hiddenPairs: 0, mutationScore: score, caught: {}, minutes: {} });

await test('reads each merge in the history as one change', () => {
  assert.deepEqual(changesIn('\0abc\n\nsrc/a.ts\nsrc/b.ts\n\0def\n\nsrc/a.ts\n'), [['src/a.ts', 'src/b.ts'], ['src/a.ts']]);
  assert.deepEqual(changesIn(''), []);
});

await test('counts indentation in levels, whatever a level is made of', () => {
  const code = 'if (a) {\n  if (b) {\n    c();\n  }\n}\n\n';
  assert.equal(levelsOf(code), 4);
  assert.equal(levelsOf(code.replaceAll('  ', '    ')), 4);
  assert.equal(levelsOf(code.replaceAll('  ', '\t')), 4);
});

await test('leaves out tests, notes and styles', () => {
  const files = ['src/a.ts', 'src/a.test.ts', 'pulls/tests.ts', 'tests/b.rs', 'a.md', 'a.css', 'scripts/check.py', 'scripts/test_check.py', 'x/PipelineTest.java'];
  assert.deepEqual(files.filter(isOwnCode), ['src/a.ts', 'scripts/check.py']);
});

await test('a hotspot is nested deeply and changes often, not one of the two', () => {
  const sources = new Map([['deep.ts', nested(5)], ['busy.ts', nested(0)], ['both.ts', nested(5)], ['worst.ts', nested(9)]]);
  const changes = [...times(4, ['deep.ts']), ...times(40, ['busy.ts']), ...times(5, ['both.ts', 'worst.ts', 'deleted.ts'])];
  assert.deepEqual(hotspots(changes, sources), [
    { file: 'worst.ts', changes: 5, levels: 900, score: 4500 },
    { file: 'both.ts', changes: 5, levels: 500, score: 2500 },
  ]);
});

await test('finds files that change together while neither imports the other', () => {
  const sources = new Map([['a.ts', 'x'], ['b.ts', 'x'], ['c.ts', "import { x } from './a.ts'"], ['d.ts', 'x']]);
  const changes = [...times(6, ['a.ts', 'b.ts', 'c.ts']), ...times(2, ['a.ts']), ...times(4, ['a.ts', 'd.ts'])];
  assert.deepEqual(hiddenPairs(changes, sources), [
    { files: ['b.ts', 'c.ts'], together: 6, percent: 100 },
    { files: ['a.ts', 'b.ts'], together: 6, percent: 67 },
  ]);
});

await test('a sweep over the whole repo says nothing about which files belong together', () => {
  const files = Array.from({ length: 31 }, (_, i) => `f${i}.ts`);
  assert.deepEqual(hiddenPairs(times(9, files), new Map(files.map((file) => [file, 'x']))), []);
});

await test('lists three items at most, and nothing when there is nothing to do', () => {
  const spots = ['a', 'b', 'c', 'd', 'e'].map((file) => ({ file: `${file}.ts`, changes: 5, levels: 400, score: 2000 }));
  const body = issueBody({ spots, pairs: [{ files: ['a.ts', 'b.ts'], together: 6, percent: 80 }], drop: null }) ?? '';
  assert.match(body, /- `c\.ts`: 5 merges in 30 days, 400 levels of indentation\n\nAnd 2 more/);
  assert.doesNotMatch(body, /`d\.ts`/);
  assert.match(body, /- `a\.ts` and `b\.ts`: together in 6 merges, 80% of their average/);
  assert.equal(issueBody({ spots: [], pairs: [], drop: null }), null);
});

await test('skips words and code that follows someone else', () => {
  assert.equal(skipped('cashil.dev', 'src/i18n/locales/en/intro.ts'), true);
  assert.equal(skipped('cashil.dev', 'src/i18n/career.ts'), false);
  assert.equal(skipped('olaf-rs', 'src/olaf_db.c'), true);
  assert.equal(skipped('olaf-rs', 'rust/olaf/src/db.rs'), false);
});

await test('names the steps and the rules that stopped a change, not what a passing job printed', () => {
  const log = 'src/a.ts  sonarjs(cognitive-complexity)  0 -> 1\nat process(internal)\nwarning: clippy::too_many_lines\nsrc/b.ts  sonarjs(cognitive-complexity)  0 -> 2';
  const steps = [{ name: 'Tests', conclusion: 'success' }, { name: `Run own/action@${'a'.repeat(40)}`, conclusion: 'failure' }];
  assert.deepEqual(caughtBy({ id: 1, steps }, log), ['step: Run own/action', 'clippy::too_many_lines', 'sonarjs(cognitive-complexity)']);
  assert.deepEqual(caughtBy({ id: 1, steps: steps.slice(0, 1) }, log), []);
});

await test('counts a catch once per branch, however often it failed there', () => {
  const caught = [{ branch: 'a', check: 'x' }, { branch: 'a', check: 'x' }, { branch: 'b', check: 'x' }, { branch: 'b', check: 'y' }];
  assert.deepEqual(countPerBranch(caught), { x: 2, y: 1 });
});

await test('adds up the minutes per workflow', () => {
  assert.deepEqual(minutesOf([ran('.github/workflows/checks.yml', '02:20'), ran('.github/workflows/checks.yml', '01:20'), ran('dynamic/codeql', '10:00')]), { 'checks.yml': 4, codeql: 10 });
});

await test('reads the mutation score of both tools, over all shards', () => {
  assert.equal(mutationScore('ERROR Final mutation score 71.97 under breaking threshold 100'), 71.97);
  assert.equal(mutationScore('488 mutants tested in 50m: 17 missed, 453 caught, 16 unviable, 2 timeouts\n12 mutants tested in 1m: 3 missed, 9 caught'), 95.87);
  assert.equal(mutationScore('INFO Final mutation score of 100.00 is greater than or equal to break threshold 100'), 100);
  assert.equal(mutationScore('10 mutants tested in 1m: 10 caught'), 100);
  assert.equal(mutationScore('The run crashed'), null);
  assert.equal(mutationScore('Mutation testing: no changed source lines since abc123, nothing to mutate.'), null);
});

await test('a score that falls two points is work, a smaller change is not', () => {
  const record = readRecord([entry('a', 80), entry('b', 50), entry('a', null), ''].join('\n'));
  assert.deepEqual(scoreDrop(record, 'a', 78), { from: 80, to: 78 });
  assert.equal(scoreDrop(record, 'a', 78.5), null);
  assert.equal(scoreDrop(record, 'a', null), null);
  assert.equal(scoreDrop(record, 'c', 10), null);
  assert.match(issueBody({ spots: [], pairs: [], drop: { from: 80, to: 78 } }) ?? '', /From 80% to 78%/);
});

const failing = (stderr: string) => (): string =>
  execFileSync(process.execPath, ['-e', `console.error(${JSON.stringify(stderr)}); process.exit(1)`, 'body=private/file.md'], { encoding: 'utf8', stdio: 'pipe' });

function reasonOf(work: () => string): string {
  try {
    return work();
  } catch (error) {
    assert.match(String(error), /private\/file\.md/);
    return reasonFor(error);
  }
}

await test('a failure names no file of a private repo', () => {
  assert.equal(reasonOf(failing('gh: Not Found (HTTP 404)')), 'GitHub answered 404');
  assert.equal(reasonOf(failing('fatal: could not read private/file.md')), 'Error');
});

function writesTo(open: { number: number; title: string }[], body: string | null): string[] {
  const calls: string[] = [];
  const answers = new Map([['user', '{"login":"me"}'], ['repos/a/b/issues?state=open&creator=me&per_page=100', JSON.stringify(open)]]);
  saveIssue((args) => {
    const answer = answers.get(args.join(' '));
    if (answer === undefined) calls.push(args.join(' '));
    return answer ?? '';
  }, 'a/b', body);
  return calls;
}

await test('keeps one issue per repo: opened, updated, and closed once nothing is left', () => {
  const open = [{ number: 6, title: 'Something else' }, { number: 7, title: TITLE }];
  assert.deepEqual(writesTo([], 'list'), [`repos/a/b/issues -f title=${TITLE} -f body=list`]);
  assert.deepEqual(writesTo(open, 'list'), ['-X PATCH repos/a/b/issues/7 -f body=list']);
  assert.deepEqual(writesTo(open, null), ['-X PATCH repos/a/b/issues/7 -f state=closed']);
  assert.deepEqual(writesTo([], null), []);
});

await test('reads no log for a job that never started or whose log is gone', () => {
  assert.equal(started({ id: 1, conclusion: 'failure', steps: [] }), false);
  assert.equal(started({ id: 1, conclusion: 'cancelled', steps: [{ name: 'a', conclusion: 'skipped' }, { name: 'b', conclusion: null }] }), false);
  assert.equal(started({ id: 1, conclusion: 'failure', steps: [{ name: 'a', conclusion: 'failure' }] }), true);
  assert.equal(isMissing(new Error('gh: Not Found (HTTP 404)')), true);
  assert.equal(isMissing(new Error('gh: HTTP 500')), false);
});

await test('asks for a log with its colour codes, which a newer GitHub CLI refuses otherwise', () => {
  const coloured = '\u001B[31mred\u001B[39m';
  const newerCli = (args: string[]): string => {
    if (!args.includes('--allow-escape-sequences')) throw new Error('the response contains terminal escape sequences');
    return coloured;
  };
  assert.equal(logOf('a/b', { id: 1, steps: [{ name: 'a', conclusion: 'failure' }] }, newerCli), coloured);
});
