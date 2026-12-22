import type { Store } from './kv.ts';

export const STORE = 'cashil-pull-jobs';
export const OLD_STORE = 'cashil-review-push';
const NUMBERS = 'metrics';

export async function seed(store: Pick<Store, 'get' | 'put'>, openOld: () => Promise<Pick<Store, 'get' | 'list'>>): Promise<string> {
  if (await store.get(NUMBERS)) return 'Storage ready.';
  const old = await openOld();
  const fixes = await old.list('fixing:');
  for (const { key, value } of fixes) if (value) await store.put(key, value);
  const numbers = await old.get(NUMBERS);
  if (numbers) await store.put(NUMBERS, numbers);
  return `Copied ${fixes.length} fix records and ${numbers ? 'the' : 'no'} numbers from ${OLD_STORE}.`;
}
