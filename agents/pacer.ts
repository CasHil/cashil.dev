import { z } from 'zod';

const RunSchema = z.object({
  at: z.string(),
  repo: z.string(),
  costUsd: z.number().nonnegative(),
  outcome: z.string(),
});

export const LedgerSchema = z.object({
  cycleStart: z.string(),
  exhausted: z.boolean(),
  runs: z.array(RunSchema),
});

type Run = z.infer<typeof RunSchema>;
export type Ledger = z.infer<typeof LedgerSchema>;

export interface Plan {
  monthlyUsd: number;
  runsPerDay: number;
  maxPerRunUsd: number;
  minPerRunUsd: number;
  reserveUsd: number;
}

export const EVAL = 'eval';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export function nextCycleStart(cycleStart: string): Date {
  const start = new Date(cycleStart);
  const next = new Date(start);
  next.setUTCMonth(start.getUTCMonth() + 1);
  return next;
}

export function currentCycle(ledger: Ledger | undefined, now: Date, firstStart: string): Ledger {
  let cycle = ledger ?? { cycleStart: firstStart, exhausted: false, runs: [] };
  while (nextCycleStart(cycle.cycleStart) <= now) {
    cycle = { cycleStart: nextCycleStart(cycle.cycleStart).toISOString(), exhausted: false, runs: [] };
  }
  return cycle;
}

function anchoredStart(anchor: string, now: Date): string {
  let start = new Date(anchor);
  while (nextCycleStart(start.toISOString()) <= now) start = nextCycleStart(start.toISOString());
  return start.toISOString();
}

export function anchoredCycle(ledger: Ledger | undefined, now: Date, anchor: string): Ledger {
  const cycleStart = anchoredStart(anchor, now);
  if (!ledger) return { cycleStart, exhausted: false, runs: [] };
  const runs = ledger.runs.filter((run) => run.at >= cycleStart);
  return { cycleStart, exhausted: ledger.exhausted && ledger.cycleStart >= cycleStart, runs };
}

export function spent(ledger: Ledger): number {
  return ledger.runs.reduce((sum, run) => sum + run.costUsd, 0);
}

function started(ledger: Ledger): Run[] {
  return ledger.runs.filter((run) => run.outcome !== 'no result' && run.repo !== EVAL);
}

function lastRun(ledger: Ledger): number {
  return Math.max(0, ...started(ledger).map((run) => new Date(run.at).getTime()));
}

export function budgetForRun(ledger: Ledger, now: Date, plan: Plan, byHand = false): number {
  if (!byHand && now.getTime() - lastRun(ledger) < DAY_MS / plan.runsPerDay - HOUR_MS) return 0;
  const left = plan.monthlyUsd - plan.reserveUsd - spent(ledger);
  const hoursLeft = (nextCycleStart(ledger.cycleStart).getTime() - now.getTime()) / HOUR_MS;
  const runsLeft = Math.max(1, Math.ceil((hoursLeft * plan.runsPerDay) / 24));
  const share = Math.min(plan.maxPerRunUsd, left / runsLeft);
  return share < plan.minPerRunUsd ? 0 : Math.round(share * 100) / 100;
}

function lastAttempt(ledger: Ledger, repo: string): number {
  const times = started(ledger).filter((run) => run.repo === repo).map((run) => new Date(run.at).getTime());
  return Math.max(0, ...times);
}

export function pickRepo(repos: string[], ledger: Ledger, busy: Set<string>, now: Date): string | undefined {
  const ready = repos.filter((repo) => !busy.has(repo) && now.getTime() - lastAttempt(ledger, repo) >= HOUR_MS);
  return ready.toSorted((a, b) => lastAttempt(ledger, a) - lastAttempt(ledger, b))[0];
}

export function record(ledger: Ledger, run: Run, creditEmpty: boolean): Ledger {
  if (ledger.exhausted && !creditEmpty) {
    return { cycleStart: run.at, exhausted: false, runs: [run] };
  }
  return { ...ledger, exhausted: creditEmpty, runs: [...ledger.runs, run] };
}
