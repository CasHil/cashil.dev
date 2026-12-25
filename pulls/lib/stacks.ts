import type { Card } from './card.ts';

const restsOn = (above: Card, below: Card): boolean => above.repo === below.repo && above.onto === below.branch;

export function fromTheGround(cards: Card[]): Card[] {
  const standing = cards.filter(({ onto }) => !onto);
  for (const below of standing) standing.push(...cards.filter((c) => restsOn(c, below) && !standing.includes(c)));
  return standing;
}
