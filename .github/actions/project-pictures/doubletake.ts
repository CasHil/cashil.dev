import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const WORKFLOWS = join(import.meta.dirname, '../../workflows');
const PIN = /doubletake(?:\/action@|\n\s+ref: )([0-9a-f]{40})/gi;

export const TAKEN_AT = join(import.meta.dirname, 'doubletake-commit.txt');

export function pins(): string[] {
  const workflows = readdirSync(WORKFLOWS).map((file) => readFileSync(join(WORKFLOWS, file), 'utf8'));
  return [...new Set(workflows.flatMap((text) => [...text.matchAll(PIN)].map(([, commit = '']) => commit)))];
}
