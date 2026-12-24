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
const EARLIEST_HOUR = 18;

async function mergeSettling({ store, now }: Waiting): Promise<boolean> {
  return (await watchedMerges(store)).some(({ at }) => now() - at < STUCK);
}

async function thumbArrives({ agent, store, now, sleep }: Waiting): Promise<boolean> {
  const until = now() + LISTENING;
  while (now() < until) {
    const request = await savedRequest(store);
    if (!request || request.approved) return false;
    if (await approvedBy(agent, request)) return true;
    await sleep(MINUTE);
  }
  return false;
}

async function eveningComes({ api, now, sleep }: Waiting): Promise<boolean> {
  const zone = await localZone(api, now());
  const { hour } = clockIn(zone, now());
  if (hour < EARLIEST_HOUR || hour >= HOUR) return false;
  while (clockIn(zone, now()).hour < HOUR) await sleep(MINUTE);
  return true;
}

export async function reasonToRun(waiting: Waiting): Promise<string | null> {
  if (waiting.lastRunFailed) await waiting.sleep(AFTER_FAILURE);
  if (await mergeSettling(waiting)) {
    await waiting.sleep(SETTLING);
    return 'a merge had time to settle';
  }
  if (await thumbArrives(waiting)) return 'the evening request is approved';
  return (await eveningComes(waiting)) ? 'it is time for the evening request' : null;
}
