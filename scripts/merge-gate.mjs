import { execFileSync } from 'child_process';

const REPO = 'CasHil/cashil.dev';

const ONE_WAY_DOORS = [
  /^\.github\//,
  /^\.claude\/settings\.json$/,
  /^\.vale\.ini$/,
  /^styles\//,
  /^scripts\/(lint-copy|lint-prose|merge-gate|proof-page|screenshot)\./,
  /^proof\//,
  /^src\/(design-language|unslop-design-rules)\.test\.tsx$/,
  /^\.(oxlintrc\.json|jscpd\.json|dependency-cruiser\.ts)$/,
  /^lint\/guardrails\.ts$/,
  /^scripts\/(lint-ratchet|findings|mutate-changed|crap|knip)\./,
  /^knip\.json$/,
  /^budgets\.json$/,
  /^scripts\/(page-check|dependency-check|pr-size)\./,
  /^stryker\.config\.json$/,
  /^REVIEW\.md$/,
  /^(.+\/)?tsconfig(\.strict|\.node)?\.json$/,
];
const BASELINE = 'lint/baseline.json';
const GREEN = new Set(['success', 'skipped', 'neutral']);
const SECTIONS = ['Summary', 'Evidence', 'Merge Danger'];
const TOOL_LINES = /Generated with|claude\.ai\/code|Co-Authored-By/i;

export function descriptionProblem(body) {
  const text = (body ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const missing = SECTIONS.filter((s) => !new RegExp(`^##\\s*${s}\\b`, 'mi').test(text));
  if (missing.length) return `its description has no ${missing.map((m) => `## ${m}`).join(', ')}`;
  if (TOOL_LINES.test(text)) return "its description talks about the tool (a 'Generated with' or session line); keep it about the change";
  return null;
}

const gh = (path) => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));

function pages(path, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const data = gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    const batch = key ? data[key] : data;
    items.push(...batch);
    if (batch.length < 100) return items;
  }
}

function baselineAt(repo, ref) {
  try {
    const file = gh(`repos/${repo}/contents/${BASELINE}?ref=${ref}`);
    return JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
  } catch {
    return {};
  }
}

export function raisedKeys(before, after) {
  return Object.keys(after).filter((key) => after[key] > (before[key] ?? 0));
}

function raisedFindings(repo, pr) {
  return raisedKeys(baselineAt(repo, pr.base.sha), baselineAt(repo, pr.head.sha));
}

export function verdict(repo, number) {
  const pr = gh(`repos/${repo}/pulls/${number}`);
  if (pr.state !== 'open') return null;
  const files = pages(`repos/${repo}/pulls/${number}/files`).map((f) => f.filename);
  const doors = files.filter((f) => ONE_WAY_DOORS.some((re) => re.test(f)));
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
  const sha = pr.head.sha;
  const runs = pages(`repos/${repo}/commits/${sha}/check-runs`, 'check_runs');
  const statuses = gh(`repos/${repo}/commits/${sha}/status`).statuses ?? [];
  if (!runs.length && !statuses.length) {
    return `PR #${number} has no checks on its last commit yet. Wait for CI, then merge.`;
  }
  const notGreen = [
    ...runs.filter((r) => r.status !== 'completed' || !GREEN.has(r.conclusion))
      .map((r) => `${r.name} (${r.conclusion ?? r.status})`),
    ...statuses.filter((s) => s.state !== 'success').map((s) => `${s.context} (${s.state})`),
  ];
  if (notGreen.length) {
    return `PR #${number} isn't green: ${notGreen.join(', ')}. Fix what failed, or wait for what's running.`;
  }
  return null;
}

export function findMerges(command) {
  const merges = [...command.matchAll(/repos\/([^/\s]+\/[^/\s]+)\/pulls\/(\d+)\/(?:merge|ccr\/auto_merge)\b/g)]
    .map((m) => [m[1], m[2]]);
  for (const part of command.split(/&&|\|\||;|\||\n/)) {
    const words = part.trim().split(/\s+/);
    if (words[0] !== 'gh' || words[1] !== 'pr' || words[2] !== 'merge') continue;
    let repo = REPO;
    let number = '';
    const rest = words.slice(3);
    for (let i = 0; i < rest.length; i++) {
      const w = rest[i];
      if (w === '-R' || w === '--repo') repo = rest[++i] ?? repo;
      else if (w.startsWith('--repo=')) repo = w.slice(7);
      else if (['-b', '--body', '-t', '--subject', '-F', '--body-file'].includes(w)) i++;
      else if (!w.startsWith('-') && !number) number = w.split('/').pop().replace(/^#/, '');
    }
    merges.push([repo, number]);
  }
  return merges;
}

export function check(command) {
  for (const [repo, number] of findMerges(command)) {
    if (repo.toLowerCase() !== REPO.toLowerCase()) continue;
    if (!/^\d+$/.test(number)) return 'Name the PR number when merging (gh pr merge <n>), so the merge gate can check it.';
    try {
      const reason = verdict(repo, number);
      if (reason) return reason;
    } catch (error) {
      return `Couldn't read PR #${number} from GitHub (${String(error.message).split('\n')[0]}), so its checks are unknown.`;
    }
  }
  return null;
}

if (process.argv[2] === '--doors') {
  const doors = process.argv.slice(3).filter((f) => f === BASELINE || ONE_WAY_DOORS.some((re) => re.test(f)));
  if (doors.length) console.log(doors.join('\n'));
} else if (process.argv[2] === '--pr') {
  const reason = verdict(REPO, process.argv[3]);
  console.log(reason ? `Blocked: ${reason}` : 'OK to merge.');
  process.exit(reason ? 1 : 0);
} else {
  let input = '';
  process.stdin.on('data', (c) => (input += c));
  process.stdin.on('end', () => {
    let command = '';
    try { command = JSON.parse(input).tool_input?.command ?? ''; } catch { process.exit(0); }
    if (!command.includes('merge')) process.exit(0);
    const reason = check(command);
    if (reason) {
      console.error(`Blocked by the merge gate: ${reason}`);
      process.exit(2);
    }
    process.exit(0);
  });
}
