import { z } from 'zod';
import type { Api } from './feed.ts';

const BRANCH = 'doubletake-clips';
const KEPT = 'doubletake/old';
export const KEPT_UNTIL = Date.parse('2027-03-29T00:00:00Z');

const reference = z.object({ object: z.object({ sha: z.string() }) });

export async function retireOldClips(api: Api, repo: string, tip: string | undefined, now: number): Promise<boolean> {
  if (now >= KEPT_UNTIL) return (await api(repo, `/git/refs/${KEPT}`, { method: 'DELETE' })).ok;
  if (tip === undefined) return false;
  const made = await api(repo, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/${KEPT}`, sha: tip }) });
  if (!made.ok || reference.safeParse(made.data).data?.object.sha !== tip) return false;
  return (await api(repo, `/git/refs/heads/${BRANCH}`, { method: 'DELETE' })).ok;
}

export const oldClipsAt = (branches: { name: string; commit: { sha: string } }[]): string | undefined => branches.find(({ name }) => name === BRANCH)?.commit.sha;
