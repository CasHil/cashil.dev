import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';
import { EVAL, LedgerSchema, currentCycle, record, spent, type Ledger } from './pacer.ts';

const MONTHLY_USD = 100;
const MAX_SHARE = 0.25;
const ResultsSchema = z.object({ costUsd: z.number().nonnegative() });

export function evalCap(ledger: Ledger, askedUsd: number): number {
  const asked = Number.isFinite(askedUsd) ? askedUsd : 0;
  const left = MONTHLY_USD - spent(ledger);
  return Math.max(0, Math.floor(Math.min(asked, left * MAX_SHARE) * 100) / 100);
}

export function evalCost(results: string | undefined, capUsd: number): number {
  if (results === undefined) return capUsd;
  const parsed = ResultsSchema.safeParse(JSON.parse(results));
  return parsed.success ? parsed.data.costUsd : capUsd;
}

export function recordEval(ledger: Ledger, at: string, costUsd: number): Ledger {
  return record(ledger, { at, repo: EVAL, costUsd, outcome: 'success' }, ledger.exhausted);
}

const read = (path: string): string | undefined => (existsSync(path) ? readFileSync(path, 'utf8') : undefined);

function main(args: string[]): void {
  const path = process.env['LEDGER_PATH'] ?? 'agents/.ledger/ledger.json';
  const now = new Date();
  const saved = LedgerSchema.safeParse(JSON.parse(read(path) ?? 'null'));
  const ledger = currentCycle(saved.success ? saved.data : undefined, now, process.env['CREDIT_CYCLE_START'] || now.toISOString());
  const [command, amount = '0', results = ''] = args;
  if (command === 'cap') {
    console.log(evalCap(ledger, Number(amount)));
    return;
  }
  const cost = evalCost(read(results), Number(amount));
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(recordEval(ledger, now.toISOString(), cost), null, 2)}\n`);
  console.log(`Eval: $${cost.toFixed(2)} recorded.`);
}

if (import.meta.main) main(process.argv.slice(2));
