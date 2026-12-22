import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { expect, test } from 'vitest';

function gateOnGreenPullRequest(base: string): string {
  const github = {
    '/pulls/9': { state: 'open', body: '## Summary\n## Evidence\n## Merge Danger', base: { sha: 'a', ref: base }, head: { sha: 'b' } },
    '/pulls/9/files': [{ filename: 'src/App.tsx' }],
    '/commits/b/check-runs': { check_runs: [{ id: 1, name: 'check', status: 'completed', conclusion: 'success' }] },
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
  expect(gateOnGreenPullRequest('main')).toBe('OK to merge.');
});

test('a green PR stacked on another branch waits until main is its base', () => {
  expect(gateOnGreenPullRequest('feat/first-in-stack')).toMatch(/^Blocked: PR #9 merges into feat\/first-in-stack, not main\./);
});
