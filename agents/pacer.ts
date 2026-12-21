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

interface Plan {
  monthlyUsd: number;
  runsPerDay: number;
  maxPerRunUsd: number;
  minPerRunUsd: number;
}

const PLAN: Plan = { monthlyUsd: 100, runsPerDay: 4, maxPerRunUsd: 5, minPerRunUsd: 0.05 };

const DAY_MS = 86_400_000;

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

export function spent(ledger: Ledger): number {
  return ledger.runs.reduce((sum, run) => sum + run.costUsd, 0);
}

export function budgetForRun(ledger: Ledger, now: Date, plan: Plan = PLAN): number {
  const left = plan.monthlyUsd - spent(ledger);
  const hoursLeft = (nextCycleStart(ledger.cycleStart).getTime() - now.getTime()) / 3_600_000;
  const runsLeft = Math.max(1, Math.ceil((hoursLeft * plan.runsPerDay) / 24));
  const share = Math.min(plan.maxPerRunUsd, left / runsLeft);
  return share < plan.minPerRunUsd ? 0 : Math.round(share * 100) / 100;
}

function lastAttempt(ledger: Ledger, repo: string): number {
  const times = ledger.runs.filter((run) => run.repo === repo).map((run) => new Date(run.at).getTime());
  return Math.max(0, ...times);
}

export function pickRepo(repos: string[], ledger: Ledger, busy: Set<string>, now: Date): string | undefined {
  const ready = repos.filter((repo) => !busy.has(repo) && now.getTime() - lastAttempt(ledger, repo) >= DAY_MS);
  return ready.toSorted((a, b) => lastAttempt(ledger, a) - lastAttempt(ledger, b))[0];
}

export function record(ledger: Ledger, run: Run, creditEmpty: boolean): Ledger {
  if (ledger.exhausted && !creditEmpty) {
    return { cycleStart: run.at, exhausted: false, runs: [run] };
  }
  return { ...ledger, exhausted: creditEmpty, runs: [...ledger.runs, run] };
}
