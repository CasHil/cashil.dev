import { z } from 'zod';
import type { Api } from './feed.ts';

const BRANCH = 'doubletake-clips';

const reference = z.object({ object: z.object({ sha: z.string() }) });

export const oldClipsAt = (branches: { name: string; commit: { sha: string } }[]): string | undefined => branches.find(({ name }) => name === BRANCH)?.commit.sha;

export async function moveOldClips(api: Api, repo: string, tip: string | undefined): Promise<boolean> {
  if (tip === undefined) return false;
  const place = `doubletake/old-${tip.slice(0, 7)}`;
  await api(repo, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/${place}`, sha: tip }) });
  const held = reference.safeParse((await api(repo, `/git/ref/${place}`)).data).data;
  return held?.object.sha === tip && (await api(repo, `/git/refs/heads/${BRANCH}`, { method: 'DELETE' })).ok;
}
