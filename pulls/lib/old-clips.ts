import { z } from 'zod';
import type { Api } from './feed.ts';

const BRANCH = 'doubletake-clips';
const KEPT = 'doubletake/old-';
export const KEPT_UNTIL = Date.parse('2027-03-29T00:00:00Z');

const reference = z.object({ ref: z.string(), object: z.object({ sha: z.string() }) });

export const oldClipsAt = (branches: { name: string; commit: { sha: string } }[]): string | undefined => branches.find(({ name }) => name === BRANCH)?.commit.sha;

const remove = async (api: Api, repo: string, ref: string): Promise<boolean> => (await api(repo, `/git/refs/${ref}`, { method: 'DELETE' })).ok;

async function move(api: Api, repo: string, tip: string): Promise<boolean> {
  const place = `${KEPT}${tip.slice(0, 7)}`;
  await api(repo, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/${place}`, sha: tip }) });
  const held = reference.safeParse((await api(repo, `/git/ref/${place}`)).data).data;
  return held?.object.sha === tip && remove(api, repo, `heads/${BRANCH}`);
}

async function removeAll(api: Api, repo: string, tip: string | undefined): Promise<boolean> {
  const kept = z.array(reference).safeParse((await api(repo, `/git/matching-refs/${KEPT}`)).data).data ?? [];
  const refs = [...kept.map(({ ref }) => ref.replace(/^refs\//, '')), ...(tip === undefined ? [] : [`heads/${BRANCH}`])];
  const removed = await Promise.all(refs.map((ref) => remove(api, repo, ref)));
  return removed.some(Boolean);
}

export async function retireOldClips(api: Api, repo: string, tip: string | undefined, now: number): Promise<boolean> {
  if (now >= KEPT_UNTIL) return removeAll(api, repo, tip);
  return tip !== undefined && move(api, repo, tip);
}
