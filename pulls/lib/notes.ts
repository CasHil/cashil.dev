import { d1Store, openDatabase } from './d1.ts';
import { kvStore, type Account, type Fetcher, type Store } from './kv.ts';

const MOVED = 'moved-to-d1';

export async function openNotes(account: Account, fetcher: Fetcher = fetch): Promise<Store> {
  const kv = await kvStore(account, fetcher);
  const moved = await kv.get(MOVED);
  const ask = await openDatabase(account, fetcher);
  if (!ask && moved) throw new Error('The notes are in D1, but the token may not read them. It needs Account · D1 · Edit.');
  if (!ask) return kv;
  await kv.put(MOVED, 'yes');
  return d1Store(ask, kv);
}
