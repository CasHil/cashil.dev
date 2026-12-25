import { z } from 'zod';
import type { Api } from './feed.ts';

const SITE = 'CasHil/cashil.dev';
const VISIBLE_AFTER = 75_000;

const ended = z.object({ workflow_runs: z.array(z.object({ conclusion: z.string().nullable(), updated_at: z.string() })) });

export async function untilSettled(api: Api, now: number): Promise<number> {
  const { workflow_runs: runs } = ended.parse((await api(SITE, '/actions/workflows/pull-jobs.yml/runs?status=completed&per_page=20')).data);
  const last = Math.max(0, ...runs.filter(({ conclusion }) => conclusion !== 'cancelled').map(({ updated_at: at }) => Date.parse(at)));
  return Math.min(VISIBLE_AFTER, Math.max(0, last + VISIBLE_AFTER - now));
}
