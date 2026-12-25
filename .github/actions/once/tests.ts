import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const KEY = join(import.meta.dirname, 'key.sh');

function repo(): { write: (file: string, text: string) => void; key: (env?: Record<string, string>) => string; git: (...args: string[]) => void } {
  const cwd = mkdtempSync(join(tmpdir(), 'once-'));
  const git = (...args: string[]): void => {
    execFileSync('git', args, { cwd, stdio: 'ignore' });
  };
  const write = (file: string, text: string): void => {
    mkdirSync(join(cwd, file, '..'), { recursive: true });
    writeFileSync(join(cwd, file), text);
    git('add', '--sparse', file);
  };
  git('init');
  write('app/page.ts', 'one');
  write('docs/page.md', 'one');
  git('sparse-checkout', 'set', '--no-cone', '/app/');
  const key = (env = {}): string => execFileSync(KEY, { cwd, encoding: 'utf8', env: { ...process.env, JOB: 'tests', MATRIX: 'null', ...env } });
  return { write, key, git };
}

void test('a file the check does not name leaves the key alone', () => {
  const { write, key, git } = repo();
  const before = key();
  write('docs/page.md', 'two');
  git('sparse-checkout', 'reapply');
  assert.equal(key(), before);
});

void test('a changed, new or renamed file the check names changes the key', () => {
  const { write, key, git } = repo();
  const keys = [key()];
  write('app/page.ts', 'two');
  keys.push(key());
  write('app/new.ts', 'one');
  keys.push(key());
  git('mv', 'app/new.ts', 'app/renamed.ts');
  keys.push(key());
  assert.equal(new Set(keys).size, 4);
});

void test('another job, matrix entry or machine has its own key', () => {
  const { key } = repo();
  const keys = [key(), key({ JOB: 'lint' }), key({ MATRIX: '{"part":2}' }), key({ ImageOS: 'ubuntu99' })];
  assert.equal(new Set(keys).size, 4);
});
