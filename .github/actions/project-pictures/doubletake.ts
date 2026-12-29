import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WORKFLOWS = join(import.meta.dirname, '../../workflows');
const PIN = /doubletake(?:\/action@|\n\s+ref: )([0-9a-f]{40})/gi;
const PORT = '4173';

export const TAKEN_AT = join(import.meta.dirname, 'doubletake-commit.txt');

export function pins(): string[] {
  const workflows = readdirSync(WORKFLOWS).map((file) => readFileSync(join(WORKFLOWS, file), 'utf8'));
  return [...new Set(workflows.flatMap((text) => [...text.matchAll(PIN)].map(([, commit = '']) => commit)))];
}

export async function withDemo(commit: string, take: (url: string) => Promise<void>): Promise<void> {
  const cwd = mkdtempSync(join(tmpdir(), 'doubletake-'));
  const run = (command: string, args: string[]): Buffer => execFileSync(command, args, { cwd, stdio: 'inherit' });
  try {
    run('git', ['init', '--quiet']);
    run('git', ['fetch', '--quiet', '--depth', '1', 'https://github.com/CasHil/doubletake.git', commit]);
    run('git', ['checkout', '--quiet', 'FETCH_HEAD']);
    run('pnpm', ['install', '--frozen-lockfile', '--silent']);
    const demo = spawn('node', ['review/demo/main.ts'], { cwd, env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });
    const stopped = once(demo, 'exit');
    try {
      await Promise.race([once(demo.stdout, 'data'), stopped.then(() => { throw new Error('The demo of Doubletake stopped before it was ready.'); })]);
      await take(`http://localhost:${PORT}`);
    } finally {
      demo.kill();
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
