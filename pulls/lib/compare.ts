import type { Proof } from './doubletake.ts';
import { REPOS } from './repos.ts';

export interface ChangedFile {
  filename: string;
  previous_filename?: string | undefined;
  changes?: number | undefined;
  patch?: string | undefined;
}

const PROSE = /\.(md|markdown|rst|adoc)$/i;
const MOST_LINES = 1000;

const changedLines = (patch: string): number => patch.split('\n').filter((line) => /^[+-]/.test(line)).length;

function readable({ filename, previous_filename: before = filename, changes = 0, patch = '' }: ChangedFile): boolean {
  const showsLines = patch !== '' || before !== filename;
  return showsLines && [filename, before].every((name) => PROSE.test(name)) && changedLines(patch) === changes;
}

const namesIn = (changed: ChangedFile[]): string[] => changed.flatMap(({ filename, previous_filename: before = filename }) => [filename, before]);

function textToRead(changed: ChangedFile[], total: number, text: RegExp[]): boolean {
  return changed.length >= total
    && changed.every(readable)
    && changed.reduce((sum, { changes = 0 }) => sum + changes, 0) <= MOST_LINES
    && namesIn(changed).some((name) => text.some((pattern) => pattern.test(name)));
}

export interface Shown {
  repo: string;
  changed: ChangedFile[] | null;
  total: number | undefined;
  proof: Proof | null;
}

export function hasSomethingToCompare({ repo, changed, total, proof }: Shown): boolean | null {
  if (!changed) return null;
  const rules = REPOS[repo];
  if (rules?.filmed(namesIn(changed))) return proof && proof.showsNew;
  return textToRead(changed, total ?? 0, rules?.text ?? []);
}
