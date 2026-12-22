import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { geminiOutcome } from './gemini.ts';
import { LedgerSchema, budgetForRun, currentCycle, pickRepo, record, spent, type Ledger, type Plan } from './pacer.ts';
import { claudeOutcome, type Outcome } from './result.ts';

interface Agent {
  plan: Plan;
  args: (text: string, budget: number) => string[];
  outcome: (stdout: string, budget: number) => Outcome;
}

const AGENTS: Record<string, Agent> = {
  claude: {
    plan: { monthlyUsd: 100, runsPerDay: 4, maxPerRunUsd: 5, minPerRunUsd: 0.05 },
    args: (text, budget) => ['-p', text, '--model', 'claude-sonnet-5-5', '--max-budget-usd', String(budget), '--output-format', 'json', '--dangerously-skip-permissions'],
    outcome: claudeOutcome,
  },
  gemini: {
    plan: { monthlyUsd: 10, runsPerDay: 1, maxPerRunUsd: 1, minPerRunUsd: 0.1 },
    args: (text) => ['-p', text, '--model', process.env['GEMINI_MODEL'] || 'gemini-3.6-flash', '--output-format', 'json', '--approval-mode', 'yolo', '--skip-trust'],
    outcome: geminiOutcome,
  },
};

const agentName = process.env['AGENT'] ?? 'claude';
function chosenAgent(): Agent {
  const chosen = AGENTS[agentName];
  if (!chosen) throw new Error(`AGENT must be one of ${Object.keys(AGENTS).join(', ')}`);
  return chosen;
}

const agent = chosenAgent();
const PROCEDURE = { repo: 'CasHil/home', path: 'docs/daily-quality.md' };
const DEFAULT_REPOS = 'CasHil/cashil.dev CasHil/home CasHil/blog CasHil/informatica CasHil/olaf-rs';
const ledgerPath = process.env['LEDGER_PATH'] ?? `agents/.ledger/${agentName === 'claude' ? 'ledger' : agentName}.json`;
const repos = (process.env['AGENT_REPOS'] || DEFAULT_REPOS).split(/\s+/).filter(Boolean);
const token = process.env['GH_TOKEN'] ?? '';
const dryRun = process.env['DRY_RUN'] === 'true';
const PullsSchema = z.array(z.object({ head: z.object({ ref: z.string() }) }));
const RepoSchema = z.object({ private: z.boolean() });

async function github(path: string, accept = 'application/vnd.github+json'): Promise<Response> {
  return fetch(`https://api.github.com${path}`, {
    headers: { accept, authorization: `Bearer ${token}`, 'user-agent': 'cashil.dev-agent-runs', 'x-github-api-version': '2022-11-28' },
  });
}

async function hasOpenQualityPr(repo: string): Promise<boolean> {
  const pulls = PullsSchema.safeParse(await (await github(`/repos/${repo}/pulls?state=open&per_page=100`)).json());
  return !pulls.success || pulls.data.some((pull) => pull.head.ref.startsWith('quality/'));
}

async function busyRepos(): Promise<Set<string>> {
  const busy = await Promise.all(repos.map(async (repo) => ((await hasOpenQualityPr(repo)) ? [repo] : [])));
  return new Set(busy.flat());
}

function loadLedger(now: Date): Ledger {
  const saved = fs.existsSync(ledgerPath) ? LedgerSchema.safeParse(JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))) : undefined;
  return currentCycle(saved?.success ? saved.data : undefined, now, process.env['CREDIT_CYCLE_START'] || now.toISOString());
}

function saveLedger(ledger: Ledger): void {
  fs.mkdirSync(dirname(ledgerPath), { recursive: true });
  fs.writeFileSync(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`);
}

async function isPublic(repo: string): Promise<boolean> {
  const found = RepoSchema.safeParse(await (await github(`/repos/${repo}`)).json());
  return found.success && !found.data.private;
}

function clone(repo: string): string {
  const dir = fs.mkdtempSync(join(os.tmpdir(), 'agent-'));
  execFileSync('git', ['clone', '--quiet', '--depth', '50', `https://x-access-token:${token}@github.com/${repo}.git`, dir], { stdio: 'ignore' });
  return dir;
}

function prompt(repo: string, procedure: string, budget: number): string {
  return [
    `Scheduled quality run on the GitHub repository ${repo}, cloned in the current directory with push access. gh is signed in through GH_TOKEN.`,
    `Follow the procedure below for ${repo} only and skip every other repository it names. Your budget for this run is about $${budget}: one small PR or a no-op.`,
    'Run the checks you can here; CI on the PR runs the rest. End with one line: the PR link and what it fixes, or why you skipped.',
    '',
    procedure,
  ].join('\n');
}

function runAgent(dir: string, text: string, budget: number): string {
  const run = spawnSync(agentName, agent.args(text, budget), { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  return run.stdout.trim() ? run.stdout : run.stderr;
}

function report(line: string): void {
  console.log(line);
  if (process.env['GITHUB_STEP_SUMMARY']) fs.appendFileSync(process.env['GITHUB_STEP_SUMMARY'], `${line}\n`);
}

const now = new Date();
const ledger = loadLedger(now);
const budget = budgetForRun(ledger, now, agent.plan, process.env['GITHUB_EVENT_NAME'] === 'workflow_dispatch');
const repo = budget > 0 ? pickRepo(repos, ledger, await busyRepos(), now) : undefined;
report(`${agentName}: cycle since ${ledger.cycleStart.slice(0, 10)}: $${spent(ledger).toFixed(2)} spent, ${ledger.runs.length} runs. This run: $${budget} for ${repo ?? 'nothing'}.`);
if (repo && !dryRun) {
  const procedure = await (await github(`/repos/${PROCEDURE.repo}/contents/${PROCEDURE.path}`, 'application/vnd.github.raw+json')).text();
  const outcome = agent.outcome(runAgent(clone(repo), prompt(repo, procedure, budget), budget), budget);
  saveLedger(record(ledger, { at: now.toISOString(), repo, costUsd: outcome.costUsd, outcome: outcome.label }, outcome.creditEmpty));
  report(`${repo}: ${outcome.label}, $${outcome.costUsd.toFixed(2)}. ${outcome.links.join(' ')}`);
  if (await isPublic(repo)) report(outcome.text.slice(0, 1000));
} else if (!dryRun) {
  saveLedger(ledger);
}
