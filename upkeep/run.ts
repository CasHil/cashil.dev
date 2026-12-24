import { appendFileSync, existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reasonFor } from './lib/failure.ts';
import { gh, lastWeek, run } from './lib/github.ts';
import { readRecord, scoreDrop, type Entry } from './lib/guards.ts';
import { changesIn, hiddenPairs, hotspots, isOwnCode } from './lib/history.ts';
import { issueBody, type Found } from './lib/issue.ts';
import { isSkipped, REPOS, type Repo } from './lib/repos.ts';
import { saveIssue } from './lib/save.ts';

const DAYS = 30;
const dryRun = process.argv.includes('--dry-run');
const recordFile = process.env['RECORD'];
const now = Date.now();
const week = new Date(now).toISOString().slice(0, 10);
const recordSoFar = (): Entry[] => (recordFile !== undefined && existsSync(recordFile) ? readRecord(readFileSync(recordFile, 'utf8')) : []);

function measure(repo: Repo): Pick<Found, 'spots' | 'pairs'> {
  const folder = mkdtempSync(join(tmpdir(), 'upkeep-'));
  run('git', ['clone', '--quiet', '--single-branch', `https://github.com/${repo.name}.git`, folder]);
  const log = run('git', ['-C', folder, 'log', '--first-parent', '-m', `--since=${DAYS} days ago`, '--format=%x00%h', '--name-only']);
  const changes = changesIn(log);
  const files = [...new Set(changes.flat())].filter((file) => isOwnCode(file) && !isSkipped(repo, file) && existsSync(join(folder, file)));
  const sources = new Map(files.map((file) => [file, readFileSync(join(folder, file), 'utf8')]));
  return { spots: hotspots(changes, sources), pairs: hiddenPairs(changes, sources) };
}

function save(repo: Repo, body: string | null, entry: Entry): void {
  if (recordFile !== undefined) appendFileSync(recordFile, `${JSON.stringify(entry)}\n`);
  saveIssue(gh, repo.name, body);
}

function update(repo: Repo): void {
  const { spots, pairs } = measure(repo);
  const guards = lastWeek(repo.name, now);
  const body = issueBody({ spots, pairs, drop: scoreDrop(recordSoFar(), repo.name, guards.mutationScore) });
  console.log(`${repo.name}: ${spots.length} hotspots, ${pairs.length} hidden pairs, ${Object.keys(guards.caught).length} checks that stopped something`);
  const entry = { week, repo: repo.name, hotspots: spots.length, hiddenPairs: pairs.length, ...guards };
  if (!dryRun) save(repo, body, entry);
  else if (!repo.private) console.log(body ?? '', JSON.stringify(entry, null, 1));
}

for (const repo of REPOS) {
  try {
    update(repo);
  } catch (error) {
    if (dryRun) throw error;
    console.error(`${repo.name}: failed (${reasonFor(error)}). The public log leaves out the rest: a dry run on your own machine shows it.`);
    process.exitCode = 1;
  }
}
