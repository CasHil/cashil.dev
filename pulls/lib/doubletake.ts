import { z } from 'zod';
import type { Criterion } from './card.ts';

const compared = z.object({ look: z.enum(['same', 'different', 'unchecked']) });

const results = z.object({
  sha: z.string(),
  problems: z.array(z.string()),
  none: z.string().nullable(),
  criteria: z.array(z.object({ n: z.number(), title: z.string(), verdict: z.enum(['pass', 'fail', 'unchecked']), reason: z.string().nullable(), options: z.object({ kept: z.boolean().optional() }).optional(), end: compared.nullish() })),
  pages: z.array(compared),
});

export interface Proof {
  problems: string[];
  none: string | null;
  criteria: Criterion[];
  allSame: boolean;
  showsNew: boolean;
}

const PLACES = [(number: number): string => `refs/doubletake/pr-${number}`, (): string => 'doubletake-clips'];

export const recordedAt = (repo: string, number: number, sha: string): string[] =>
  PLACES.map((place) => `https://raw.githubusercontent.com/${repo}/${place(number)}/pr-${number}/${sha.slice(0, 7)}/results.json`);

export function recorded(data: unknown, sha: string): Proof | null {
  const read = results.safeParse(data).data;
  if (read?.sha !== sha) return null;
  const { problems, none, criteria, pages } = read;
  return {
    problems,
    none,
    criteria: criteria.map(({ n, title, verdict, reason }) => ({ n, title, ok: verdict === 'pass', error: reason })),
    allSame: pages.length > 0 && pages.every(({ look }) => look === 'same'),
    showsNew: criteria.some(({ options, end }) => !options?.kept || end?.look === 'different') || pages.some(({ look }) => look === 'different'),
  };
}
