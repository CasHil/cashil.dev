import { z } from 'zod';
import type { Card } from './card.ts';
import type { Api } from './feed.ts';

const compared = z.object({ merge_base_commit: z.object({ sha: z.string() }) });

export async function startOf(api: Api, repo: string, base: string, sha: string): Promise<string | undefined> {
  const { data } = await api(repo, `/compare/${encodeURIComponent(base)}...${sha}?per_page=1`);
  return compared.safeParse(data).data?.merge_base_commit.sha;
}

const restsOn = (above: Card, below: Card): boolean => above.repo === below.repo && above.onto === below.branch;

function climb(from: Card[], cards: Card[]): Card[] {
  const found = [...from];
  for (const below of found) found.push(...cards.filter((c) => restsOn(c, below) && !found.includes(c)));
  return found;
}

export const fromTheGround = (cards: Card[]): Card[] => climb(cards.filter(({ onto }) => !onto), cards);

export function restingOn({ repo, number }: Pick<Card, 'repo' | 'number'>, cards: Card[]): number[] {
  const below = cards.filter((c) => c.repo === repo && c.number === number);
  return climb(below, cards).slice(below.length).map((c) => c.number);
}
