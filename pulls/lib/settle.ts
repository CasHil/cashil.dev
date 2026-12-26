import { z } from 'zod';
import type { Api } from './feed.ts';

const SITE = 'CasHil/cashil.dev';
const FIRST_HALF = 'pulls';
const VISIBLE_AFTER = 75_000;

const finished = z.object({ jobs: z.array(z.object({ name: z.string(), completed_at: z.string().nullish() })) });
const ended = z.object({ workflow_runs: z.array(z.object({ conclusion: z.string().nullable(), updated_at: z.string() })) });

export async function untilSettled(api: Api, now: number, thisRun?: string): Promise<number> {
  const { workflow_runs: runs } = ended.parse((await api(SITE, '/actions/workflows/pull-jobs.yml/runs?status=completed&per_page=20')).data);
  const { jobs } = thisRun ? finished.parse((await api(SITE, `/actions/runs/${thisRun}/jobs?per_page=100`)).data) : { jobs: [] };
  const ends = [...runs.filter(({ conclusion }) => conclusion !== 'cancelled').map(({ updated_at: at }) => at), ...jobs.filter(({ name }) => name === FIRST_HALF).map(({ completed_at: at }) => at ?? '')];
  const last = Math.max(0, ...ends.map((at) => Date.parse(at) || 0));
  return Math.min(VISIBLE_AFTER, Math.max(0, last + VISIBLE_AFTER - now));
}
