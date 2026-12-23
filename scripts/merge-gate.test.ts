import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { expect, test } from 'vitest';
import { check, checkTool, mainCheckProblem, namedMerge } from './merge-gate.ts';
import { latestRuns } from './check-runs.ts';
import { weakenedTests } from './doors.ts';

function gateOnGreenPullRequest(base: string, files: object[] = [{ filename: 'src/App.tsx' }]): string {
  const github = {
    '/pulls/9': { state: 'open', body: '## Summary\n## Evidence\n## Merge Danger', base: { sha: 'a', ref: base }, head: { sha: 'b' }, changed_files: files.length },
    '/pulls/9/files': files,
    '/commits/b/check-runs': { check_runs: [{ id: 1, name: 'check', status: 'completed', conclusion: 'success', app: { slug: 'github-actions' } }] },
    '/commits/b/status': { statuses: [] },
  };
  const bin = mkdtempSync(join(tmpdir(), 'merge-gate-'));
  const answer = `const github = ${JSON.stringify(github)}; const path = process.argv[3].split('?')[0].replace('repos/CasHil/cashil.dev', '');`;
  writeFileSync(join(bin, 'gh'), `#!/usr/bin/env node\n${answer} console.log(JSON.stringify(github[path]));\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  const env = { ...process.env, PATH: `${bin}${delimiter}${process.env['PATH'] ?? ''}` };
  return spawnSync('node', ['scripts/merge-gate.ts', '--pr', '9'], { encoding: 'utf8', env }).stdout.trim();
}

test('a green PR into main may be merged', () => {
  expect(gateOnGreenPullRequest('main')).toMatch(/^OK to merge: gh pr merge 9 -R CasHil\/cashil\.dev --merge --match-head-commit b$/);
});

test('a green PR stacked on another branch waits until main is its base', () => {
  expect(gateOnGreenPullRequest('feat/first-in-stack')).toMatch(/^Blocked: PR #9: it merges into feat\/first-in-stack, not main\./);
});

test('a renamed file counts under both names, and package.json is a door', () => {
  expect(gateOnGreenPullRequest('main', [{ filename: 'docs/a.md', previous_filename: 'knip.json' }])).toMatch(/one-way door \(knip\.json\)/);
  expect(gateOnGreenPullRequest('main', [{ filename: 'package.json' }])).toMatch(/one-way door \(package\.json\)/);
});

const sha = 'a'.repeat(40);
const merge = `gh pr merge 12 -R CasHil/cashil.dev --merge --match-head-commit ${sha}`;

test('a merge is one plain command that names the repo, the PR and the commit', () => {
  const named = { repo: 'CasHil/cashil.dev', number: '12', sha };
  expect(namedMerge(merge)).toEqual(named);
  expect(namedMerge(`gh pr merge --repo=CasHil/cashil.dev -d --match-head-commit=${sha} #12`)).toEqual(named);
  expect(namedMerge(`gh api -X PUT repos/CasHil/cashil.dev/pulls/12/merge -f merge_method=merge -f sha=${sha}`)).toEqual(named);
});

test.each(['gh pr merge 12', `git push && ${merge}`, `${merge} --admin`, merge.replace(sha, 'aaaaaaa'), 'gh pr -R CasHil/cashil.dev merge 12', 'gh \\\n pr merge 12', 'gh api -iXPATCH repos/CasHil/cashil.dev/git/refs/heads%2Fmain -fsha=x', "gh api -X PUT repos/CasHil/cashil.dev/contents/a.md -f message='x -f branch=y' -f content=x"])('any other way to main is blocked: %s', (command) => {
  expect(check(command)).toMatch(/could put a commit on main/);
});

test.each(['gh pr view 12', 'gh pr create --title "Explain gh pr merge"', 'node --test src/updateRef.test.ts', 'gh api repos/CasHil/cashil.dev/git/refs/heads/main', 'git merge main', 'git push -u origin feat/x', 'git commit -m "Explain gh pr merge"', 'gh api -X PUT repos/CasHil/cashil.dev/contents/a.md -f content=x -f branch=feat/x'])('a command that merges nothing passes: %s', (command) => {
  expect(check(command)).toBeNull();
});

test('a home PR is merged in home; other repos have their own rules', () => {
  expect(check(merge.replace('cashil.dev', 'home'))).toMatch(/its own gate/);
  expect(check(merge.replace('cashil.dev', 'blog'))).toBeNull();
});

test('the GitHub tools of an agent cannot merge or write to main', () => {
  expect(checkTool('mcp__github__merge_pull_request', undefined)).toMatch(/one command/);
  for (const branch of ['main', 'heads/main', 'refs/heads/main', '', null, undefined]) expect(checkTool('mcp__github__push_files', branch)).toMatch(/only through a pull request/);
  expect(checkTool('mcp__github__push_files', 'feat/x')).toBeNull();
  expect(checkTool('mcp__github__pull_request_read', undefined)).toBeNull();
});

const ran = (id: number, conclusion: string) => ({ id, name: 'check', status: 'completed', conclusion, app: { slug: 'github-actions' } });

test('the main check has to have passed; a skipped rerun changes nothing', () => {
  expect(mainCheckProblem([])).toBe('check (never ran)');
  expect(mainCheckProblem(latestRuns([ran(1, 'failure'), ran(2, 'skipped')]))).toBe('check (failure)');
  expect(mainCheckProblem(latestRuns([ran(1, 'success'), ran(2, 'skipped')]))).toBeNull();
  expect(mainCheckProblem(latestRuns([ran(1, 'failure'), ran(2, 'success')]))).toBeNull();
});

test('a removed test is named, also when it is renamed away or loses more than it gains', () => {
  expect(weakenedTests([{ filename: 'src/a.test.ts', status: 'removed' }, { filename: 'a.md', previous_filename: 'src/b.test.tsx' }])).toEqual(['src/a.test.ts', 'src/b.test.tsx']);
  expect(weakenedTests([{ filename: 'src/a.test.ts', status: 'modified', additions: 1, deletions: 9 }])).toEqual(['src/a.test.ts']);
  expect(weakenedTests([{ filename: 'src/a.test.ts', status: 'modified', additions: 9, deletions: 1 }])).toEqual([]);
});
