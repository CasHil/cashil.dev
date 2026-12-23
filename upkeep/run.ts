import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { changesIn, hiddenPairs, hotspots, isOwnCode } from './lib/history.ts';
import { issueBody, TITLE, type Found } from './lib/issue.ts';
import { isSkipped, REPOS, type Repo } from './lib/repos.ts';

const DAYS = 30;
const AGENT = 'CasHil-agent';
const MAX_OUTPUT = 256 * 1024 * 1024;
const dryRun = process.argv.includes('--dry-run');
const issues = z.array(z.object({ number: z.number(), title: z.string() }));

const run = (command: string, args: string[]): string => execFileSync(command, args, { encoding: 'utf8', maxBuffer: MAX_OUTPUT });

function measure(repo: Repo): Found {
  const folder = mkdtempSync(join(tmpdir(), 'upkeep-'));
  run('git', ['clone', '--quiet', '--single-branch', `https://github.com/${repo.name}.git`, folder]);
  const log = run('git', ['-C', folder, 'log', '--first-parent', '-m', `--since=${DAYS} days ago`, '--format=%x00%h', '--name-only']);
  const changes = changesIn(log);
  const files = [...new Set(changes.flat())].filter((file) => isOwnCode(file) && !isSkipped(repo, file) && existsSync(join(folder, file)));
  const sources = new Map(files.map((file) => [file, readFileSync(join(folder, file), 'utf8')]));
  return { spots: hotspots(changes, sources), pairs: hiddenPairs(changes, sources) };
}

function saveIssue({ name }: Repo, body: string | null): void {
  const path = `repos/${name}/issues`;
  const open = issues.parse(JSON.parse(run('gh', ['api', `${path}?state=open&creator=${AGENT}&per_page=100`])));
  const number = open.find(({ title }) => title === TITLE)?.number;
  if (number !== undefined) run('gh', ['api', '-X', 'PATCH', `${path}/${number}`, ...(body === null ? ['-f', 'state=closed'] : ['-f', `body=${body}`])]);
  else if (body !== null) run('gh', ['api', path, '-f', `title=${TITLE}`, '-f', `body=${body}`]);
}

function handle(repo: Repo): void {
  const found = measure(repo);
  const body = issueBody(found);
  console.log(`${repo.name}: ${found.spots.length} hotspots, ${found.pairs.length} hidden pairs`);
  if (!dryRun) saveIssue(repo, body);
  else if (!repo.private) console.log(body ?? '');
}

for (const repo of REPOS) {
  try {
    handle(repo);
  } catch {
    console.log(`${repo.name}: failed, check the job's token access to the repo`);
    process.exitCode = 1;
  }
}
