import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { BASELINE, isDoor, MANIFEST, onlyVersionsMoved, weakenedTests } from './doors.ts';
import { latestRuns } from './check-runs.ts';

const REPO = 'CasHil/cashil.dev';
const GATED = new Set(['cashil/home', 'cashil/cashil.dev']);
const MAIN_CHECK = 'check';
const ACTIONS = 'github-actions';
const MOST_FILES = 3000;

const GREEN = new Set(['success', 'skipped', 'neutral']);
const SECTIONS = ['Summary', 'Evidence', 'Merge Danger'];
const TOOL_LINES = /Generated with|claude\.ai\/code|Co-Authored-By/i;

const pullRequest = z.object({
  state: z.string(),
  body: z.string().nullable(),
  base: z.object({ sha: z.string(), ref: z.string() }),
  head: z.object({ sha: z.string() }),
  changed_files: z.number(),
});
type PullRequest = z.infer<typeof pullRequest>;
const changedFile = z.object({ filename: z.string(), status: z.string().optional(), previous_filename: z.string().optional(), additions: z.number().optional(), deletions: z.number().optional() });
const checkRun = z.object({ id: z.number(), name: z.string(), status: z.string(), conclusion: z.string().nullable(), app: z.object({ slug: z.string() }).nullish() });
type CheckRun = z.infer<typeof checkRun>;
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

