import { z } from 'zod';
import type { Api } from './feed.ts';

const LOOKS_BACK = 100;
const closed = z.array(z.object({ title: z.string(), body: z.string().nullish(), merged_at: z.string().nullable(), updated_at: z.string() }));

const undoes = ({ title, body }: z.infer<typeof closed>[number]): boolean =>
  /^(?:Undo #\d|Revert ")/.test(title) || /^(?:(?:Undoes|Reverts) \S*#\d|This reverts commit )/m.test(body ?? '');

async function lastUndo(api: Api, repo: string): Promise<number> {
  const { ok, status, data } = await api(repo, `/pulls?state=closed&sort=updated&direction=desc&per_page=${LOOKS_BACK}`);
  if (!ok) throw new Error(`GitHub answered ${status} to what was undone in ${repo}`);
  const prs = closed.parse(data);
  const notSeen = prs[LOOKS_BACK - 1]?.updated_at;
  return Math.max(0, ...prs.filter(undoes).map(({ merged_at: at }) => Date.parse(at ?? '') || 0), notSeen ? Date.parse(notSeen) : 0);
}

export type LastUndo = (repo: string) => Promise<number>;

export function lastUndos(api: Api, justNow: { repo: string }[] = []): LastUndo {
  const known = new Map<string, Promise<number>>(justNow.map(({ repo }) => [repo, Promise.resolve(Infinity)]));
  return (repo) => {
    const found = known.get(repo) ?? lastUndo(api, repo);
    known.set(repo, found);
    return found;
  };
}
