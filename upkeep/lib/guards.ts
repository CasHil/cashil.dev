import { basename } from 'node:path';
import { z } from 'zod';

const RULE = /\b((?:eslint|typescript|unicorn|oxc|import|react|jsx-a11y|vitest|vue|guardrails|sonarjs|jscpd|crap|knip)\([\w/-]+\)|clippy::\w+)/g;
const PINNED = /@[0-9a-f]{40}$/;
const MUTATION = new Set(['mutation.yml', 'mutants.yml']);
const DROP = 2;

const runSchema = z.object({
  id: z.number(),
  path: z.string(),
  event: z.string(),
  head_branch: z.string().nullish(),
  conclusion: z.string().nullish(),
  run_started_at: z.string(),
  updated_at: z.string(),
});
export type Run = z.infer<typeof runSchema>;
export const runList = z.object({ workflow_runs: z.array(runSchema) });

const jobSchema = z.object({ id: z.number(), conclusion: z.string().nullish(), steps: z.array(z.object({ name: z.string(), conclusion: z.string().nullish() })).optional() });
export type Job = z.infer<typeof jobSchema>;
export const jobList = z.object({ jobs: z.array(jobSchema) });

const recordSchema = z.object({
  week: z.string(),
  repo: z.string(),
  hotspots: z.number(),
  hiddenPairs: z.number(),
  mutationScore: z.number().nullable(),
  caught: z.record(z.string(), z.number()),
  minutes: z.record(z.string(), z.number()),
});
export type Entry = z.infer<typeof recordSchema>;

export const isMutation = ({ path, event }: Run): boolean => event !== 'pull_request' && MUTATION.has(basename(path));

export const readRecord = (text: string): Entry[] => text.split('\n').filter(Boolean).map((line) => recordSchema.parse(JSON.parse(line)));

const rulesIn = (log: string): string[] => [...new Set(Array.from(log.matchAll(RULE), ([rule]) => rule))].toSorted();

export const started = ({ steps = [] }: Job): boolean => steps.some(({ conclusion }) => conclusion && conclusion !== 'skipped');

export const isMissing = (error: unknown): boolean => error instanceof Error && /\b404\b/.test(error.message);

export function caughtBy({ steps = [] }: Job, log: string): string[] {
  const failed = steps.filter(({ conclusion }) => conclusion === 'failure').map(({ name }) => `step: ${name.replace(PINNED, '')}`);
  return failed.length ? [...failed, ...rulesIn(log)] : [];
}

export function countPerBranch(catches: { branch: string; check: string }[]): Record<string, number> {
  const once = new Map(catches.map((caught) => [`${caught.branch}\0${caught.check}`, caught.check]));
  const counts: Record<string, number> = {};
  for (const check of [...once.values()].toSorted()) counts[check] = (counts[check] ?? 0) + 1;
  return counts;
}

export function minutesOf(runs: Run[]): Record<string, number> {
  const total: Record<string, number> = {};
  for (const { path, run_started_at: start, updated_at: end } of runs) {
    const workflow = basename(path);
    total[workflow] = (total[workflow] ?? 0) + (Date.parse(end) - Date.parse(start)) / 60_000;
  }
  return Object.fromEntries(Object.entries(total).map(([workflow, minutes]) => [workflow, Math.round(minutes)]));
}

const sum = (log: string, pattern: RegExp): number => [...log.matchAll(pattern)].reduce((total, [, count]) => total + Number(count), 0);

export function mutationScore(log: string): number | null {
  const stryker = /Final mutation score (?:of )?([\d.]+)/.exec(log)?.[1];
  if (stryker !== undefined) return Number(stryker);
  const caught = sum(log, /mutants tested in .*?(\d+) caught/g) + sum(log, /mutants tested in .*?(\d+) timeouts?/g);
  const all = caught + sum(log, /mutants tested in .*?(\d+) missed/g);
  return all === 0 ? null : Math.round((10_000 * caught) / all) / 100;
}

export function scoreDrop(record: Entry[], repo: string, now: number | null): { from: number; to: number } | null {
  const from = record.findLast((entry) => entry.repo === repo && entry.mutationScore !== null)?.mutationScore;
  return now !== null && typeof from === 'number' && from - now >= DROP ? { from, to: now } : null;
}