function fileAt(repo: string, path: string, ref: string): unknown {
  try {
    return JSON.parse(Buffer.from(fileContents.parse(gh(`repos/${repo}/contents/${path}?ref=${ref}`)).content, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

const baselineAt = (repo: string, ref: string): Counts => counts.safeParse(fileAt(repo, BASELINE, ref)).data ?? {};

export function raisedKeys(before: Counts, after: Counts): string[] {
  return Object.keys(after).filter((key) => (after[key] ?? 0) > (before[key] ?? 0));
}

function raisedFindings(repo: string, pr: PullRequest): string[] {
  return raisedKeys(baselineAt(repo, pr.base.sha), baselineAt(repo, pr.head.sha));
}

export function mainCheckProblem(latest: CheckRun[]): string | null {
  const run = latest.find((r) => r.name === MAIN_CHECK && r.app?.slug === ACTIONS);
  if (!run || run.conclusion === 'skipped') return `${MAIN_CHECK} (never ran)`;
  return run.conclusion === 'success' ? null : `${MAIN_CHECK} (${run.conclusion ?? run.status})`;
}

function notGreen(repo: string, sha: string): string[] | null {
  const runs = latestRuns(pages(`repos/${repo}/commits/${sha}/check-runs`, (data) => z.object({ check_runs: z.array(checkRun) }).parse(data).check_runs));
  const statuses = combinedStatus.parse(gh(`repos/${repo}/commits/${sha}/status`)).statuses ?? [];
  if (!runs.length && !statuses.length) return null;
  const mainCheck = mainCheckProblem(runs);
  return [...new Set([
    ...runs.filter((r) => r.status !== 'completed' || !GREEN.has(r.conclusion ?? ''))
      .map((r) => `${r.name} (${r.conclusion ?? r.status})`),
    ...statuses.filter((s) => s.state !== 'success').map((s) => `${s.context} (${s.state})`),
    ...(mainCheck ? [mainCheck] : []),
  ])];
}

function doorsIn(repo: string, pr: PullRequest, names: string[]): string[] {
  const doors = names.filter((name) => name !== BASELINE && isDoor(name));
  if (!doors.includes(MANIFEST)) return doors;
  const bumped = onlyVersionsMoved(fileAt(repo, MANIFEST, pr.base.sha), fileAt(repo, MANIFEST, pr.head.sha));
  return bumped ? doors.filter((name) => name !== MANIFEST) : doors;
}

function filesProblem(repo: string, number: string, pr: PullRequest): string | null {
  const files = pages(`repos/${repo}/pulls/${number}/files`, (data) => z.array(changedFile).parse(data));
  if (files.length >= MOST_FILES || files.length !== pr.changed_files) return `GitHub lists ${files.length} of its ${pr.changed_files} files, so the rest can't be checked. Split it.`;
  const names = files.flatMap((f) => [f.filename, ...(f.previous_filename ? [f.previous_filename] : [])]);
  const doors = doorsIn(repo, pr, names);
  if (doors.length) return `it changes a one-way door (${doors.slice(0, 5).join(', ')}). Changes to the checks themselves stay with Casper: ask him to merge it on GitHub.`;
  const weakened = weakenedTests(files);
  if (weakened.length) return `it removes tests (${weakened.slice(0, 3).join(', ')}). Ask Casper to merge it on GitHub.`;
  const raised = names.includes(BASELINE) ? raisedFindings(repo, pr) : [];
  return raised.length ? `it raises ${BASELINE} (${raised.slice(0, 3).join(', ')}). The baseline may only go down: fix the new findings instead.` : null;
}

function placeProblem(pr: PullRequest, seen: string | undefined): string | null {
  if (pr.base.ref !== 'main') return `it merges into ${pr.base.ref}, not main. Merge the PR under it first, wait until GitHub shows main as this one's base, then merge.`;
  return seen && seen !== pr.head.sha ? `it is at ${pr.head.sha}, not at the commit the command names.` : null;
}

export function verdict(repo: string, number: string, seen?: string): string | null {
  const pr = pullRequest.parse(gh(`repos/${repo}/pulls/${number}`));
  if (pr.state !== 'open') return null;
  const refused = placeProblem(pr, seen) ?? filesProblem(repo, number, pr);
  if (refused) return `PR #${number}: ${refused}`;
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

const CLIENT = String.raw`\b(?:gh|curl|wget|https?|xh)\b[\s\S]*?`;
const PR_OPTIONS = String.raw`\s+(?:-\S+\s+(?:\S+/\S+\s+)?)*`;
const COULD_MERGE = [
  String.raw`\bgh${PR_OPTIONS}pr${PR_OPTIONS}(?:merge\b|[$\{])`,
  ...[String.raw`/pulls/\S+/(?:merge|ccr/auto_merge)\b`, String.raw`/merges\b`, String.raw`/merge-upstream\b`].map((path) => CLIENT + path),
  String.raw`${CLIENT}\b(?:mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest|mergeBranch|createCommitOnBranch|updateRefs?)\b`,
].map((pattern) => new RegExp(pattern, 'i'));
const WRITES = /\s-\w*X\s*=?(?:PUT|PATCH|POST|DELETE)\b|(?:--method|--request)[ =](?:PUT|PATCH|POST|DELETE)\b|\s-[fFdT]|\s--(?:field|raw-field|input|data\S*|json|upload-file)\b/i;
const MAIN_REF = /\/git\/refs\/heads\/main\b/i;
const CONTENTS = /\brepos\/\S+\/contents\//i;
const OWN_BRANCH = /\s(?:-f|-F|--field|--raw-field)[ =]?branch=(?!main\b|refs\/heads\/main\b)[\w./-]+/;
const COMPOUND = /[;&|<>`$(){}\n\\*?[\]~]/;
const READERS = /^(?:grep|rg|echo|cat|git (?:commit|log|grep|show)|gh pr (?:create|edit|comment|list)) /;
const MERGE_PATH = /^\/?repos\/([^/\s]+\/[^/\s]+)\/pulls\/(\d+)\/merge$/;

export const oneForm = (number = '<n>', sha = '<full head sha>'): string => `gh pr merge ${number} -R ${REPO} --merge --match-head-commit ${sha}`;

function decoded(command: string): string {
  try {
    return decodeURIComponent(command);
  } catch {
    return command;
  }
}

const quotedAsOneWord = (command: string): string => command.replace(/(['"]).*?\1/g, (quoted) => quoted.replace(/\s/g, '_'));

export function couldMerge(command: string): boolean {
  const text = decoded(command.replaceAll('\\\n', ' ')).replace(/["'\\]/g, '');
  if (COULD_MERGE.some((pattern) => pattern.test(text))) return true;
  if (!new RegExp(CLIENT).test(text) || !WRITES.test(text)) return false;
  return MAIN_REF.test(text) || (CONTENTS.test(text) && !OWN_BRANCH.test(quotedAsOneWord(command)));
}

interface Named {
  repo: string | undefined;
  number: string | undefined;
  sha: string | undefined;
}

function readWords(words: string[], values: Record<string, string>, flags: Set<string>): { plain: string[]; options: [string, string][] } | null {
  const plain: string[] = [];
  const options: [string, string][] = [];
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i] ?? '';
    const [, name = word, joined] = /^(--[\w-]+)=(.*)$/.exec(word) ?? [];
    const option = values[name];
    if (option) options.push([option, joined ?? words[(i += 1)] ?? '']);
    else if (!word.startsWith('-')) plain.push(word);
    else if (!flags.has(word)) return null;
  }
  return { plain, options };
}

const only = (values: string[]): string | undefined => (values.length === 1 ? values[0] : undefined);

const MERGE_FLAGS = new Set(['--squash', '-s', '--merge', '-m', '--rebase', '-r', '-d', '--delete-branch']);

function namedByCli(words: string[]): Named | null {
  const read = readWords(words, { '-R': 'repo', '--repo': 'repo', '--match-head-commit': 'sha' }, MERGE_FLAGS);
  const valueOf = (wanted: string): string | undefined => only((read?.options ?? []).filter(([name]) => name === wanted).map(([, value]) => value));
  return read && { repo: valueOf('repo'), number: only(read.plain)?.replace(/^#/, ''), sha: valueOf('sha') };
}

function namedByApi(words: string[]): Named | null {
  const read = readWords(words, { '-X': 'method', '--method': 'method', '-f': 'field', '--raw-field': 'field' }, new Set());
  const [, repo, number] = MERGE_PATH.exec(only(read?.plain ?? []) ?? '') ?? [];
  const valuesOf = (wanted: string): string[] => (read?.options ?? []).filter(([name]) => name === wanted).map(([, value]) => value);
  if (only(valuesOf('method')) !== 'PUT') return null;
  return { repo, number, sha: only(valuesOf('field').filter((field) => field.startsWith('sha=')))?.slice('sha='.length) };
}

function namedBy(words: string[]): Named | null {
  if (words.slice(0, 3).join(' ') === 'gh pr merge') return namedByCli(words.slice(3));
  return words.slice(0, 2).join(' ') === 'gh api' ? namedByApi(words.slice(2)) : null;
}

const complete = z.object({ repo: z.string(), number: z.string().regex(/^\d+$/), sha: z.string().regex(/^[0-9a-f]{40}$/) });

export function namedMerge(command: string): z.infer<typeof complete> | null {
  const plain = command.trim();
  if (COMPOUND.test(plain) || /["']/.test(plain)) return null;
  return complete.safeParse(namedBy(plain.split(/\s+/))).data ?? null;
}

export function check(command: string): string | null {
  if (!couldMerge(command) || (READERS.test(command) && !COMPOUND.test(command.trim()))) return null;
  const merge = namedMerge(command);
  if (!merge) {
    return 'this could put a commit on main. A merge runs alone, as one plain command that names the repo, the PR and the commit you checked: ' +
      `${oneForm()}. If the command only mentions a merge, put the text in a file first.`;
  }
  const repo = merge.repo.toLowerCase();
  if (repo !== REPO.toLowerCase()) return GATED.has(repo) ? `merge PRs of ${merge.repo} in a session in that repo, where its own gate runs.` : null;
  try {
    return verdict(merge.repo, merge.number, merge.sha);
  } catch (error) {
    return `Couldn't read PR #${merge.number} from GitHub (${String(error instanceof Error ? error.message : error).split('\n')[0]}), so its checks are unknown.`;
  }
}

export function checkTool(name: string, branch: string | null | undefined): string | null {
  const action = name.split('__').at(-1) ?? '';
  if (/merge.*pull_request|pull_request.*merge/.test(action)) return `merge with the one command the gate can check: ${oneForm()}`;
  const writes = ['create_or_update_file', 'push_files', 'delete_file'].includes(action);
  return writes && (branch || 'main').replace(/^(?:refs\/)?heads\//, '') === 'main' ? 'this writes to main. Changes reach main only through a pull request.' : null;
}

const hookInput = z.object({ tool_name: z.string().default('Bash'), tool_input: z.object({ command: z.string().optional(), branch: z.string().nullish() }).default({}) });

function refusalFor(input: string): string | null {
  const { tool_name: tool, tool_input: given } = hookInput.parse(JSON.parse(input));
  return tool === 'Bash' ? check(given.command ?? '') : checkTool(tool, given.branch);
}

function refusalOrUnreadable(input: string): string | null {
  try {
    return refusalFor(input);
  } catch {
    return "the gate couldn't read this tool call, so it can't tell whether it merges.";
  }
}

function runByHand(number: string): void {
  const reason = verdict(REPO, number);
  console.log(reason ? `Blocked: ${reason}` : `OK to merge: ${oneForm(number, pullRequest.parse(gh(`repos/${REPO}/pulls/${number}`)).head.sha)}`);
  process.exitCode = reason ? 1 : 0;
}

function runAsHook(): void {
  const reason = refusalOrUnreadable(readFileSync(0, 'utf8'));
  if (!reason) return;
  console.error(`Blocked by the merge gate: ${reason}`);
  process.exitCode = 2;
}

if (import.meta.main) {
  if (process.argv[2] === '--pr') runByHand(process.argv[3] ?? '');
  else runAsHook();
}
