import { execFileSync } from 'node:child_process';
import { caughtBy, countPerBranch, isMissing, isMutation, jobList, minutesOf, mutationScore, runList, started, type Job, type Run } from './guards.ts';

const DEFAULT_BRANCHES = new Set(['main', 'master']);
const PAGE = 100;
const MOST_PAGES = 10;
const WEEK_MS = 7 * 24 * 60 * 60_000;
const MAX_OUTPUT = 256 * 1024 * 1024;

export interface Week {
  caught: Record<string, number>;
  minutes: Record<string, number>;
  mutationScore: number | null;
}

export const run = (command: string, args: string[]): string => execFileSync(command, args, { encoding: 'utf8', maxBuffer: MAX_OUTPUT, stdio: ['ignore', 'pipe', 'pipe'] });

export const gh = (args: string[]): string => run('gh', ['api', ...args]);

const read = (path: string): unknown => JSON.parse(gh([path]));

function runsSince(repo: string, day: string): Run[] {
  const runs: Run[] = [];
  for (let page = 1; page <= MOST_PAGES; page += 1) {
    const { workflow_runs: found } = runList.parse(read(`repos/${repo}/actions/runs?created=>=${day}&per_page=${PAGE}&page=${page}`));
    runs.push(...found);
    if (found.length < PAGE) break;
  }
  return runs;
}

const jobsOf = (repo: string, { id }: Run): Job[] => jobList.parse(read(`repos/${repo}/actions/runs/${id}/jobs?per_page=${PAGE}`)).jobs;

export function logOf(repo: string, job: Job, call = gh): string {
  if (!started(job)) return '';
  try {
    return call([`repos/${repo}/actions/jobs/${job.id}/logs`, '--allow-escape-sequences']);
  } catch (error) {
    if (isMissing(error)) return '';
    throw error;
  }
}

function lastScore(repo: string, runs: Run[]): number | null {
  const last = runs.find((one) => isMutation(one) && one.conclusion && DEFAULT_BRANCHES.has(one.head_branch ?? ''));
  if (!last) return null;
  return mutationScore(jobsOf(repo, last).filter(({ conclusion }) => conclusion !== 'skipped').map((job) => logOf(repo, job)).join('\n'));
}

export function lastWeek(repo: string, now: number): Week {
  const runs = runsSince(repo, new Date(now - WEEK_MS).toISOString().slice(0, 10));
  const catches = runs.filter(({ conclusion }) => conclusion === 'failure').flatMap((failed) =>
    jobsOf(repo, failed).filter(({ conclusion }) => conclusion === 'failure').flatMap((job) =>
      caughtBy(job, logOf(repo, job)).map((check) => ({ branch: failed.head_branch ?? '', check }))));
  return { caught: countPerBranch(catches), minutes: minutesOf(runs), mutationScore: lastScore(repo, runs) };
}
