import { execFileSync } from 'node:child_process';
import { z } from 'zod';
import { BASELINE, isDoor } from './doors.ts';
import { latestRuns } from './check-runs.ts';

const REPO = 'CasHil/cashil.dev';

const GREEN = new Set(['success', 'skipped', 'neutral']);
const SECTIONS = ['Summary', 'Evidence', 'Merge Danger'];
const TOOL_LINES = /Generated with|claude\.ai\/code|Co-Authored-By/i;

const pullRequest = z.object({
  state: z.string(),
  body: z.string().nullable(),
  base: z.object({ sha: z.string(), ref: z.string() }),
  head: z.object({ sha: z.string() }),
});
type PullRequest = z.infer<typeof pullRequest>;
const changedFile = z.object({ filename: z.string() });
const checkRun = z.object({ id: z.number(), name: z.string(), status: z.string(), conclusion: z.string().nullable() });
const combinedStatus = z.object({ statuses: z.array(z.object({ context: z.string(), state: z.string() })).optional() });
const fileContents = z.object({ content: z.string() });
const counts = z.record(z.string(), z.number());
type Counts = z.infer<typeof counts>;

export function descriptionProblem(body: string | null): string | null {
  const text = (body ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const missing = SECTIONS.filter((s) => !new RegExp(`^##\\s*${s}\\b`, 'mi').test(text));
  if (missing.length) return `its description has no ${missing.map((m) => `## ${m}`).join(', ')}`;
  if (TOOL_LINES.test(text)) return "its description talks about the tool (a 'Generated with' or session line); keep it about the change";
  return null;
}

const gh = (path: string): unknown => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));

function pages<T>(path: string, page: (data: unknown) => T[]): T[] {
  const items: T[] = [];
  for (let at = 1; ; at++) {
    const batch = page(gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${at}`));
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

function baselineAt(repo: string, ref: string): Counts {
  try {
    const file = fileContents.parse(gh(`repos/${repo}/contents/${BASELINE}?ref=${ref}`));
    return counts.parse(JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')));
  } catch {
    return {};
  }
}

export function raisedKeys(before: Counts, after: Counts): string[] {
  return Object.keys(after).filter((key) => (after[key] ?? 0) > (before[key] ?? 0));
}

function raisedFindings(repo: string, pr: PullRequest): string[] {
  return raisedKeys(baselineAt(repo, pr.base.sha), baselineAt(repo, pr.head.sha));
}

function notGreen(repo: string, sha: string): string[] | null {
  const runs = latestRuns(pages(`repos/${repo}/commits/${sha}/check-runs`, (data) => z.object({ check_runs: z.array(checkRun) }).parse(data).check_runs));
  const statuses = combinedStatus.parse(gh(`repos/${repo}/commits/${sha}/status`)).statuses ?? [];
  if (!runs.length && !statuses.length) return null;
  return [
    ...runs.filter((r) => r.status !== 'completed' || !GREEN.has(r.conclusion ?? ''))
      .map((r) => `${r.name} (${r.conclusion ?? r.status})`),
    ...statuses.filter((s) => s.state !== 'success').map((s) => `${s.context} (${s.state})`),
  ];
}

export function verdict(repo: string, number: string): string | null {
  const pr = pullRequest.parse(gh(`repos/${repo}/pulls/${number}`));
  if (pr.state !== 'open') return null;
  if (pr.base.ref !== 'main') {
    return `PR #${number} merges into ${pr.base.ref}, not main. Merge the PR under it first, ` +
      "wait until GitHub shows main as this one's base, then merge.";
  }
  const files = pages(`repos/${repo}/pulls/${number}/files`, (data) => z.array(changedFile).parse(data)).map((f) => f.filename);
  const doors = files.filter((f) => f !== BASELINE && isDoor(f));
  if (doors.length) {
    return `PR #${number} changes a one-way door (${doors.slice(0, 5).join(', ')}). ` +
      'Changes to the checks themselves stay with Casper: ask him to merge it on GitHub.';
  }
  const raised = files.includes(BASELINE) ? raisedFindings(repo, pr) : [];
  if (raised.length) {
    return `PR #${number} raises ${BASELINE} (${raised.slice(0, 3).join(', ')}). ` +
      'The baseline may only go down: fix the new findings instead.';
  }
  const problem = descriptionProblem(pr.body);
  if (problem) {
    return `PR #${number}: ${problem}. Rewrite it with the template (.github/pull_request_template.md), then merge.`;
  }
  const failing = notGreen(repo, pr.head.sha);
  if (!failing) return `PR #${number} has no checks on its last commit yet. Wait for CI, then merge.`;
  if (failing.length) {
    return `PR #${number} isn't green: ${failing.join(', ')}. Fix what failed, or wait for what's running.`;
  }
  return null;
}

const VALUE_FLAGS = ['-b', '--body', '-t', '--subject', '-F', '--body-file'];

const prNumber = (word: string): string => (word.split('/').pop() ?? '').replace(/^#/, '');

function mergeTarget(args: string[]): [string, string] {
  let repo = REPO;
  let number = '';
  for (let i = 0; i < args.length; i++) {
    const w = args[i] ?? '';
    if (w === '-R' || w === '--repo') repo = args[++i] ?? repo;
    else if (w.startsWith('--repo=')) repo = w.slice(7);
    else if (VALUE_FLAGS.includes(w)) i++;
    else if (!w.startsWith('-')) number ||= prNumber(w);
  }
  return [repo, number];
}

export function findMerges(command: string): [string, string][] {
  const merges = [...command.matchAll(/repos\/([^/\s]+\/[^/\s]+)\/pulls\/(\d+)\/(?:merge|ccr\/auto_merge)\b/g)]
    .map((m): [string, string] => [m[1] ?? '', m[2] ?? '']);
  for (const part of command.split(/&&|\|\||;|\||\n/)) {
    const words = part.trim().split(/\s+/);
    if (words[0] === 'gh' && words[1] === 'pr' && words[2] === 'merge') merges.push(mergeTarget(words.slice(3)));
  }
  return merges;
}

export function check(command: string): string | null {
  for (const [repo, number] of findMerges(command)) {
    if (repo.toLowerCase() !== REPO.toLowerCase()) continue;
    if (!/^\d+$/.test(number)) return 'Name the PR number when merging (gh pr merge <n>), so the merge gate can check it.';
    try {
      const reason = verdict(repo, number);
      if (reason) return reason;
    } catch (error) {
      return `Couldn't read PR #${number} from GitHub (${String(error instanceof Error ? error.message : error).split('\n')[0]}), so its checks are unknown.`;
    }
  }
  return null;
}

const hookInput = z.object({ tool_input: z.object({ command: z.string().optional() }).optional() });

function commandOf(input: string): string | null {
  try {
    return hookInput.parse(JSON.parse(input)).tool_input?.command ?? '';
  } catch {
    return null;
  }
}

if (process.argv[2] === '--pr') {
  const reason = verdict(REPO, process.argv[3] ?? '');
  console.log(reason ? `Blocked: ${reason}` : 'OK to merge.');
  process.exit(reason ? 1 : 0);
} else {
  let input = '';
  process.stdin.on('data', (c: Buffer) => (input += c.toString()));
  process.stdin.on('end', () => {
    const command = commandOf(input);
    if (command === null) process.exit(0);
    if (!command.includes('merge')) process.exit(0);
    const reason = check(command);
    if (reason) {
      console.error(`Blocked by the merge gate: ${reason}`);
      process.exit(2);
    }
    process.exit(0);
  });
}
