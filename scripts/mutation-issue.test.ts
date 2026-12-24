import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const pattern = /grep -qE '([^']+)' "\$REPORT"/.exec(readFileSync('.github/actions/mutation-issue/action.yml', 'utf8'))?.[1] ?? '';
const listsSurvivors = (report: string): boolean => spawnSync('grep', ['-qE', pattern], { input: report }).status === 0;

test.each([
  ['Stryker', '[Survived] ArrayDeclaration\nscripts/posts.ts:12:5\n'],
  ['Stryker, on a line no test runs', '[NoCoverage] StringLiteral\n'],
  ['cargo-mutants', 'src/config.rs:244:34: replace < with == in Config::ep_error\n'],
  ['cargo-mutants, on removed code', 'src/db.rs:84:36: delete -\n'],
])('a run that found survivors did its work: %s', (_, report) => {
  expect(listsSurvivors(report)).toBe(true);
});

test.each([
  ['a Rust test that panics on the unbroken code', "FAILED   Unmutated baseline in 26s build + 17s test\nthread 'reads_config' panicked at src/lib.rs:4:5:\nassertion failed\n"],
  ['a Rust compile error', 'error[E0425]: cannot find value `x`\n --> src/lib.rs:4:5\n'],
  ['shards without results', 'No missed mutants in the results; see the run for what failed.\n'],
  ['a Stryker run that stopped in its first test run', 'ERROR Stryker There were failed tests in the initial test run.\n'],
])('a run that stopped before it broke any code tested nothing: %s', (_, report) => {
  expect(listsSurvivors(report)).toBe(false);
});
