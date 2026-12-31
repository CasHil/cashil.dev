import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const WORKFLOWS = join(import.meta.dirname, '../../workflows');
const PIN = /doubletake(?:\/action@|\n\s+ref: )([0-9a-f]{40})/gi;

export const TAKEN_AT = join(import.meta.dirname, 'doubletake-commit.txt');

export function pins(): string[] {
  const workflows = readdirSync(WORKFLOWS).map((file) => readFileSync(join(WORKFLOWS, file), 'utf8'));
  return [...new Set(workflows.flatMap((text) => [...text.matchAll(PIN)].map(([, commit = '']) => commit)))];
}

export function newestCommit(): string {
  const [commit = ''] = execFileSync('git', ['ls-remote', 'https://github.com/CasHil/doubletake', 'refs/heads/main'], { encoding: 'utf8' }).split('\t');
  return commit;
}

export function takenAt(film: string, online: string[]): string {
  return `film ${film}\nonline ${online.join(' ')}\n`;
}
