import { z } from 'zod';
import type { Card } from './card.ts';
import type { Api } from './feed.ts';

const compared = z.object({ merge_base_commit: z.object({ sha: z.string() }) });

export async function startOf(api: Api, repo: string, base: string, sha: string): Promise<string | undefined> {
  const { data } = await api(repo, `/compare/${encodeURIComponent(base)}...${sha}?per_page=1`);
  return compared.safeParse(data).data?.merge_base_commit.sha;
}

const restsOn = (above: Card, below: Card): boolean => above.repo === below.repo && above.onto === below.branch;

export function fromTheGround(cards: Card[]): Card[] {
  const standing = cards.filter(({ onto }) => !onto);
  for (const below of standing) standing.push(...cards.filter((c) => restsOn(c, below) && !standing.includes(c)));
  return standing;
}

export function restsOnNumbers({ repo, onto }: Pick<Card, 'repo' | 'onto'>, cards: Card[]): number[] {
  const below = cards.find((c) => c.repo === repo && onto !== null && c.branch === onto);
  return below ? [below.number, ...restsOnNumbers(below, cards)] : [];
}
