import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(import.meta.dirname, '../../../scripts/check_attribution.py');

function runWithoutKey(args: string[], { cwd, body }: { cwd?: string; body?: string } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'attr-'));
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env['GH_TOKEN'];
  delete env['GITHUB_EVENT_PATH'];
  if (body !== undefined) {
    env['GITHUB_EVENT_PATH'] = join(dir, 'event.json');
    writeFileSync(env['GITHUB_EVENT_PATH'], JSON.stringify({ pull_request: { body, url: 'http://invalid.test/pr' } }));
  }
  const r = spawnSync('python3', ['-I', script, ...args], { cwd: cwd ?? dir, env, encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
}

const env = { ...process.env, GIT_COMMITTER_NAME: 'Casper', GIT_COMMITTER_EMAIL: 'c@example.com' };
function git(dir: string, ...a: string[]) {
  const r = spawnSync('git', ['-c', 'commit.gpgsign=false', ...a], { cwd: dir, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

function repo(commits: { message: string; author?: string }[]) {
  const dir = mkdtempSync(join(tmpdir(), 'attr-repo-'));
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'base', '--author=Casper <c@example.com>');
  git(dir, 'tag', 'base');
  for (const { message, author = 'Casper <c@example.com>' } of commits) {
    git(dir, 'commit', '-q', '--allow-empty', '-m', message, `--author=${author}`);
  }
  return dir;
}

void test('a body without tool traces passes', () => {
  const r = runWithoutKey(['--body-only'], { body: 'Summary\n\nFixed a link.' });
  assert.equal(r.status, 0);
  assert.match(r.out, /No tool attribution/);
});

void test('a body with a Co-Authored-By Claude trailer, the footer or a session link fails', () => {
  for (const line of [
    'Co-Authored-By: Claude <noreply@anthropic.com>',
    'Claude-Session: abc',
    'Generated with [Claude Code](https://claude.com/claude-code)',
    'https://claude.ai/code/session_123',
  ]) {
    const r = runWithoutKey(['--body-only'], { body: `Fix\n\n${line}` });
    assert.equal(r.status, 1, line);
    assert.match(r.out, /PR description: /);
  }
});

void test('the hidden attribution comment is allowed, and talking about the patterns mid-line is too', () => {
  const body = 'Fix\n<!-- claude-projects-attribution: https://claude.ai/code/session_1 -->\nThis check rejects Co-Authored-By: Claude lines.';
  assert.equal(runWithoutKey(['--body-only'], { body }).status, 0);
});

void test('commits: a clean range passes', () => {
  assert.equal(runWithoutKey(['base', 'HEAD'], { cwd: repo([{ message: 'Fix a link' }]) }).status, 0);
});

void test('commits: a Claude trailer in a message fails and names the commit', () => {
  const dir = repo([{ message: 'Fix a link\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>' }]);
  const r = runWithoutKey(['base', 'HEAD'], { cwd: dir });
  assert.equal(r.status, 1);
  assert.match(r.out, /commit [0-9a-f]{7}: Co-Authored-By/);
});

void test('commits: an Anthropic author fails, an author named Claudia does not', () => {
  const r = runWithoutKey(['base', 'HEAD'], { cwd: repo([{ message: 'Fix', author: 'Claude <noreply@anthropic.com>' }]) });
  assert.equal(r.status, 1);
  assert.match(r.out, /author Claude <noreply@anthropic\.com>/);
  const fine = repo([{ message: 'Fix', author: 'Claudia <claudia@example.com>' }]);
  assert.equal(runWithoutKey(['base', 'HEAD'], { cwd: fine }).status, 0);
});

void test('commits before the base are not checked', () => {
  const dir = repo([{ message: 'Old\n\nCo-Authored-By: Claude <noreply@anthropic.com>' }]);
  git(dir, 'tag', 'mid');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'New', '--author=Casper <c@example.com>');
  assert.equal(runWithoutKey(['mid', 'HEAD'], { cwd: dir }).status, 0);
});
