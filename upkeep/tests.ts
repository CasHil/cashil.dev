import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changesIn, hiddenPairs, hotspots, isOwnCode, levelsOf } from './lib/history.ts';
import { issueBody, TITLE } from './lib/issue.ts';
import { isSkipped, REPOS } from './lib/repos.ts';
import { saveIssue } from './lib/save.ts';

const times = (count: number, files: string[]): string[][] => Array.from({ length: count }, () => files);
const nested = (levels: number): string => `${'  '.repeat(levels)}x\n`.repeat(100);
const skipped = (name: string, file: string): boolean => REPOS.some((repo) => repo.name === `CasHil/${name}` && isSkipped(repo, file));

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
  const body = issueBody({ spots, pairs: [{ files: ['a.ts', 'b.ts'], together: 6, percent: 80 }] }) ?? '';
  assert.match(body, /- `c\.ts`: 5 merges in 30 days, 400 levels of indentation\n\nAnd 2 more/);
  assert.doesNotMatch(body, /`d\.ts`/);
  assert.match(body, /- `a\.ts` and `b\.ts`: together in 6 merges, 80% of their average/);
  assert.equal(issueBody({ spots: [], pairs: [] }), null);
});

await test('skips words and code that follows someone else', () => {
  assert.equal(skipped('cashil.dev', 'src/i18n/locales/en/intro.ts'), true);
  assert.equal(skipped('cashil.dev', 'src/i18n/career.ts'), false);
  assert.equal(skipped('olaf-rs', 'src/olaf_db.c'), true);
  assert.equal(skipped('olaf-rs', 'rust/olaf/src/db.rs'), false);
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
