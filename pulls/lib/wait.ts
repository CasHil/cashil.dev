import { approvedBy, clockIn, HOUR, localZone, savedRequest } from './evening.ts';
import type { Api } from './feed.ts';
import type { Store } from './kv.ts';
import { watchedMerges } from './undo.ts';

export interface Waiting {
  api: Api;
  agent: Api;
  store: Store;
  now: () => number;
  sleep: (ms: number) => Promise<unknown>;
  lastRunFailed: boolean;
}

const MINUTE = 60_000;
const SETTLING = 3 * MINUTE;
const AFTER_FAILURE = 15 * MINUTE;
const STUCK = 60 * MINUTE;
const LISTENING = 120 * MINUTE;
const EARLIEST_HOUR = 17;

async function mergeSettling({ store, now }: Waiting): Promise<boolean> {
  return (await watchedMerges(store)).some(({ at }) => now() - at < STUCK);
}

async function openRequest({ agent, store }: Waiting): Promise<'none' | 'waiting' | 'approved'> {
  const request = await savedRequest(store);
  if (!request || request.approved) return 'none';
  return (await approvedBy(agent, request)) ? 'approved' : 'waiting';
}

async function thumbOrEvening(waiting: Waiting): Promise<string | null> {
  const { api, now, sleep } = waiting;
  const listenUntil = now() + LISTENING;
  const zone = await localZone(api, now());
  const hour = (): number => clockIn(zone, now()).hour;
  const eveningIsNear = hour() >= EARLIEST_HOUR && hour() < HOUR;
  for (;;) {
    const request = await openRequest(waiting);
    if (request === 'approved') return 'the evening request is approved';
    if (eveningIsNear && hour() >= HOUR) return 'it is time for the evening request';
    if (!eveningIsNear && (request === 'none' || now() >= listenUntil)) return null;
    await sleep(MINUTE);
  }
}

export async function reasonToRun(waiting: Waiting): Promise<string | null> {
  if (waiting.lastRunFailed) await waiting.sleep(AFTER_FAILURE);
  if (!(await mergeSettling(waiting))) return thumbOrEvening(waiting);
  await waiting.sleep(SETTLING);
  return 'a merge had time to settle';
}
