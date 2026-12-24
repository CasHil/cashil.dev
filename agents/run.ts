import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { geminiOutcome } from './gemini.ts';
import { LedgerSchema, anchoredCycle, budgetForRun, currentCycle, pickRepo, record, spent, type Ledger, type Plan } from './pacer.ts';
import { claudeOutcome, type Outcome } from './result.ts';

interface Agent {
  plan: Plan;
  refillAnchor?: string;
  minutes: number;
  args: (text: string, budget: number) => string[];
  outcome: (stdout: string, budget: number) => Outcome;
}

const AGENTS: Record<string, Agent> = {
  claude: {
    plan: { monthlyUsd: 100, runsPerDay: 4, maxPerRunUsd: 15, minPerRunUsd: 0.05, reserveUsd: 0 },
    refillAnchor: '2026-11-26T17:48:00Z',
    minutes: 90,
    args: (text, budget) => ['-p', text, '--model', 'claude-sonnet-5-5', '--max-budget-usd', String(budget), '--output-format', 'json', '--dangerously-skip-permissions'],
    outcome: claudeOutcome,
  },
  gemini: {
    plan: { monthlyUsd: 10, runsPerDay: 1, maxPerRunUsd: 1, minPerRunUsd: 0.1, reserveUsd: 0 },
    minutes: 15,
    args: (text) => ['-p', text, '--model', process.env['GEMINI_MODEL'] || 'gemini-3.5-flash-lite', '--output-format', 'json', '--approval-mode', 'yolo', '--skip-trust'],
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
const OVERRIDES = fs.readFileSync(new URL('credit-run.md', import.meta.url), 'utf8');
const MAX_PER_REPO_USD = 5;
const MAX_OPEN_PRS = 3;
const DEFAULT_REPOS = 'CasHil/cashil.dev CasHil/home CasHil/blog CasHil/informatica CasHil/olaf-rs CasHil/doubletake';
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

async function isFull(repo: string): Promise<boolean> {
  const pulls = PullsSchema.safeParse(await (await github(`/repos/${repo}/pulls?state=open&per_page=100`)).json());
  return !pulls.success || pulls.data.filter((pull) => pull.head.ref.startsWith('quality/')).length >= MAX_OPEN_PRS;
}

async function busyRepos(): Promise<Set<string>> {
  const busy = await Promise.all(repos.map(async (repo) => ((await isFull(repo)) ? [repo] : [])));
  return new Set(busy.flat());
}

function loadLedger(now: Date): Ledger {
  const saved = fs.existsSync(ledgerPath) ? LedgerSchema.safeParse(JSON.parse(fs.readFileSync(ledgerPath, 'utf8'))) : undefined;
  const ledger = saved?.success ? saved.data : undefined;
  if (agent.refillAnchor) return anchoredCycle(ledger, now, agent.refillAnchor);
  return currentCycle(ledger, now, process.env['CREDIT_CYCLE_START'] || now.toISOString());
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
    `Follow the procedure below for ${repo} only and skip every other repository it names. Your budget for this run is about $${budget}.`,
    'Run the checks you can here; CI on the PR runs the rest. End with one line: the PR link and what it fixes, or why you skipped.',
    '',
    OVERRIDES,
    procedure,
  ].join('\n');
}

function runAgent(dir: string, text: string, budget: number, timeout: number): string {
  const run = spawnSync(agentName, agent.args(text, budget), { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], timeout });
  return run.stdout.trim() ? run.stdout : run.stderr;
}

function report(line: string): void {
  console.log(line);
  if (process.env['GITHUB_STEP_SUMMARY']) fs.appendFileSync(process.env['GITHUB_STEP_SUMMARY'], `${line}\n`);
}

async function runOn(repo: string, ledger: Ledger, budget: number, timeout: number): Promise<Ledger> {
  const procedure = await (await github(`/repos/${PROCEDURE.repo}/contents/${PROCEDURE.path}`, 'application/vnd.github.raw+json')).text();
  const at = new Date().toISOString();
  const outcome = agent.outcome(runAgent(clone(repo), prompt(repo, procedure, budget), budget, timeout), budget);
  const next = record(ledger, { at, repo, costUsd: outcome.costUsd, outcome: outcome.label }, outcome.creditEmpty);
  saveLedger(next);
  report(`${repo}: ${outcome.label}, $${outcome.costUsd.toFixed(2)}. ${outcome.links.join(' ')}`);
  if (await isPublic(repo)) report(outcome.text.slice(0, 1000));
  return next;
}

async function runAll(start: Date, first: Ledger, budget: number): Promise<void> {
  let ledger = first;
  let left = budget;
  const done = new Set(await busyRepos());
  for (;;) {
    const timeLeft = agent.minutes * 60_000 - (Date.now() - start.getTime());
    const repo = pickRepo(repos, ledger, done, new Date());
    const share = Math.min(MAX_PER_REPO_USD, Math.round(left * 100) / 100);
    if (!repo || ledger.exhausted || share < agent.plan.minPerRunUsd || timeLeft < 5 * 60_000) return;
    done.add(repo);
    const before = spent(ledger);
    ledger = await runOn(repo, ledger, share, timeLeft);
    left -= spent(ledger) - before;
  }
}

const now = new Date();
const ledger = loadLedger(now);
const budget = budgetForRun(ledger, now, agent.plan, process.env['GITHUB_EVENT_NAME'] === 'workflow_dispatch');
report(`${agentName}: cycle since ${ledger.cycleStart.slice(0, 10)}: $${spent(ledger).toFixed(2)} spent, ${ledger.runs.length} runs. This run: up to $${budget}.`);
if (dryRun) process.exit(0);
saveLedger(ledger);
if (budget > 0) await runAll(now, ledger, budget);
