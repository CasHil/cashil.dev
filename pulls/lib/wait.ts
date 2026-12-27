import { z } from 'zod';
import { approvedBy, savedRequest } from './evening.ts';
import { OWNER, type Api } from './feed.ts';
import type { Store } from './kv.ts';
import { watchedMerges } from './undo.ts';

export interface Waiting {
  api: Api;
  agent: Api;
  store: Pick<Store, 'get'>;
  now: () => number;
  sleep: (ms: number) => Promise<unknown>;
  lastRunFailed: boolean;
}

const MINUTE = 60_000;
const SETTLING = 3 * MINUTE;
const LOOK_AGAIN = 15 * MINUTE;
const STUCK = 60 * MINUTE;
const LISTENING = 120 * MINUTE;
const LAST_TOUCHED = `/search/issues?per_page=1&sort=updated&q=${encodeURIComponent(`is:pr is:open draft:false archived:false user:${OWNER}`)}`;

const touched = z.object({ items: z.array(z.object({ updated_at: z.string() })) });

async function mergeSettling({ store, now }: Waiting): Promise<boolean> {
  return (await watchedMerges(store)).some(({ at }) => now() - at < STUCK);
}

async function openRequest({ agent, store }: Waiting): Promise<'none' | 'waiting' | 'approved'> {
  const request = await savedRequest(store);
  if (!request || request.approved) return 'none';
  return (await approvedBy(agent, request)) ? 'approved' : 'waiting';
}

async function beingWorkedOn({ api, now }: Waiting): Promise<boolean> {
  const { items: [last] } = touched.parse((await api('', LAST_TOUCHED)).data);
  return last !== undefined && now() - Date.parse(last.updated_at) < LISTENING;
}

async function approvedAndUnmerged({ store, now }: Waiting): Promise<boolean> {
  const request = await savedRequest(store);
  return request !== null && request.items.length > 0 && now() - request.approvedAt < LISTENING;
}

async function thumbOrWork(waiting: Waiting, started: number): Promise<string | null> {
  const { now, sleep } = waiting;
  const busy = await approvedAndUnmerged(waiting) || await beingWorkedOn(waiting);
  const [limit, reason] = busy ? [LOOK_AGAIN, 'a PR is on its way'] : [LISTENING, 'a request is still open'];
  for (;;) {
    const request = await openRequest(waiting);
    if (request === 'approved') return 'the request is approved';
    if (!busy && request === 'none') return null;
    if (now() - started >= limit) return reason;
    await sleep(MINUTE);
  }
}

export async function reasonToRun(waiting: Waiting): Promise<string | null> {
  const started = waiting.now();
  if (waiting.lastRunFailed) await waiting.sleep(LOOK_AGAIN);
  if (!(await mergeSettling(waiting))) return thumbOrWork(waiting, started);
  await waiting.sleep(SETTLING);
  return 'a merge had time to settle';
}

export async function startNextRun(api: Api): Promise<void> {
  const { ok, status } = await api('CasHil/cashil.dev', '/dispatches', { method: 'POST', body: JSON.stringify({ event_type: 'pull-jobs' }) });
  if (!ok) throw new Error(`GitHub answered ${status} to starting the pull jobs.`);
}
