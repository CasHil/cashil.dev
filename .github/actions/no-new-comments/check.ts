import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { commentsIn, isCode, mayStay } from './comments.ts';

const ALLOW_FILE = '.allow-comments';

const GUIDANCE = `
No new code comments. WHY: they go stale, nobody reads them, and they excuse a shortcut.
FIX: delete it. If the code surprises without it, change the code: a better name, an
extracted function, a type or a test. A comment may stay only if it is:
- about something outside this code (a vendor, platform or protocol) or a limit the code
  can't express, with a link (https://...) to the docs, issue or RFC that shows it
- a licence header, or an instruction to a tool (silencing a lint or type error needs a link)
- a doc comment on a public API: /// on a pub item in Rust. Elsewhere, list the file in
  ${ALLOW_FILE} at the repo root, with a "# reason" line above it`;

export interface Change {
  path: string;
  before: string;
  after: string;
}

export interface Finding {
  path: string;
  line: number;
  text: string;
}

class Pool {
  private readonly counts = new Map<string, number>();

  add(line: string): void {
    this.counts.set(line, (this.counts.get(line) ?? 0) + 1);
  }

  take(line: string): boolean {
    const left = this.counts.get(line) ?? 0;
    if (left > 0) this.counts.set(line, left - 1);
    return left > 0;
  }

  drainInto(other: Pool): void {
    for (const [line, left] of this.counts) for (let i = 0; i < left; i += 1) other.add(line);
  }
}

function addedIn({ path, before, after }: Change, removed: Pool): Finding[] {
  const old = new Pool();
  for (const line of commentsIn(path, before).flatMap(({ lines }) => lines)) old.add(line);
  const added = commentsIn(path, after).flatMap((comment) => {
    const lines = comment.lines.filter((line) => !old.take(line));
    return mayStay(path, comment) ? [] : lines.map((text) => ({ path, line: comment.line, text }));
  });
  old.drainInto(removed);
  return added;
}

export function newComments(changes: Change[]): Finding[] {
  const removed = new Pool();
  const added = changes.flatMap((change) => addedIn(change, removed)).filter(({ text }) => !removed.take(text));
  return added.filter(({ path, line }, i) => added[i - 1]?.path !== path || added[i - 1]?.line !== line);
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 28 });
}

function allowedGlobs(): string[] {
  if (!existsSync(ALLOW_FILE)) return [];
  return readFileSync(ALLOW_FILE, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function changesSince(base: string): Change[] {
  const globs = allowedGlobs();
  const show = (ref: string, path: string): string => (path ? git('show', `${ref}:${path}`) : '');
  return git('-c', 'core.quotePath=false', 'diff', '--name-status', '-M', '--diff-filter=AMRD', base, 'HEAD')
    .split('\n')
    .map((row) => row.split('\t'))
    .map(([status = '', from = '', to = from]) => ({ from: status === 'A' ? '' : from, to: status === 'D' ? '' : to }))
    .filter(({ from, to }) => isCode(to || from) && !globs.some((glob) => matchesGlob(to || from, glob)))
    .map(({ from, to }) => ({ path: to || from, before: show(base, isCode(from) ? from : ''), after: show('HEAD', to) }));
}

function main(target: string): void {
  const findings = newComments(changesSince(git('merge-base', target, 'HEAD').trim()));
  if (!findings.length) return console.log('No new code comments.');
  for (const { path, line, text } of findings) console.error(`${path}:${line}  ${text}`);
  console.error(GUIDANCE);
  process.exitCode = 1;
}

function mainOrFirstParent(): string {
  return spawnSync('git', ['rev-parse', '-q', '--verify', 'origin/main']).status === 0 ? 'origin/main' : 'HEAD^1';
}

if (import.meta.main) main(process.argv[2] ?? mainOrFirstParent());
